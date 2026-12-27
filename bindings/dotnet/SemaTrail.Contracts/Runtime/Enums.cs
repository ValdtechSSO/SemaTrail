using System.Text.Json;
using System.Text.Json.Serialization;

namespace SemaTrail.Contracts.Runtime;

/// <summary>Modo de asistencia. La ejecución real no existe en esta versión y no tiene valor reservado.</summary>
[JsonConverter(typeof(AssistanceModeConverter))]
public enum AssistanceMode
{
    /// <summary>Señala y explica; solo actúa el usuario.</summary>
    Guided,
    /// <summary>Ejecuta acciones registradas en un entorno aislado que certifica el host.</summary>
    Demonstration,
}

/// <summary>Efecto de una operación, clasificado por la aplicación y nunca por el agente.</summary>
[JsonConverter(typeof(ActionImpactConverter))]
public enum ActionImpact
{
    /// <summary>Solo capa de asistencia.</summary>
    Visual,
    /// <summary>Abre una ruta o un diálogo.</summary>
    Navigation,
    /// <summary>Muestra datos ya accesibles.</summary>
    Read,
    /// <summary>Modifica un campo sin persistirlo.</summary>
    LocalEdit,
    /// <summary>Persiste datos de negocio.</summary>
    BusinessWrite,
    /// <summary>Envía, exporta, borra o cambia permisos. Bloqueado en esta versión.</summary>
    Sensitive,
}

/// <summary>Papel accesible de un elemento.</summary>
[JsonConverter(typeof(ElementRoleConverter))]
public enum ElementRole
{
    /// <summary>Botón.</summary>
    Button,
    /// <summary>Enlace o entrada de navegación.</summary>
    Link,
    /// <summary>Campo de texto.</summary>
    TextBox,
    /// <summary>Lista desplegable.</summary>
    ComboBox,
    /// <summary>Casilla.</summary>
    CheckBox,
    /// <summary>Diálogo.</summary>
    Dialog,
    /// <summary>Tabla o cuadrícula.</summary>
    Grid,
    /// <summary>Región sin papel más específico.</summary>
    Region,
}

/// <summary>Operaciones que un elemento admite.</summary>
[JsonConverter(typeof(ElementOperationConverter))]
public enum ElementOperation
{
    /// <summary>Se puede resaltar y señalar.</summary>
    Highlight,
    /// <summary>Se puede activar mediante una acción registrada.</summary>
    Activate,
    /// <summary>Admite un valor de demostración.</summary>
    Fill,
}

/// <summary>Estado final de un comando.</summary>
[JsonConverter(typeof(CommandStatusConverter))]
public enum CommandStatus
{
    /// <summary>Completado con evidencia observada.</summary>
    Succeeded,
    /// <summary>No se intentó.</summary>
    Rejected,
    /// <summary>Se intentó y falló.</summary>
    Failed,
    /// <summary>Venció el plazo.</summary>
    TimedOut,
    /// <summary>Se canceló.</summary>
    Cancelled,
    /// <summary>Pudo surtir efecto, pero no se sabe. No se repite sin reconciliar.</summary>
    OutcomeUnknown,
}

/// <summary>Códigos de error de SemaTrail. Los de confirmación llegarán con la ejecución real.</summary>
[JsonConverter(typeof(ErrorCodeConverter))]
public enum ErrorCode
{
    /// <summary>El objetivo no está registrado o montado.</summary>
    TargetNotFound,
    /// <summary>Hay varias instancias y falta la referencia.</summary>
    TargetAmbiguous,
    /// <summary>El objetivo está deshabilitado.</summary>
    TargetDisabled,
    /// <summary>El objetivo no es visible.</summary>
    TargetNotVisible,
    /// <summary>La revisión esperada no es la actual.</summary>
    StaleState,
    /// <summary>La acción o la ruta no están registradas.</summary>
    ActionNotRegistered,
    /// <summary>El modo no admite la operación.</summary>
    UnsupportedMode,
    /// <summary>La política lo deniega.</summary>
    NotAuthorized,
    /// <summary>Venció el plazo.</summary>
    Timeout,
    /// <summary>El usuario intervino.</summary>
    UserInterrupted,
    /// <summary>La sesión caducó o terminó.</summary>
    SessionExpired,
    /// <summary>Versión de protocolo o de producto incompatible.</summary>
    VersionMismatch,
    /// <summary>Se perdió la conexión.</summary>
    ConnectionLost,
    /// <summary>No se conoce el resultado.</summary>
    OutcomeUnknown,
    /// <summary>El mensaje incumple el contrato.</summary>
    InvalidMessage,
    /// <summary>Secuencia repetida, atrasada o comando en vuelo.</summary>
    SequenceConflict,
    /// <summary>La acción de la aplicación falló. Sin detalles internos.</summary>
    ActionFailed,
}

/// <summary>
/// Conversor estricto con tabla explícita: distingue mayúsculas, no acepta números ni combinaciones y no usa reflexión, así que se
/// comporta igual en .NET, Native AOT y NetWasm.
/// </summary>
public abstract class StrictEnumConverter<T>(params (T Value, string Name)[] map) : JsonConverter<T> where T : struct, Enum
{
    /// <summary>Tabla de valores y nombres, para generar el esquema y las pruebas.</summary>
    public IReadOnlyList<(T Value, string Name)> Map => map;

    /// <inheritdoc />
    public override T Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType == JsonTokenType.String)
        {
            var text = reader.GetString();
            foreach (var (value, name) in map)
                if (string.Equals(name, text, StringComparison.Ordinal)) return value;
        }
        throw new JsonException("Unknown enum value.");
    }

    /// <inheritdoc />
    public override void Write(Utf8JsonWriter writer, T value, JsonSerializerOptions options)
    {
        foreach (var (candidate, name) in map)
            if (EqualityComparer<T>.Default.Equals(candidate, value)) { writer.WriteStringValue(name); return; }
        throw new JsonException("Undefined enum value.");
    }
}

/// <summary>Conversor de <see cref="AssistanceMode"/>.</summary>
public sealed class AssistanceModeConverter() : StrictEnumConverter<AssistanceMode>(
    (AssistanceMode.Guided, "guided"), (AssistanceMode.Demonstration, "demonstration"));

/// <summary>Conversor de <see cref="ActionImpact"/>.</summary>
public sealed class ActionImpactConverter() : StrictEnumConverter<ActionImpact>(
    (ActionImpact.Visual, "visual"), (ActionImpact.Navigation, "navigation"), (ActionImpact.Read, "read"),
    (ActionImpact.LocalEdit, "localEdit"), (ActionImpact.BusinessWrite, "businessWrite"), (ActionImpact.Sensitive, "sensitive"));

/// <summary>Conversor de <see cref="ElementRole"/>.</summary>
public sealed class ElementRoleConverter() : StrictEnumConverter<ElementRole>(
    (ElementRole.Button, "button"), (ElementRole.Link, "link"), (ElementRole.TextBox, "textbox"), (ElementRole.ComboBox, "combobox"),
    (ElementRole.CheckBox, "checkbox"), (ElementRole.Dialog, "dialog"), (ElementRole.Grid, "grid"), (ElementRole.Region, "region"));

/// <summary>Conversor de <see cref="ElementOperation"/>.</summary>
public sealed class ElementOperationConverter() : StrictEnumConverter<ElementOperation>(
    (ElementOperation.Highlight, "highlight"), (ElementOperation.Activate, "activate"), (ElementOperation.Fill, "fill"));

/// <summary>Conversor de <see cref="CommandStatus"/>.</summary>
public sealed class CommandStatusConverter() : StrictEnumConverter<CommandStatus>(
    (CommandStatus.Succeeded, "succeeded"), (CommandStatus.Rejected, "rejected"), (CommandStatus.Failed, "failed"),
    (CommandStatus.TimedOut, "timedOut"), (CommandStatus.Cancelled, "cancelled"), (CommandStatus.OutcomeUnknown, "outcomeUnknown"));

/// <summary>Conversor de <see cref="ErrorCode"/>.</summary>
public sealed class ErrorCodeConverter() : StrictEnumConverter<ErrorCode>(
    (ErrorCode.TargetNotFound, "TARGET_NOT_FOUND"), (ErrorCode.TargetAmbiguous, "TARGET_AMBIGUOUS"),
    (ErrorCode.TargetDisabled, "TARGET_DISABLED"), (ErrorCode.TargetNotVisible, "TARGET_NOT_VISIBLE"),
    (ErrorCode.StaleState, "STALE_STATE"), (ErrorCode.ActionNotRegistered, "ACTION_NOT_REGISTERED"),
    (ErrorCode.UnsupportedMode, "UNSUPPORTED_MODE"), (ErrorCode.NotAuthorized, "NOT_AUTHORIZED"), (ErrorCode.Timeout, "TIMEOUT"),
    (ErrorCode.UserInterrupted, "USER_INTERRUPTED"), (ErrorCode.SessionExpired, "SESSION_EXPIRED"),
    (ErrorCode.VersionMismatch, "VERSION_MISMATCH"), (ErrorCode.ConnectionLost, "CONNECTION_LOST"),
    (ErrorCode.OutcomeUnknown, "OUTCOME_UNKNOWN"), (ErrorCode.InvalidMessage, "INVALID_MESSAGE"),
    (ErrorCode.SequenceConflict, "SEQUENCE_CONFLICT"), (ErrorCode.ActionFailed, "ACTION_FAILED"));
