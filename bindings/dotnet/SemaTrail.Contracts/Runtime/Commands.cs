using System.Text.Json;

namespace SemaTrail.Contracts.Runtime;

/// <summary>Comandos de SemaTrail. Un nombre fuera de esta lista se rechaza.</summary>
public static class CommandNames
{
#pragma warning disable CS1591 // Los nombres se describen en runtime/README.md
    public const string GetUiState = "getUiState";
    public const string GetAvailableActions = "getAvailableActions";
    public const string Navigate = "navigate";
    public const string Highlight = "highlight";
    public const string MoveCursor = "moveCursor";
    public const string Explain = "explain";
    public const string ExecuteSequence = "executeSequence";
    public const string WaitForUser = "waitForUser";
    public const string Activate = "activate";
    public const string FillField = "fillField";
    public const string InvokeAction = "invokeAction";
    public const string Stop = "stop";
#pragma warning restore CS1591

    /// <summary>Todos los comandos de SemaTrail.</summary>
    public static IReadOnlyList<string> All { get; } =
        [GetUiState, GetAvailableActions, Navigate, Highlight, MoveCursor, Explain, WaitForUser, ExecuteSequence, Activate, FillField, InvokeAction, Stop];
}

/// <summary>Propuesta de comando. Que sea válida no significa que esté autorizada.</summary>
public sealed record AgentCommand : ProtocolMessage
{
    /// <summary>Identificador único en la sesión.</summary>
    public required string CommandId { get; init; }
    /// <summary>Secuencia creciente, desde 1.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long Sequence { get; init; }
    /// <summary>Revisión sobre la que se decidió el comando.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long ExpectedRevision { get; init; }
    /// <summary>Uno de <see cref="CommandNames"/>.</summary>
    public required string Action { get; init; }
    /// <summary>Objetivo, si el comando lo necesita.</summary>
    public Target? Target { get; init; }
    /// <summary>Datos propios del comando; se validan según <see cref="Action"/>.</summary>
    public JsonElement? Payload { get; init; }
    /// <summary>Plazo máximo en milisegundos.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public int TimeoutMs { get; init; }
}

/// <summary>Datos de un comando ya validados.</summary>
public abstract record CommandPayload;

/// <summary>Comando sin datos.</summary>
public sealed record EmptyPayload : CommandPayload;

/// <summary>Duración de un efecto visual.</summary>
public sealed record VisualPayload : CommandPayload
{
    /// <summary>Duración en milisegundos. En un resaltado, 0 lo mantiene hasta que se complete la espera o se señale otra cosa.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public int DurationMs { get; init; }
}

/// <summary>Texto que se muestra al usuario, siempre como texto plano.</summary>
public sealed record ExplainPayload : CommandPayload
{
    /// <summary>Texto.</summary>
    public required string Text { get; init; }
}

/// <summary>Ruta lógica registrada.</summary>
public sealed record NavigatePayload : CommandPayload
{
    /// <summary>Identificador de ruta; nunca una URL.</summary>
    public required string RouteId { get; init; }
}

/// <summary>Valor sintético para una demostración.</summary>
public sealed record FillFieldPayload : CommandPayload
{
    /// <summary>Clave de un dato de demostración que conoce la aplicación; no es un valor libre del agente.</summary>
    public required string SampleKey { get; init; }
}

/// <summary>Acción registrada por la aplicación.</summary>
public sealed record InvokeActionPayload : CommandPayload
{
    /// <summary>Identificador de la acción.</summary>
    public required string ActionId { get; init; }
}

/// <summary>One guided step. Its fixed order cannot encode arbitrary commands or nested sequences.</summary>
public sealed record SequencePayload(int DurationMs, string Text, Condition Condition, int EffectTimeoutMs) : CommandPayload
{
    public const int Count = 4;
    public static string ActionAt(int index) => index switch
    {
        0 => CommandNames.MoveCursor, 1 => CommandNames.Highlight,
        2 => CommandNames.Explain, 3 => CommandNames.WaitForUser,
        _ => throw new ArgumentOutOfRangeException(nameof(index))
    };

    // The host authorizes the same commands the surface will execute. Only the envelope is sent.
    public AgentCommand Part(AgentCommand envelope, int index) => envelope with
    {
        Action = ActionAt(index),
        Target = index == Count - 1 ? null : envelope.Target,
        TimeoutMs = index == Count - 1 ? envelope.TimeoutMs : Math.Min(EffectTimeoutMs, envelope.TimeoutMs),
        Payload = SemaTrailJson.WritePayload(index switch
        {
            0 => new VisualPayload { DurationMs = DurationMs },
            1 => new VisualPayload { DurationMs = 0 },
            2 => new ExplainPayload { Text = Text },
            _ => Condition
        })
    };
}
