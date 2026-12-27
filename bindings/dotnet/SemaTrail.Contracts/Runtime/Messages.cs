namespace SemaTrail.Contracts.Runtime;

/// <summary>Mensaje de una sesión. <see cref="SemaTrailJson"/> lo envuelve como <c>{ "type", "body" }</c>.</summary>
public abstract record ProtocolMessage : MessageBody
{
    /// <summary>Sesión a la que pertenece el mensaje.</summary>
    public required string SessionId { get; init; }
}

/// <summary>El cliente solicita una sesión. La identidad la aporta el canal autenticado, nunca este mensaje.</summary>
public sealed record SessionStart : ProtocolMessage
{
    /// <summary>Opt-in for the fixed guided sequence. Absent means individual commands only.</summary>
    public bool? Sequences { get; init; }
    /// <summary>Offers a fresh observation with a successful guided wait.</summary>
    public bool? StateAfterWait { get; init; }
    /// <summary>Aplicación integrada.</summary>
    public required string AppId { get; init; }
    /// <summary>Build exacto del producto.</summary>
    public required string AppVersion { get; init; }
    /// <summary>Modo solicitado; decide el host.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public AssistanceMode RequestedMode { get; init; }
    /// <summary>Idioma de la interfaz.</summary>
    public required string Locale { get; init; }
}

/// <summary>El host acepta la sesión y fija sus condiciones.</summary>
public sealed record SessionReady : ProtocolMessage
{
    /// <summary>Modo concedido.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public AssistanceMode Mode { get; init; }
    /// <summary>Comandos que el host puede enviar.</summary>
    public required IReadOnlyList<string> Commands { get; init; }
    /// <summary>Indica si existe catálogo para este build.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public bool KnowledgeAvailable { get; init; }
    /// <summary>Allows a snapshot with the first question in guided mode.</summary>
    public bool? StateOnQuestion { get; init; }
    /// <summary>Accepts the offered observation on the surface channel.</summary>
    public bool? StateAfterWait { get; init; }
}

/// <summary>Fin de la sesión.</summary>
public sealed record SessionEnd : ProtocolMessage
{
    /// <summary>Motivo, si no fue un cierre normal.</summary>
    public ErrorCode? Error { get; init; }
}

/// <summary>Pregunta que el usuario escribe en el panel.</summary>
public sealed record UserMessage : ProtocolMessage
{
    /// <summary>Complete initial observation, when accepted by the controller.</summary>
    public UiSnapshot? State { get; init; }
    /// <summary>Texto no confiable.</summary>
    public required string Text { get; init; }
}

/// <summary>Elemento observable. Nunca contiene el valor de un campo.</summary>
public sealed record UiElement
{
    /// <summary>Pantalla o diálogo.</summary>
    public required string Scope { get; init; }
    /// <summary>Identificador estable.</summary>
    public required string Id { get; init; }
    /// <summary>Instancia opaca.</summary>
    public string? Instance { get; init; }
    /// <summary>Etiqueta procedente de metadatos seguros.</summary>
    public string? Label { get; init; }
    /// <summary>Papel accesible.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public ElementRole Role { get; init; }
    /// <summary>Es visible.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public bool Visible { get; init; }
    /// <summary>Está habilitado.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public bool Enabled { get; init; }
    /// <summary>Está desplegado, si procede.</summary>
    public bool? Expanded { get; init; }
    /// <summary>Es la opción elegida, como una pestaña, si procede.</summary>
    public bool? Selected { get; init; }
    /// <summary>Es obligatorio, si se conoce.</summary>
    public bool? Required { get; init; }
    /// <summary>Tiene un error de validación, si se conoce. No incluye el texto.</summary>
    public bool? Invalid { get; init; }
    /// <summary>Control que muestra este mientras está oculto, como el grupo de una entrada de menú. Puede estar oculto a su vez.</summary>
    public Target? RevealedBy { get; init; }
    /// <summary>Operaciones admitidas.</summary>
    public required IReadOnlyList<ElementOperation> Operations { get; init; }
    /// <summary>Efecto declarado por la aplicación.</summary>
    public ActionImpact Impact { get; init; }
}

/// <summary>Estado semántico mínimo de la interfaz.</summary>
public sealed record UiSnapshot : ProtocolMessage
{
    /// <summary>Build exacto del producto.</summary>
    public required string AppVersion { get; init; }
    /// <summary>Revisión monotónica.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long Revision { get; init; }
    /// <summary>Ruta lógica actual.</summary>
    public string? RouteId { get; init; }
    /// <summary>Idioma de la interfaz.</summary>
    public required string Locale { get; init; }
    /// <summary>Pantallas y diálogos activos.</summary>
    public required IReadOnlyList<string> ActiveScopes { get; init; }
    /// <summary>Elementos montados.</summary>
    public required IReadOnlyList<UiElement> Elements { get; init; }
    /// <summary>Acciones registradas; informativas, no autorizan.</summary>
    public required IReadOnlyList<string> Capabilities { get; init; }
    /// <summary>Se omitieron elementos por superar el límite.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public bool Partial { get; init; }
    /// <summary>Lo último que ha activado el usuario, en orden. Dice qué control, nunca qué escribió o eligió.</summary>
    public IReadOnlyList<UiActivation>? Activations { get; init; }
}

/// <summary>El usuario usó un control.</summary>
/// <param name="Sequence">Orden dentro de la página; no se reinicia con la sesión.</param>
/// <param name="Target">Control.</param>
/// <param name="Skipped">No lo usó: pidió seguir sin él.</param>
public sealed record UiActivation(long Sequence, Target Target, bool Skipped = false);

/// <summary>Aviso de cambio semántico, sin contenido.</summary>
public sealed record StateChanged : ProtocolMessage
{
    /// <summary>Nueva revisión.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long Revision { get; init; }
}

/// <summary>El SDK aceptó el comando; no implica que haya terminado.</summary>
public sealed record CommandAcknowledged : ProtocolMessage
{
    /// <summary>Comando aceptado.</summary>
    public required string CommandId { get; init; }
    /// <summary>Secuencia del comando.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long Sequence { get; init; }
}

/// <summary>Datos observados al completar un comando.</summary>
public sealed record ResultData
{
    /// <summary>Only effects actually attempted, in execution order.</summary>
    public SequenceStep[]? Steps { get; init; }
    /// <summary>El objetivo era visible.</summary>
    public bool? TargetVisible { get; init; }
    /// <summary>Ruta observada tras navegar.</summary>
    public string? RouteId { get; init; }
    /// <summary>Evento observado al esperar.</summary>
    public string? Event { get; init; }
    /// <summary>Acciones disponibles.</summary>
    public IReadOnlyList<string>? Actions { get; init; }
}

/// <summary>Resultado final de un comando.</summary>
public sealed record CommandResult : ProtocolMessage
{
    /// <summary>Comando.</summary>
    public required string CommandId { get; init; }
    /// <summary>Secuencia del comando.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long Sequence { get; init; }
    /// <summary>Estado final.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public CommandStatus Status { get; init; }
    /// <summary>Revisión observada al terminar.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long ObservedRevision { get; init; }
    /// <summary>Error, si no tuvo éxito.</summary>
    public ErrorCode? Error { get; init; }
    /// <summary>Datos observados.</summary>
    public ResultData? Result { get; init; }
    /// <summary>Complete surface observation captured after a successful wait.</summary>
    public UiSnapshot? State { get; init; }
}

/// <summary>El usuario intervino. No describe teclas ni texto.</summary>
public sealed record UserIntervention : ProtocolMessage
{
    /// <summary>Revisión tras la intervención.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public long Revision { get; init; }
}

/// <summary>Pausa la sesión.</summary>
public sealed record Pause : ProtocolMessage;

/// <summary>Reanuda la sesión.</summary>
public sealed record Resume : ProtocolMessage;

/// <summary>Cancela el comando en vuelo.</summary>
public sealed record Cancel : ProtocolMessage
{
    /// <summary>Comando concreto, o el que esté en vuelo.</summary>
    public string? CommandId { get; init; }
}

/// <summary>Error de protocolo, sin detalles internos.</summary>
public sealed record ProtocolError : ProtocolMessage
{
    /// <summary>Código.</summary>
    [System.Text.Json.Serialization.JsonRequired]
    public ErrorCode Error { get; init; }
}

/// <summary>El receptor necesita un snapshot nuevo.</summary>
public sealed record ResyncRequired : ProtocolMessage;

/// <summary>One attempted effect. The outer error belongs to the last failed effect.</summary>
public sealed record SequenceStep(string Action, CommandStatus Status);
