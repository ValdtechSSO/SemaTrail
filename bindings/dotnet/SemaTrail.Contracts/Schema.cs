using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace SemaTrail.Contracts;

// Only the keywords used by the bundled revision. Never resolve a reference over the network
// or accept a caller-supplied schema. Direction and discriminator select one closed body.
internal static class Schema
{
    private static readonly Dictionary<string, JsonElement> Definitions = new(StringComparer.Ordinal);
    private static readonly Dictionary<(Sender, string), JsonElement> Messages = new();
    private static readonly HashSet<string> Keywords =
    [
        "$ref", "type", "additionalProperties", "required", "properties", "const", "enum", "oneOf", "not",
        "minLength", "maxLength", "pattern", "items", "minItems", "maxItems", "uniqueItems", "contains",
        "minimum", "maximum", "if", "then", "else", "dependentSchemas"
    ];

    static Schema()
    {
        var assembly = typeof(Schema).Assembly;
        foreach (var file in assembly.GetManifestResourceNames().Where(n => n.EndsWith(".schema.json", StringComparison.Ordinal)))
        {
            using var stream = assembly.GetManifestResourceStream(file)!;
            using var reader = new StreamReader(stream);
            var schema = JsonElement.Parse(reader.ReadToEnd());
            // Surface messages use generated metadata and the bounded typed validator, including on WASM.
            if (file == "surface.schema.json") continue;
            foreach (var def in schema.GetProperty("$defs").EnumerateObject())
            {
                CheckKeywords(def.Value);
                Definitions.Add(schema.GetProperty("$id").GetString() + "#/$defs/" + def.Name, def.Value);
            }
            if (file != "message.schema.json") continue;
            foreach (var role in schema.GetProperty("$defs").EnumerateObject())
            {
                if (role.Name is "surface" or "controller") continue;
                var sender = role.Name switch { "consumer" => Sender.Consumer, "host" => Sender.Host, _ => throw new JsonException() };
                foreach (var entry in role.Value.GetProperty("oneOf").EnumerateArray())
                {
                    var fields = entry.GetProperty("properties");
                    Messages.Add((sender, fields.GetProperty("type").GetProperty("const").GetString()!), fields.GetProperty("body"));
                }
            }
        }
    }

    private static void CheckKeywords(JsonElement rule)
    {
        if (rule.ValueKind != JsonValueKind.Object) return;
        foreach (var p in rule.EnumerateObject())
        {
            if (!Keywords.Contains(p.Name)) throw new JsonException("Unsupported schema keyword.");
            if (p.Name is "properties" or "dependentSchemas")
                foreach (var child in p.Value.EnumerateObject()) CheckKeywords(child.Value);
            if (p.Name == "oneOf")
                foreach (var child in p.Value.EnumerateArray()) CheckKeywords(child);
            if (p.Name is "not" or "if" or "then" or "else" or "items" or "contains") CheckKeywords(p.Value);
        }
    }

    public static bool Accepts(Sender sender, string type, JsonElement fields) =>
        Messages.TryGetValue((sender, type), out var rule) && Matches(rule, fields);

    private static bool Matches(JsonElement rule, JsonElement value)
    {
        if (rule.ValueKind != JsonValueKind.Object) return rule.ValueKind == JsonValueKind.True;
        if (rule.TryGetProperty("$ref", out var reference)) return Matches(Definitions[reference.GetString()!], value);
        if (rule.TryGetProperty("const", out var literal)) return JsonElement.DeepEquals(literal, value);
        if (rule.TryGetProperty("enum", out var choices)) return choices.EnumerateArray().Any(c => JsonElement.DeepEquals(c, value));
        if (rule.TryGetProperty("oneOf", out var cases)) return cases.EnumerateArray().Count(c => Matches(c, value)) == 1;
        if (rule.TryGetProperty("not", out var excluded)) return !Matches(excluded, value);
        if (rule.TryGetProperty("type", out var type))
        {
            if (!Fits(type.GetString(), rule, value)) return false;
        }
        else if (value.ValueKind == JsonValueKind.Array && !Fits("array", rule, value)) return false;
        if (rule.TryGetProperty("properties", out var properties))
        {
            if (value.ValueKind != JsonValueKind.Object) return false;
            if (rule.TryGetProperty("required", out var required) &&
                required.EnumerateArray().Any(k => !value.TryGetProperty(k.GetString()!, out _))) return false;
            bool closed = rule.TryGetProperty("additionalProperties", out var more) && !more.GetBoolean();
            HashSet<string> names = new(StringComparer.Ordinal);
            foreach (var member in value.EnumerateObject())
            {
                if (!names.Add(member.Name)) return false;
                if (properties.TryGetProperty(member.Name, out var child) ? !Matches(child, member.Value) : closed) return false;
            }
        }
        if (rule.TryGetProperty("dependentSchemas", out var dependencies))
            foreach (var item in dependencies.EnumerateObject())
                if (value.TryGetProperty(item.Name, out _) && !Matches(item.Value, value)) return false;
        return !rule.TryGetProperty("if", out var condition) ||
            !rule.TryGetProperty(Matches(condition, value) ? "then" : "else", out var branch) || Matches(branch, value);
    }

    private static bool Fits(string? type, JsonElement rule, JsonElement value)
    {
        switch (type)
        {
            case "boolean": return value.ValueKind is JsonValueKind.True or JsonValueKind.False;
            case "object": return value.ValueKind == JsonValueKind.Object;
            case "integer":
                return value.ValueKind == JsonValueKind.Number && value.TryGetInt64(out long n) &&
                    n >= rule.GetProperty("minimum").GetInt64() && n <= rule.GetProperty("maximum").GetInt64();
            case "string":
                if (value.ValueKind != JsonValueKind.String) return false;
                var text = value.GetString()!;
                var length = text.EnumerateRunes().Count();
                if (length < rule.GetProperty("minLength").GetInt32() || length > rule.GetProperty("maxLength").GetInt32()) return false;
                var pattern = rule.GetProperty("pattern").GetString()!.Replace("$", "\\z", StringComparison.Ordinal);
                return Regex.IsMatch(text, pattern, RegexOptions.CultureInvariant, TimeSpan.FromSeconds(1));
            case "array":
                if (value.ValueKind != JsonValueKind.Array) return false;
                int count = value.GetArrayLength();
                if (rule.TryGetProperty("maxItems", out var max) && count > max.GetInt32() ||
                    rule.TryGetProperty("minItems", out var min) && count < min.GetInt32()) return false;
                if (rule.TryGetProperty("items", out var items) && !value.EnumerateArray().All(v => Matches(items, v))) return false;
                if (rule.TryGetProperty("contains", out var contains) && !value.EnumerateArray().Any(v => Matches(contains, v))) return false;
                if (rule.TryGetProperty("uniqueItems", out var unique) && unique.GetBoolean())
                    for (int i = 0; i < count; i++)
                        for (int j = 0; j < i; j++)
                            if (JsonElement.DeepEquals(value[i], value[j])) return false;
                return true;
            default: throw new JsonException("Unsupported schema type.");
        }
    }
}
