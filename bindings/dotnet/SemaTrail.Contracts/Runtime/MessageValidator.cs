namespace SemaTrail.Contracts.Runtime;

/// <summary>Reglas que el esquema JSON no expresa por sí solo. Devuelve el nombre del campo incorrecto, nunca su contenido.</summary>
internal static class MessageValidator
{
    public static string? Validate(ProtocolMessage message)
    {
        if (message.SchemaVersion != ProtocolLimits.SchemaVersion) return "schemaVersion";
        if (!Id(message.SessionId)) return "sessionId";
        return message switch
        {
            SessionStart m => !Id(m.AppId) ? "appId" : !Id(m.AppVersion) ? "appVersion" : !Id(m.Locale) ? "locale" : null,
            SessionReady m when m.StateOnQuestion == true && m.Mode != AssistanceMode.Guided => "stateOnQuestion",
            SessionReady m => m.StateAfterWait == true && m.Mode != AssistanceMode.Guided ? "stateAfterWait" : m.Commands.Count > ProtocolLimits.MaxListItems || m.Commands.Any(c => !CommandNames.All.Contains(c)) ? "commands" : null,
            UserMessage m when m.State is { } snapshot && (snapshot.Partial || snapshot.SessionId != m.SessionId ||
                Validate(snapshot) is not null) => "state",
            UserMessage m => Text(m.Text) ? null : "text",
            UiSnapshot m => Snapshot(m),
            StateChanged m => m.Revision is < 0 or > SemaTrailJson.MaxCounter ? "revision" : null,
            UserIntervention m => m.Revision is < 0 or > SemaTrailJson.MaxCounter ? "revision" : null,
            AgentCommand m => Command(m),
            CommandAcknowledged m => !Id(m.CommandId) ? "commandId" : m.Sequence is < 1 or > SemaTrailJson.MaxCounter ? "sequence" : null,
            CommandResult m => Result(m),
            Cancel m => m.CommandId is null || Id(m.CommandId) ? null : "commandId",
            _ => null,
        };
    }

    public static bool IsValid(AgentCommand command, CommandPayload payload)
    {
        var needsTarget = command.Action is CommandNames.ExecuteSequence or CommandNames.Highlight or CommandNames.MoveCursor or CommandNames.Activate or CommandNames.FillField;
        var allowsTarget = needsTarget || command.Action is CommandNames.Explain;
        if (command.Target is null ? needsTarget : !allowsTarget) return false;
        return payload switch
        {
            SequencePayload p => p.DurationMs is >= 0 and <= ProtocolLimits.MaxDurationMs &&
                p.EffectTimeoutMs is >= 1 and <= ProtocolLimits.MaxTimeoutMs && Text(p.Text) && p.Condition is not null && p.Condition.IsValid(),
            VisualPayload p => p.DurationMs is >= 0 and <= ProtocolLimits.MaxDurationMs,
            ExplainPayload p => Text(p.Text),
            NavigatePayload p => Id(p.RouteId),
            Condition p => p.IsValid(),
            FillFieldPayload p => Id(p.SampleKey),
            InvokeActionPayload p => Id(p.ActionId),
            _ => true,
        };
    }

    internal static bool IsValidCondition(Condition p) =>
        (p.Activated is null ? 0 : 1) + (p.Visible is null ? 0 : 1) + (p.ScopeActive is null ? 0 : 1) + (p.RouteActive is null ? 0 : 1) + (p.AnyActivated is null ? 0 : 1) + (p.Enabled is null ? 0 : 1) == 1
        && (p.Activated is null || Target(p.Activated)) && (p.Visible is null || Target(p.Visible)) && (p.ScopeActive is null || Id(p.ScopeActive)) && (p.RouteActive is null || Id(p.RouteActive))
        && (p.Enabled is null || Target(p.Enabled)) && (p.AnyActivated is null || (p.AnyActivated.Length is > 0 and <= ProtocolLimits.MaxListItems && p.AnyActivated.All(t => t is not null && Target(t)) && Unique(p.AnyActivated)));

    private static bool Unique(Target[] alternatives)
    {
        for (int i = 1; i < alternatives.Length; i++)
            for (int j = 0; j < i; j++)
                if (alternatives[i] == alternatives[j]) return false;
        return true;
    }

    private static string? Command(AgentCommand m)
    {
        if (!Id(m.CommandId)) return "commandId";
        if (m.Sequence is < 1 or > SemaTrailJson.MaxCounter) return "sequence";
        if (m.ExpectedRevision is < 0 or > SemaTrailJson.MaxCounter) return "expectedRevision";
        if (m.TimeoutMs is < 1 or > ProtocolLimits.MaxTimeoutMs) return "timeoutMs";
        if (!CommandNames.All.Contains(m.Action)) return "action";
        if (m.Target is not null && !Target(m.Target)) return "target";
        return SemaTrailJson.TryGetPayload(m, out _) ? null : "payload";
    }

    private static string? Result(CommandResult m)
    {
        if (!Id(m.CommandId)) return "commandId";
        if (m.Sequence is < 1 or > SemaTrailJson.MaxCounter) return "sequence";
        if (m.ObservedRevision is < 0 or > SemaTrailJson.MaxCounter) return "observedRevision";
        // Un éxito con error, o un fallo sin código, impediría al agente saber qué ocurrió.
        if (m.Status == CommandStatus.Succeeded == m.Error.HasValue) return "error";
        if (m.State is { } state &&
            (m.Status != CommandStatus.Succeeded || state.Partial || state.SessionId != m.SessionId ||
             state.Revision != m.ObservedRevision || Validate(state) is not null ||
             m.Result is not { Event: "activated" or "gone" or "enabled" or "visible" or "scopeActive" or "routeActive",
                 TargetVisible: null, Actions: null })) return "state";
        if (m.Result is not { } r) return null;
        if (r.Steps is { } steps)
        {
            if (steps.Length is < 1 or > SequencePayload.Count || r.Actions is not null || r.TargetVisible is not null) return "steps";
            for (int i = 0; i < steps.Length; i++)
            {
                bool last = i == steps.Length - 1;
                // An early activation can complete the wait before all visual effects are needed.
                bool early = last && i > 0 && steps[i]?.Action == CommandNames.WaitForUser && r.Event == "activated";
                if (steps[i] is not { } step || !early && step.Action != SequencePayload.ActionAt(i) ||
                    step.Status != (last ? m.Status : CommandStatus.Succeeded)) return "steps";
            }
            if (m.Status == CommandStatus.Succeeded)
            {
                if (steps[^1].Action != CommandNames.WaitForUser ||
                    r.Event is not ("activated" or "gone" or "enabled" or "visible" or "scopeActive" or "routeActive")) return "steps";
            }
            else if (r.Event is not null || r.RouteId is not null) return "steps";
        }
        return (r.RouteId is null || Id(r.RouteId)) && (r.Event is null || Id(r.Event)) && (r.Actions is null || Ids(r.Actions)) ? null : "result";
    }

    private static string? Snapshot(UiSnapshot m)
    {
        if (!Id(m.AppVersion)) return "appVersion";
        if (m.Revision is < 0 or > SemaTrailJson.MaxCounter) return "revision";
        if (m.RouteId is not null && !Id(m.RouteId)) return "routeId";
        if (!Id(m.Locale)) return "locale";
        if (!Ids(m.ActiveScopes)) return "activeScopes";
        if (!Ids(m.Capabilities)) return "capabilities";
        if (m.Elements.Count > ProtocolLimits.MaxElements) return "elements";
        if (m.Activations is { } a && (a.Count > ProtocolLimits.MaxListItems || a.Any(x => x is null || x.Sequence is < 1 or > SemaTrailJson.MaxCounter || x.Target is null || !Target(x.Target)))) return "activations";
        var seen = new HashSet<(string, string, string?)>();
        foreach (var e in m.Elements)
        {
            // System.Text.Json no aplica la anotación de nulabilidad a los elementos de una lista.
            if (e is null) return "elements";
            if (!Id(e.Scope) || !Id(e.Id) || (e.Instance is not null && !Id(e.Instance))) return "elements";
            if (e.Label is not null && !Text(e.Label)) return "elements";
            if (e.RevealedBy is not null && (e.Visible || !Target(e.RevealedBy))) return "elements"; // solo tiene sentido si está oculto
            if (e.Operations.Count > 3 || !seen.Add((e.Scope, e.Id, e.Instance))) return "elements";
        }
        return null;
    }

    private static bool Id(string? value) => ProtocolLimits.IsValidId(value);
    private static bool Ids(IReadOnlyList<string> values) => values.Count <= ProtocolLimits.MaxListItems && values.All(Id);
    private static bool Text(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;
        if (value.Length <= ProtocolLimits.MaxTextLength) return true;
        int length = 0;
        foreach (var ch in value)
            if (!char.IsLowSurrogate(ch) && ++length > ProtocolLimits.MaxTextLength) return false;
        return true;
    }
    private static bool Target(Target t) => Id(t.Scope) && Id(t.Id) && (t.Instance is null || Id(t.Instance));
}
