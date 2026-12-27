using System.Buffers;
using System.Diagnostics.CodeAnalysis;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;

using SemaTrail.Contracts.Runtime;
using ExecutionPayload = SemaTrail.Contracts.Runtime.CommandPayload;

namespace SemaTrail.Contracts;

[JsonSourceGenerationOptions(GenerationMode = JsonSourceGenerationMode.Metadata, PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase, UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull, MaxDepth = ProtocolLimits.MaxDepth, RespectNullableAnnotations = true,
    RespectRequiredConstructorParameters = true, AllowDuplicateProperties = false)]
[JsonSerializable(typeof(SessionStart))]
[JsonSerializable(typeof(SessionReady))]
[JsonSerializable(typeof(SessionEnd))]
[JsonSerializable(typeof(UserMessage))]
[JsonSerializable(typeof(UiSnapshot), GenerationMode = JsonSourceGenerationMode.Metadata | JsonSourceGenerationMode.Serialization)]
[JsonSerializable(typeof(StateChanged))]
[JsonSerializable(typeof(AgentCommand))]
[JsonSerializable(typeof(CommandAcknowledged))]
[JsonSerializable(typeof(CommandResult), GenerationMode = JsonSourceGenerationMode.Metadata | JsonSourceGenerationMode.Serialization)]
[JsonSerializable(typeof(UserIntervention))]
[JsonSerializable(typeof(Pause))]
[JsonSerializable(typeof(Resume))]
[JsonSerializable(typeof(Cancel))]
[JsonSerializable(typeof(ProtocolError))]
[JsonSerializable(typeof(ResyncRequired))]
[JsonSerializable(typeof(SequencePayload))]
[JsonSerializable(typeof(VisualPayload))]
[JsonSerializable(typeof(ExplainPayload))]
[JsonSerializable(typeof(NavigatePayload))]
[JsonSerializable(typeof(Condition))]
[JsonSerializable(typeof(FillFieldPayload))]
[JsonSerializable(typeof(InvokeActionPayload))]
internal sealed partial class ProtocolJson : JsonSerializerContext;

/// <summary>Única vía para leer y escribir mensajes: aplica límites, tipos conocidos, versión y reglas de cada comando.</summary>
public static partial class SemaTrailJson
{
    // One bounded scratch buffer. Concurrent or reentrant calls never share a live writer.
    private static ArrayBufferWriter<byte>? spare;

    private sealed record Kind(string Name, Type Type, JsonTypeInfo Info, Sender? From)
    {
        internal bool Accepts(Sender? sender) => sender is null ||
            (sender is Sender.Surface or Sender.Controller && (From is null || From == sender));
    }

    private static readonly Kind[] Kinds =
    [
        new("sessionStart", typeof(SessionStart), ProtocolJson.Default.SessionStart, Sender.Surface),
        new("sessionReady", typeof(SessionReady), ProtocolJson.Default.SessionReady, Sender.Controller),
        new("sessionEnd", typeof(SessionEnd), ProtocolJson.Default.SessionEnd, null),
        new("userMessage", typeof(UserMessage), ProtocolJson.Default.UserMessage, Sender.Surface),
        new("uiSnapshot", typeof(UiSnapshot), ProtocolJson.Default.UiSnapshot, Sender.Surface),
        new("stateChanged", typeof(StateChanged), ProtocolJson.Default.StateChanged, Sender.Surface),
        new("agentCommand", typeof(AgentCommand), ProtocolJson.Default.AgentCommand, Sender.Controller),
        new("commandAcknowledged", typeof(CommandAcknowledged), ProtocolJson.Default.CommandAcknowledged, Sender.Surface),
        new("commandResult", typeof(CommandResult), ProtocolJson.Default.CommandResult, Sender.Surface),
        new("userIntervention", typeof(UserIntervention), ProtocolJson.Default.UserIntervention, Sender.Surface),
        new("pause", typeof(Pause), ProtocolJson.Default.Pause, Sender.Surface),
        new("resume", typeof(Resume), ProtocolJson.Default.Resume, Sender.Surface),
        new("cancel", typeof(Cancel), ProtocolJson.Default.Cancel, Sender.Controller),
        new("protocolError", typeof(ProtocolError), ProtocolJson.Default.ProtocolError, null),
        new("resyncRequired", typeof(ResyncRequired), ProtocolJson.Default.ResyncRequired, Sender.Controller),
    ];

    private static Kind? FindKind(Type type)
    {
        foreach (var kind in Kinds)
            if (kind.Type == type) return kind;
        return null;
    }

    private static Kind? FindKind(string name)
    {
        foreach (var kind in Kinds)
            if (kind.Name == name) return kind;
        return null;
    }

    /// <summary>Mensajes entre la superficie y el controlador.</summary>
    public static IReadOnlyList<string> MessageTypes { get; } = Array.ConvertAll(Kinds, k => k.Name);

    /// <summary>Escribe un mensaje. Lanza si incumple el contrato: es un error de programación, no de entrada.</summary>
    public static string Serialize(ProtocolMessage message, Sender? sender = null)
    {
        var kind = FindKind(message.GetType()) ?? throw new ArgumentException("Unknown message type.", nameof(message));
        if (!kind.Accepts(sender)) throw new JsonException("Invalid message direction.");
        if (MessageValidator.Validate(message) is { } error) throw new ArgumentException($"Invalid message: {error}.", nameof(message));
        return WriteEnvelope(kind.Name, message, kind.Info);
    }

    private static string WriteEnvelope(string type, MessageBody message, JsonTypeInfo info)
    {
        // Stream the typed body directly into the envelope instead of materializing a JSON tree.
        var buffer = Interlocked.Exchange(ref spare, null) ?? new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            writer.WriteStartObject();
            writer.WriteString("type", type);
            writer.WritePropertyName("body");
            JsonSerializer.Serialize(writer, message, info);
            writer.WriteEndObject();
        }
        if (buffer.WrittenCount > ProtocolLimits.MaxMessageBytes)
        {
            // Omit only the optional observation, before any bytes reach the transport.
            if (message is UserMessage { State: not null } question)
                return Serialize(question with { State = null }, Sender.Surface);
            if (message is CommandResult { State: not null } resultWithState)
                return Serialize(resultWithState with { State = null }, Sender.Surface);
            throw new ArgumentException("Message is too large.", nameof(message));
        }
        var result = Encoding.UTF8.GetString(buffer.WrittenSpan);
        if (buffer.Capacity <= 16 * 1024)
        {
            buffer.Clear();
            Interlocked.CompareExchange(ref spare, buffer, null);
        }
        return result;
    }

    private static (string Type, JsonElement Body) ReadEnvelope(string json)
    {
        if (json.Length > MaxMessageBytes || Encoding.UTF8.GetByteCount(json) > MaxMessageBytes) throw new JsonException();
        // Parse the envelope and body together. Validate the two keys without materializing another object.
        var root = JsonElement.Parse(json, new JsonDocumentOptions
        {
            AllowDuplicateProperties = false,
            MaxDepth = ProtocolLimits.MaxDepth
        });
        if (root.ValueKind != JsonValueKind.Object || root.GetPropertyCount() != 2 ||
            !root.TryGetProperty("type"u8, out var type) || type.ValueKind != JsonValueKind.String ||
            !root.TryGetProperty("body"u8, out var body) || body.ValueKind != JsonValueKind.Object)
            throw new JsonException();
        // Optional values are omitted. Only visit the tree when a null token is possible.
        if (json.Contains("null") && HasNull(body)) throw new JsonException();
        return (type.GetString()!, body);
    }

    private static bool HasNull(JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.Null) return true;
        if (value.ValueKind == JsonValueKind.Object)
            foreach (var member in value.EnumerateObject())
                if (HasNull(member.Value)) return true;
        if (value.ValueKind == JsonValueKind.Array)
            foreach (var item in value.EnumerateArray())
                if (HasNull(item)) return true;
        return false;
    }

    /// <summary>Lee un mensaje no confiable. Nunca lanza; <paramref name="error"/> no revela el contenido recibido.</summary>
    public static bool TryDeserialize(string json, [NotNullWhen(true)] out ProtocolMessage? message, out ErrorCode error, Sender? sender = null)
    {
        message = null;
        error = ErrorCode.InvalidMessage;
        try
        {
            var envelope = ReadEnvelope(json);
            // La versión se comprueba antes que la forma: un esquema posterior puede tener campos que aquí son desconocidos.
            if (envelope.Body.TryGetProperty("schemaVersion", out var version)
                && version.ValueKind == JsonValueKind.String && !version.ValueEquals(ProtocolLimits.SchemaVersion))
            {
                error = ErrorCode.VersionMismatch;
                return false;
            }
            if (FindKind(envelope.Type) is not { } kind) return false;
            if (!kind.Accepts(sender)) return false;
            if (envelope.Body.Deserialize(kind.Info) is not ProtocolMessage parsed || MessageValidator.Validate(parsed) is not null) return false;
            message = parsed;
            return true;
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException or NotSupportedException)
        {
            return false;
        }
    }

    /// <summary>Obtiene los datos tipados de un comando y comprueba que el objetivo procede.</summary>
    public static bool TryGetPayload(AgentCommand command, [NotNullWhen(true)] out ExecutionPayload? payload)
    {
        payload = null;
        try
        {
            payload = command.Action switch
            {
                CommandNames.ExecuteSequence => Read(command, ProtocolJson.Default.SequencePayload),
                CommandNames.Highlight or CommandNames.MoveCursor => Read(command, ProtocolJson.Default.VisualPayload),
                CommandNames.Explain => Read(command, ProtocolJson.Default.ExplainPayload),
                CommandNames.Navigate => Read(command, ProtocolJson.Default.NavigatePayload),
                CommandNames.WaitForUser => Read(command, ProtocolJson.Default.Condition),
                CommandNames.FillField => Read(command, ProtocolJson.Default.FillFieldPayload),
                CommandNames.InvokeAction => Read(command, ProtocolJson.Default.InvokeActionPayload),
                CommandNames.GetUiState or CommandNames.GetAvailableActions or CommandNames.Activate or CommandNames.Stop
                    => command.Payload is null ? new EmptyPayload() : null,
                _ => null,
            };
        }
        catch (Exception e) when (e is JsonException or InvalidOperationException)
        {
            return false;
        }
        if (payload is not null && !MessageValidator.IsValid(command, payload)) payload = null;
        return payload is not null;
    }

    /// <summary>Crea el JSON de los datos de un comando.</summary>
    public static JsonElement? WritePayload(ExecutionPayload payload) => payload switch
    {
        EmptyPayload => null,
        SequencePayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.SequencePayload),
        VisualPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.VisualPayload),
        ExplainPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.ExplainPayload),
        NavigatePayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.NavigatePayload),
        Condition p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.Condition),
        FillFieldPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.FillFieldPayload),
        InvokeActionPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.InvokeActionPayload),
        _ => throw new ArgumentException("Unknown payload type.", nameof(payload)),
    };

    private static T? Read<T>(AgentCommand command, JsonTypeInfo<T> info) where T : ExecutionPayload =>
        command.Payload is { ValueKind: JsonValueKind.Object } element ? element.Deserialize(info) : null;
}
