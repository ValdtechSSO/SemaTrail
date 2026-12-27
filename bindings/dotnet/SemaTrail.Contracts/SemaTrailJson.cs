using SemaTrail.Contracts.Runtime;
using System.Text.Json;

namespace SemaTrail.Contracts;

public sealed record Message(string Type, MessageBody Body);

public static partial class SemaTrailJson
{
    public const string Version = "0.6.0";
    public const long MaxCounter = 9_007_199_254_740_991;
    public const int MaxMessageBytes = 262_144;

    public static Message Read(string text, Sender sender)
    {
        if (sender is Sender.Surface or Sender.Controller)
        {
            if (!TryDeserialize(text, out var frame, out _, sender)) throw new JsonException("Invalid message for this direction.");
            return new(FindKind(frame.GetType())!.Name, frame);
        }
        var envelope = ReadEnvelope(text);
        return new(envelope.Type, ReadBody(envelope.Type, envelope.Body, sender));
    }

    private static MessageBody ReadBody(string type, JsonElement fields, Sender sender)
    {
        if (!ConsumerMetadata.Bodies.TryGetValue(type, out var metadata) || !Schema.Accepts(sender, type, fields))
            throw new JsonException("Invalid message for this direction.");
        return (MessageBody)fields.Deserialize(metadata)!;
    }

    public static string Write(MessageBody body, Sender sender)
    {
        if (body is ProtocolMessage frame)
        {
            try { return Serialize(frame, sender); }
            catch (ArgumentException) { throw new JsonException("Invalid execution message."); }
        }
        var (type, metadata) = ConsumerMetadata.Bodies.FirstOrDefault(entry => entry.Value.Type == body.GetType());
        if (metadata is null) throw new JsonException("Unknown message body.");
        var fields = JsonSerializer.SerializeToElement(body, metadata);
        if (!Schema.Accepts(sender, type, fields)) throw new JsonException("Invalid message for this direction.");
        return WriteEnvelope(type, body, metadata);
    }
}
