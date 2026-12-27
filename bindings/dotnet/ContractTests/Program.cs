using System.Text.Json;
using SemaTrail.Contracts;
using Runtime = SemaTrail.Contracts.Runtime;

var target = new Target("list", "new", "row");
var wait = new Condition(Activated: target);
if (!wait.IsValid() || new Condition().IsValid() || (wait with { Enabled = target }).IsValid() ||
    !new CommandPayload(Activated: target).Matches(wait) ||
    new CommandPayload(1, Activated: target).Matches(wait) ||
    new CommandPayload(Activated: target with { Instance = null }).Matches(wait) ||
    !new CommandPayload(AnyActivated: [target]).Matches(new Condition(AnyActivated: [target])))
    throw new Exception("Shared conditions failed");

var types = new HashSet<string>();
int valid = 0, rejected = 0;
foreach (var file in Directory.GetFiles("examples", "*.jsonl").Concat(args))
{
    foreach (var line in File.ReadLines(file))
    {
        var row = JsonElement.Parse(line);
        var from = SenderOf(row);
        var json = row.GetProperty("message");
        var message = SemaTrailJson.Read(json.GetRawText(), from);
        if (Runtime.ProtocolSerializer.TryDeserialize(json.GetRawText(), out _, out _))
            throw new Exception("Runtime accepted a consumer frame");
        types.Add(message.Type);
        var encoded = SemaTrailJson.Write(message.Body, from);
        if (!JsonElement.DeepEquals(json, JsonElement.Parse(encoded))) throw new Exception("Round-trip failed: " + message.Type);
        Reject(() => SemaTrailJson.Read(encoded, from == Sender.Host ? Sender.Consumer : Sender.Host));
        valid++;
    }
}
if (types.Count != 29) throw new Exception("Missing messages.");
foreach (var file in new[] { "conformance/invalid.jsonl", "transport-bindings/legacy-1.0.jsonl" })
    foreach (var line in File.ReadLines(file))
    {
        var row = JsonElement.Parse(line);
        var text = row.GetProperty("message").GetRawText();
        if (file.StartsWith("conformance", StringComparison.Ordinal)) Reject(() => SemaTrailJson.Read(text, SenderOf(row)), row.GetProperty("name").GetString());
        else
        {
            foreach (var sender in Enum.GetValues<Sender>()) Reject(() => SemaTrailJson.Read(text, sender));
            if (!Runtime.ProtocolSerializer.TryDeserialize(text, out var frame, out _) ||
                !JsonElement.DeepEquals(JsonElement.Parse(text), JsonElement.Parse(Runtime.ProtocolSerializer.Serialize(frame))))
                throw new Exception("Runtime example failed");
        }
        rejected++;
    }
Reject(() => SemaTrailJson.Read("""{"type":"stop","body":{"schemaVersion":"0.3.0","requestId":"r","sessionId":"a","sessionId":"b"}}""", Sender.Consumer));
Reject(() => SemaTrailJson.Write(new DescribeCapabilitiesBody(""), Sender.Consumer));
Reject(() => SemaTrailJson.Write(new StopBody("r1", "s1"), Sender.Host));
Reject(() => SemaTrailJson.Read(new string(' ', SemaTrailJson.MaxMessageBytes + 1), Sender.Host));
Console.WriteLine($"{valid} round trips, {types.Count} types, {rejected} negative fixtures, directions and limits OK.");

static Sender SenderOf(JsonElement row) => row.GetProperty("from").GetString() switch
{
    "consumer" => Sender.Consumer, "host" => Sender.Host, _ => throw new JsonException()
};

static void Reject(Action action, string? name = null)
{
    try { action(); }
    catch (JsonException) { return; }
    throw new Exception("Invalid message accepted: " + name);
}
