namespace SemaTrail.Contracts;

public enum Sender { Consumer, Host, Surface, Controller }

public abstract record MessageBody
{
    [System.Text.Json.Serialization.JsonRequired]
    public string SchemaVersion { get; init; } = SemaTrailJson.Version;
}

public sealed record Target(string Scope, string Id, string? Instance = null);
public sealed record Condition(Target? Activated = null, Target? Visible = null, Target? Enabled = null,
    string? ScopeActive = null, string? RouteActive = null, Target[]? AnyActivated = null) : Runtime.CommandPayload
{
    // Use the same init properties for all profiles, including trimmed clients.
    [System.Text.Json.Serialization.JsonConstructor]
    public Condition() : this(Activated: null) { }

    public bool IsValid() => Runtime.MessageValidator.IsValidCondition(this);
}
public sealed record Limits(int MaxMessageBytes, int MaxPageSize, int MaxTimeoutMs, int MaxPendingEvents, int DedupeSeconds);
public sealed record Feature(string FeatureId, string Title, string Evidence, string[]? Aliases = null,
    string? Description = null, string? ProcedureId = null);
public sealed record Step(string StepId, Target Target, string Explanation, Condition Completion, string Evidence, bool? Optional = null);
public sealed record Element(Target Target, string Role, bool Visible, bool Enabled, string[] AvailableOperations,
    string? Label = null, bool? Expanded = null, bool? Selected = null, bool? Required = null,
    bool? Invalid = null, Target? RevealedBy = null);
public sealed record CommandPayload(int? DurationMs = null, Target? Activated = null, Target? Visible = null,
    Target? Enabled = null, string? ScopeActive = null, string? RouteActive = null, Target[]? AnyActivated = null)
{
    // Proposals carry no authority. Compare all fields, including any unexpected duration.
    public bool Matches(Condition expected) =>
        DurationMs is null && Activated == expected.Activated && Visible == expected.Visible &&
        Enabled == expected.Enabled && ScopeActive == expected.ScopeActive && RouteActive == expected.RouteActive &&
        (AnyActivated is null ? expected.AnyActivated is null :
            expected.AnyActivated is not null && AnyActivated.SequenceEqual(expected.AnyActivated));
}
public sealed record Result(bool? TargetVisible = null, bool? Explained = null, string? Event = null);

// Consumer messages
public abstract record ConsumerRequest(string RequestId) : MessageBody;
public abstract record SessionRequest(string RequestId, string SessionId) : ConsumerRequest(RequestId);

public sealed record DescribeCapabilitiesBody(string RequestId) : ConsumerRequest(RequestId);
public sealed record NegotiateBody(string RequestId, string Version, string[] Profiles, string Locale) : ConsumerRequest(RequestId);
public sealed record RequestSessionBody(string RequestId, string Mode) : ConsumerRequest(RequestId);
public sealed record PauseBody(string RequestId, string SessionId) : SessionRequest(RequestId, SessionId);
public sealed record ResumeBody(string RequestId, string SessionId) : SessionRequest(RequestId, SessionId);
public sealed record StopBody(string RequestId, string SessionId) : SessionRequest(RequestId, SessionId);
public sealed record CancelBody(string RequestId, string SessionId, string CommandId) : SessionRequest(RequestId, SessionId);
public sealed record GetUiStateBody(string RequestId, string SessionId, string? Cursor = null) : SessionRequest(RequestId, SessionId);
public sealed record FindFeaturesBody(string RequestId, string SessionId, string? Query = null,
    string? Cursor = null) : SessionRequest(RequestId, SessionId);
public sealed record GetProcedureBody(string RequestId, string SessionId, string FeatureId, string ProcedureId,
    string MapVersion, string? Cursor = null) : SessionRequest(RequestId, SessionId);
public sealed record ProposeCommandBody(string RequestId, string SessionId, string MapVersion, string ProcedureId,
    string StepId, long ExpectedRevision, Target Target, int TimeoutMs, string Action,
    CommandPayload? Payload = null) : SessionRequest(RequestId, SessionId);
public sealed record GetCommandResultBody(string RequestId, string SessionId, string CommandId) : SessionRequest(RequestId, SessionId);

// Host messages
public sealed record CapabilitiesBody(string RequestId, string[] SupportedProtocolVersions, string[] Profiles,
    string[] Modes, string[] Locales, Limits Limits) : MessageBody;
public sealed record NegotiatedBody(string RequestId, string Version, string[] Profiles, string Locale) : MessageBody;
public sealed record SessionPendingBody(string RequestId, int ExpiresInMs) : MessageBody;
public sealed record SessionReadyBody(string RequestId, string SessionId, string AppId, string BuildId,
    string MapVersion, string Mode, string[] Profiles, string Locale, int LeaseMs, long EventSeq) : MessageBody;
public sealed record CancelAcceptedBody(string RequestId, string SessionId, string CommandId) : MessageBody;
public sealed record SessionPausedBody(string SessionId, long EventSeq, long ObservedRevision,
    string? RequestId = null) : MessageBody;
public sealed record SessionResumedBody(string SessionId, long EventSeq, long ObservedRevision,
    string? RequestId = null) : MessageBody;
public sealed record SessionEndBody(string SessionId, long EventSeq, long ObservedRevision, string Reason,
    string? RequestId = null) : MessageBody;
public sealed record ProtocolErrorBody(string RequestId, string Error, bool Retryable, bool OutcomeKnown,
    string? SessionId = null) : MessageBody;
public sealed record UiSnapshotBody(string RequestId, string SessionId, long Revision, long EventSeq,
    string[] ActiveScopes, Element[] Elements, bool Partial, string? NextCursor = null, string? RouteId = null) : MessageBody;
public sealed record StateChangedBody(string SessionId, long EventSeq, long ObservedRevision) : MessageBody;
public sealed record UserInterventionBody(string SessionId, long EventSeq, long ObservedRevision) : MessageBody;
public sealed record ResyncRequiredBody(string SessionId, long EventSeq, long ObservedRevision) : MessageBody;
public sealed record FeaturesBody(string RequestId, string SessionId, string MapVersion, Feature[] Features,
    bool Partial, string? NextCursor = null) : MessageBody;
public sealed record ProcedureBody(string RequestId, string SessionId, string MapVersion, string FeatureId,
    string ProcedureId, Step[] Steps, bool Partial, string? NextCursor = null) : MessageBody;
public sealed record CommandAcknowledgedBody(string RequestId, string SessionId, string CommandId, long Sequence) : MessageBody;
public sealed record CommandResultBody(string RequestId, string SessionId, string CommandId, long Sequence,
    long ObservedRevision, string Status, Result? Result = null, string? Error = null) : MessageBody;
