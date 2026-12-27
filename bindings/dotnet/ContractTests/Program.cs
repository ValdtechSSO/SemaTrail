using System.Text.Json;
using SemaTrail.Contracts;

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
        if (SemaTrailJson.TryDeserialize(json.GetRawText(), out _, out _))
            throw new Exception("Runtime accepted a consumer frame");
        types.Add(message.Type);
        var encoded = SemaTrailJson.Write(message.Body, from);
        if (!JsonElement.DeepEquals(json, JsonElement.Parse(encoded))) throw new Exception("Round-trip failed: " + message.Type);
        Reject(() => SemaTrailJson.Read(encoded, from == Sender.Host ? Sender.Consumer : Sender.Host));
        valid++;
    }
}
if (types.Count != 29) throw new Exception("Missing messages.");
var ui = new HashSet<string>();
foreach (var line in File.ReadLines("conformance/surface.jsonl"))
{
    var row = JsonElement.Parse(line);
    var sender = SenderOf(row);
    var frame = row.GetProperty("message");
    var text = frame.GetRawText();
    var message = SemaTrailJson.Read(text, sender);
    ui.Add(message.Type);
    if (!JsonElement.DeepEquals(frame, JsonElement.Parse(SemaTrailJson.Write(message.Body, sender))))
        throw new Exception("UI round-trip failed: " + message.Type);
    foreach (var old in new[] { "1.0", "0.3.0", "0.4.0", "0.5.0", "0.6.0" })
        Reject(() => SemaTrailJson.Read(text.Replace("0.7.0", old), sender));
    foreach (var other in Enum.GetValues<Sender>())
    {
        if (other == sender || (other is Sender.Surface or Sender.Controller && message.Type is "protocolError" or "sessionEnd")) continue;
        Reject(() => SemaTrailJson.Read(text, other));
        Reject(() => SemaTrailJson.Write(message.Body, other));
    }
    if (message.Type == "sessionReady") Reject(() => SemaTrailJson.Read(text.Replace(",\"knowledgeAvailable\":true", ""), sender));
    if (message.Type == "agentCommand")
    {
        var invalid = System.Text.Json.Nodes.JsonNode.Parse(text)!;
        invalid["body"]!["sequence"] = SemaTrailJson.MaxCounter + 1;
        Reject(() => SemaTrailJson.Read(invalid.ToJsonString(), sender));
    }
}
Reject(() => SemaTrailJson.Read("""{"type":"cancel","body":{"schemaVersion":"0.7.0","sessionId":"a","commandId":null}}""", Sender.Controller));
SemaTrailJson.Read("""{"type":"userMessage","body":{"schemaVersion":"0.7.0","sessionId":"a","text":"null"}}""", Sender.Surface);
if (!ui.SetEquals(SemaTrailJson.MessageTypes)) throw new Exception("Missing UI messages.");
Console.WriteLine($"UI: {ui.Count} types, directions and versions OK.");
foreach (var file in new[] { "conformance/invalid.jsonl", "transport-bindings/legacy-1.0.jsonl" })
    foreach (var line in File.ReadLines(file))
    {
        var row = JsonElement.Parse(line);
        var text = row.GetProperty("message").GetRawText();
        if (file.StartsWith("conformance", StringComparison.Ordinal)) Reject(() => SemaTrailJson.Read(text, SenderOf(row)), row.GetProperty("name").GetString());
        else
        {
            foreach (var sender in Enum.GetValues<Sender>()) Reject(() => SemaTrailJson.Read(text, sender));
            if (SemaTrailJson.TryDeserialize(text, out _, out _)) throw new Exception("Retired frame accepted.");
        }
        rejected++;
    }
Reject(() => SemaTrailJson.Read("""{"type":"stop","body":{"schemaVersion":"0.7.0","requestId":"r","sessionId":"a","sessionId":"b"}}""", Sender.Consumer));
Reject(() => SemaTrailJson.Write(new DescribeCapabilitiesBody(""), Sender.Consumer));
Reject(() => SemaTrailJson.Write(new StopBody("r1", "s1"), Sender.Host));
Reject(() => SemaTrailJson.Read(new string(' ', SemaTrailJson.MaxMessageBytes + 1), Sender.Host));
Console.WriteLine($"{valid} round trips, {types.Count} types, {rejected} negative fixtures, directions and limits OK.");

static Sender SenderOf(JsonElement row) => row.GetProperty("from").GetString() switch
{
    "consumer" => Sender.Consumer, "host" => Sender.Host, "surface" => Sender.Surface, "controller" => Sender.Controller, _ => throw new JsonException()
};

static void Reject(Action action, string? name = null)
{
    try { action(); }
    catch (JsonException) { return; }
    throw new Exception("Invalid message accepted: " + name);
}
