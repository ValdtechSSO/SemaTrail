using System.Buffers;
using System.Text;
using System.Text.Json;

namespace SemaTrail.Contracts;

public sealed record Message(string Type, MessageBody Body);

public static partial class SemaTrailJson
{
    public const string Version = "0.3.0";
    public const long MaxCounter = 9_007_199_254_740_991;
    public const int MaxMessageBytes = 262_144;

    public static Message Read(string text, Sender sender)
    {
        if (Encoding.UTF8.GetByteCount(text) > MaxMessageBytes) throw new JsonException();
        var root = JsonElement.Parse(text, new JsonDocumentOptions { MaxDepth = 12, AllowDuplicateProperties = false });
        if (root.ValueKind != JsonValueKind.Object || root.GetPropertyCount() != 2 ||
            !root.TryGetProperty("type", out var tag) || tag.ValueKind != JsonValueKind.String ||
            !root.TryGetProperty("body", out var fields)) throw new JsonException();
        return new(tag.GetString()!, ReadBody(tag.GetString()!, fields, sender));
    }

    private static MessageBody ReadBody(string type, JsonElement fields, Sender sender)
    {
        if (!Bodies.TryGetValue(type, out var metadata) || !Schema.Accepts(sender, type, fields))
            throw new JsonException("Invalid message for this direction.");
        return (MessageBody)fields.Deserialize(metadata)!;
    }

    public static string Write(MessageBody body, Sender sender)
    {
        var (type, metadata) = Bodies.FirstOrDefault(entry => entry.Value.Type == body.GetType());
        if (metadata is null) throw new JsonException("Unknown message body.");
        var fields = JsonSerializer.SerializeToElement(body, metadata);
        if (!Schema.Accepts(sender, type, fields)) throw new JsonException("Invalid message for this direction.");
        var buffer = new ArrayBufferWriter<byte>();
        using (var json = new Utf8JsonWriter(buffer))
        {
            json.WriteStartObject();
            json.WriteString("type", type);
            json.WritePropertyName("body");
            fields.WriteTo(json);
            json.WriteEndObject();
        }
        if (buffer.WrittenCount > MaxMessageBytes) throw new JsonException();
        return Encoding.UTF8.GetString(buffer.WrittenSpan);
    }
}
