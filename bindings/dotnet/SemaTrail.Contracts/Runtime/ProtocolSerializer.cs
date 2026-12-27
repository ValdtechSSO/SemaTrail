using System.Buffers;
using System.Diagnostics.CodeAnalysis;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;

namespace SemaTrail.Contracts.Runtime;

internal sealed record Envelope
{
    public required string Type { get; init; }
    public required JsonElement Body { get; init; }
}

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase, UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull, MaxDepth = ProtocolLimits.MaxDepth, RespectNullableAnnotations = true,
    RespectRequiredConstructorParameters = true, AllowDuplicateProperties = false)]
[JsonSerializable(typeof(Envelope))]
[JsonSerializable(typeof(SessionStart))]
[JsonSerializable(typeof(SessionReady))]
[JsonSerializable(typeof(SessionEnd))]
[JsonSerializable(typeof(UserMessage))]
[JsonSerializable(typeof(UiSnapshot))]
[JsonSerializable(typeof(StateChanged))]
[JsonSerializable(typeof(AgentCommand))]
[JsonSerializable(typeof(CommandAcknowledged))]
[JsonSerializable(typeof(CommandResult))]
[JsonSerializable(typeof(UserIntervention))]
[JsonSerializable(typeof(Pause))]
[JsonSerializable(typeof(Resume))]
[JsonSerializable(typeof(Cancel))]
[JsonSerializable(typeof(ProtocolError))]
[JsonSerializable(typeof(ResyncRequired))]
[JsonSerializable(typeof(VisualPayload))]
[JsonSerializable(typeof(ExplainPayload))]
[JsonSerializable(typeof(NavigatePayload))]
[JsonSerializable(typeof(Condition))]
[JsonSerializable(typeof(FillFieldPayload))]
[JsonSerializable(typeof(InvokeActionPayload))]
internal sealed partial class ProtocolJson : JsonSerializerContext;

/// <summary>Única vía para leer y escribir mensajes: aplica límites, tipos conocidos, versión y reglas de cada comando.</summary>
public static class ProtocolSerializer
{
    // One bounded scratch buffer. Concurrent or reentrant calls never share a live writer.
    private static ArrayBufferWriter<byte>? spare;

    private sealed record Kind(string Name, Type Type, JsonTypeInfo Info);

    private static readonly Kind[] Kinds =
    [
        new("sessionStart", typeof(SessionStart), ProtocolJson.Default.SessionStart),
        new("sessionReady", typeof(SessionReady), ProtocolJson.Default.SessionReady),
        new("sessionEnd", typeof(SessionEnd), ProtocolJson.Default.SessionEnd),
        new("userMessage", typeof(UserMessage), ProtocolJson.Default.UserMessage),
        new("uiSnapshot", typeof(UiSnapshot), ProtocolJson.Default.UiSnapshot),
        new("stateChanged", typeof(StateChanged), ProtocolJson.Default.StateChanged),
        new("agentCommand", typeof(AgentCommand), ProtocolJson.Default.AgentCommand),
        new("commandAcknowledged", typeof(CommandAcknowledged), ProtocolJson.Default.CommandAcknowledged),
        new("commandResult", typeof(CommandResult), ProtocolJson.Default.CommandResult),
        new("userIntervention", typeof(UserIntervention), ProtocolJson.Default.UserIntervention),
        new("pause", typeof(Pause), ProtocolJson.Default.Pause),
        new("resume", typeof(Resume), ProtocolJson.Default.Resume),
        new("cancel", typeof(Cancel), ProtocolJson.Default.Cancel),
        new("protocolError", typeof(ProtocolError), ProtocolJson.Default.ProtocolError),
        new("resyncRequired", typeof(ResyncRequired), ProtocolJson.Default.ResyncRequired),
    ];

    /// <summary>Nombres de mensaje de V1.</summary>
    public static IReadOnlyList<string> MessageTypes { get; } = Array.ConvertAll(Kinds, k => k.Name);

    /// <summary>Escribe un mensaje. Lanza si incumple el contrato: es un error de programación, no de entrada.</summary>
    public static string Serialize(ProtocolMessage message)
    {
        var kind = Array.Find(Kinds, k => k.Type == message.GetType()) ?? throw new ArgumentException("Unknown message type.", nameof(message));
        if (MessageValidator.Validate(message) is { } error) throw new ArgumentException($"Invalid message: {error}.", nameof(message));
        // Stream the typed body directly into the envelope instead of materializing a JSON tree.
        var buffer = Interlocked.Exchange(ref spare, null) ?? new ArrayBufferWriter<byte>();
        using (var writer = new Utf8JsonWriter(buffer))
        {
            writer.WriteStartObject();
            writer.WriteString("type", kind.Name);
            writer.WritePropertyName("body");
            JsonSerializer.Serialize(writer, message, kind.Info);
            writer.WriteEndObject();
        }
        if (buffer.WrittenCount > ProtocolLimits.MaxMessageBytes) throw new ArgumentException("Message is too large.", nameof(message));
        var result = Encoding.UTF8.GetString(buffer.WrittenSpan);
        if (buffer.Capacity <= 16 * 1024)
        {
            buffer.Clear();
            Interlocked.CompareExchange(ref spare, buffer, null);
        }
        return result;
    }

    /// <summary>Lee un mensaje no confiable. Nunca lanza; <paramref name="error"/> no revela el contenido recibido.</summary>
    public static bool TryDeserialize(string json, [NotNullWhen(true)] out ProtocolMessage? message, out ErrorCode error)
    {
        message = null;
        error = ErrorCode.InvalidMessage;
        if (json.Length > ProtocolLimits.MaxMessageBytes || Encoding.UTF8.GetByteCount(json) > ProtocolLimits.MaxMessageBytes) return false;
        try
        {
            if (JsonSerializer.Deserialize(json, ProtocolJson.Default.Envelope) is not { } envelope) return false;
            // La versión se comprueba antes que la forma: un esquema posterior puede tener campos que aquí son desconocidos.
            if (envelope.Body.ValueKind == JsonValueKind.Object && envelope.Body.TryGetProperty("schemaVersion", out var version)
                && version.ValueKind == JsonValueKind.String && version.GetString() != ProtocolLimits.SchemaVersion)
            {
                error = ErrorCode.VersionMismatch;
                return false;
            }
            if (Array.Find(Kinds, k => string.Equals(k.Name, envelope.Type, StringComparison.Ordinal)) is not { } kind) return false;
            if (!envelope.Body.TryGetProperty("schemaVersion", out _)) return false;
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
    public static bool TryGetPayload(AgentCommand command, [NotNullWhen(true)] out CommandPayload? payload)
    {
        payload = null;
        try
        {
            payload = command.Action switch
            {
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
    public static JsonElement? WritePayload(CommandPayload payload) => payload switch
    {
        EmptyPayload => null,
        VisualPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.VisualPayload),
        ExplainPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.ExplainPayload),
        NavigatePayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.NavigatePayload),
        Condition p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.Condition),
        FillFieldPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.FillFieldPayload),
        InvokeActionPayload p => JsonSerializer.SerializeToElement(p, ProtocolJson.Default.InvokeActionPayload),
        _ => throw new ArgumentException("Unknown payload type.", nameof(payload)),
    };

    private static T? Read<T>(AgentCommand command, JsonTypeInfo<T> info) where T : CommandPayload =>
        command.Payload is { ValueKind: JsonValueKind.Object } element ? element.Deserialize(info) : null;
}
