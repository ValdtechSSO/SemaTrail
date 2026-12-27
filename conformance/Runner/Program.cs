using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using SemaTrail.Contracts;

// Black-box checks for the public Spanish single-step fixture. No shared producer state.
const string protocol = "sematrail.consumer.v1", locale = "es-ES", version = SemaTrailJson.Version;
var endpoint = new Uri(args[0]);
var test = args[1];
var profiles = test switch
{
    "core" => new[] { "core" },
    "observe" or "catalog" => ["core", test],
    "both" => ["catalog", "core", "observe"],
    "guided" or "lost-result" => ["observe", "guided", "catalog", "core"],
    _ => throw new ArgumentException("Expected core, observe, catalog, both, guided or lost-result")
};
bool guided = profiles.Contains("guided"), observe = profiles.Contains("observe"), catalog = profiles.Contains("catalog");
var mode = guided ? "guided" : "readOnly";
using var socket = new ClientWebSocket();
socket.Options.AddSubProtocol(protocol);
socket.Options.Proxy = null;
var token = Environment.GetEnvironmentVariable("SEMATRAIL_TOKEN");
Check(endpoint.UserInfo == "" && endpoint.Query == "" && endpoint.Fragment == "" &&
    (endpoint.Scheme == "wss" || endpoint.Scheme == "ws" && endpoint.IsLoopback && token is null));
if (token != null) socket.Options.SetRequestHeader("Authorization", "Bearer " + token);
using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(10));
var ct = timeout.Token;
using var http = new HttpMessageInvoker(new SocketsHttpHandler { AllowAutoRedirect = false, UseProxy = false });
await socket.ConnectAsync(endpoint, http, ct);
Check(socket.SubProtocol == protocol);
int limit = SemaTrailJson.MaxMessageBytes;
await Send(new DescribeCapabilitiesBody("d"));
var caps = await Read<CapabilitiesBody>();
Check(caps.RequestId == "d" && caps.SupportedProtocolVersions.Contains(version) &&
    profiles.All(caps.Profiles.Contains) && caps.Modes.Contains(mode) && caps.Locales.Contains(locale));
limit = caps.Limits.MaxMessageBytes;
await Send(new NegotiateBody("n", version, profiles, locale));
var selection = await Read<NegotiatedBody>();
Check(selection is { RequestId: "n", Version: version, Locale: locale } && selection.Profiles.SequenceEqual(profiles));
await Send(new RequestSessionBody("s", mode));
Check((await Read<SessionPendingBody>()).RequestId == "s");
var ready = await Read<SessionReadyBody>();
Check(ready is { RequestId: "s", AppId: "fictional-saas", BuildId: "demo-2", Locale: locale, EventSeq: 0 }
    && ready.Mode == mode && ready.Profiles.SequenceEqual(profiles));
timeout.CancelAfter(Math.Min(10000, ready.LeaseMs));
var session = ready.SessionId;
var map = ready.MapVersion;
await Send(new PauseBody("p", session));
var pause = await Read<SessionPausedBody>();
Check(pause.RequestId == "p" && pause.SessionId == session && pause.EventSeq == 1 && (observe || pause.ObservedRevision == 0));
await Refused(new GetUiStateBody("paused", session), "INVALID_MESSAGE");
await Send(new ResumeBody("r", session));
var resume = await Read<SessionResumedBody>();
Check(resume.RequestId == "r" && resume.SessionId == session && resume.EventSeq == 2 &&
    resume.ObservedRevision >= pause.ObservedRevision && (observe || resume.ObservedRevision == 0));
UiSnapshotBody? state = null;
if (observe)
{
    await Refused(new GetUiStateBody("cursor", session, "unknown"), "STALE_STATE");
    state = await Snapshot("ui", 2);
    Check(state.Revision >= resume.ObservedRevision && state.Elements.Length > 0);
    if (!guided) Check(state.Elements.All(e => e.AvailableOperations.Length == 0));
}
else await Refused(new GetUiStateBody("ui", session), "NOT_AUTHORIZED");

var query = new FindFeaturesBody("f", session, "Añadir cliente");
var sequence = 2L;
if (!catalog) await Refused(query, "NOT_AUTHORIZED");
else
{
    await Send(query);
    var list = await Read<FeaturesBody>();
    Check(list.RequestId == "f" && list.SessionId == session && list.MapVersion == map && !list.Partial);
    var feature = list.Features.Single();
    Check(feature.ProcedureId != null && feature.Evidence != "unresolved" && feature.Aliases!.Contains(query.Query));
    var lookup = new GetProcedureBody("proc", session, feature.FeatureId, feature.ProcedureId!, map);
    await Refused(lookup with { RequestId = "old", MapVersion = map + "-old" }, "NOT_FOUND");
    await Refused(lookup with { RequestId = "bad", FeatureId = "other" }, "NOT_FOUND");
    await Send(lookup);
    var procedure = await Read<ProcedureBody>();
    Check(procedure.RequestId == "proc" && procedure.SessionId == session && procedure.MapVersion == map &&
        procedure.ProcedureId == feature.ProcedureId && procedure.FeatureId == feature.FeatureId && !procedure.Partial);
    if (guided)
    {
        var step = procedure.Steps.Single();
        var control = state!.Elements.Single(e => e.Target == step.Target);
        var scope = step.Completion.ScopeActive!;
        Check(scope != null && !state.ActiveScopes.Contains(scope) && state.ActiveScopes.Contains(step.Target.Scope) &&
            step.Evidence != "unresolved" && control.Visible && control.Enabled &&
            control.AvailableOperations.Contains("highlight") && control.AvailableOperations.Contains("waitForUser"));
        int ms = Math.Min(2000, caps.Limits.MaxTimeoutMs);
        var highlight = new ProposeCommandBody("h", session, map, procedure.ProcedureId, step.StepId,
            state.Revision, step.Target, ms, "highlight", new(DurationMs: 0));
        await Send(highlight);
        var ack = await Read<CommandAcknowledgedBody>();
        Check(ack.RequestId == "h" && ack.SessionId == session && ack.Sequence == 1);
        var resultId = "h";
        if (test == "lost-result")
        {
            resultId = "recover";
            await Send(new GetCommandResultBody(resultId, session, ack.CommandId));
        }
        var result = await Read<CommandResultBody>();
        Check(result.RequestId == resultId && result.SessionId == session && result.CommandId == ack.CommandId &&
            result.Sequence == 1 && result.ObservedRevision == state.Revision &&
            result.Status == "succeeded" && result.Result?.TargetVisible == true);
        if (test == "guided")
        {
            await Send(highlight with { RequestId = "w", Action = "waitForUser", Payload = new(ScopeActive: scope) });
            var wait = await Read<CommandAcknowledgedBody>();
            Check(wait.RequestId == "w" && wait.SessionId == session && wait.Sequence == 2 && wait.CommandId != ack.CommandId);
            var change = await Read<StateChangedBody>();
            Check(change.SessionId == session && change.EventSeq == ++sequence && change.ObservedRevision > state.Revision);
            var proof = await Read<CommandResultBody>();
            Check(proof.RequestId == "w" && proof.SessionId == session && proof.CommandId == wait.CommandId &&
                proof.Sequence == 2 && proof.Status == "succeeded" && proof.Result?.Event == "scopeActive" &&
                proof.ObservedRevision >= change.ObservedRevision);
            var after = await Snapshot("after", sequence);
            Check(after.Revision >= proof.ObservedRevision && after.ActiveScopes.Contains(scope));
        }
    }
}
if (!guided)
    await Refused(new ProposeCommandBody("deny", session, map, "proc", "one", 1,
        new("list", "add"), 100, "highlight", new(DurationMs: 0)), "NOT_AUTHORIZED");
await Send(new StopBody("end", session));
var end = await Read<SessionEndBody>();
Check(end.RequestId == "end" && end.SessionId == session && end.Reason == "stopped" &&
    end.EventSeq == sequence + 1 && (observe || end.ObservedRevision == 0));
await socket.CloseAsync(WebSocketCloseStatus.NormalClosure, null, ct);
Console.WriteLine(JsonSerializer.Serialize(new { test, version = selection.Version, profiles = ready.Profiles, mode, stopped = true }));

async Task Send(ConsumerRequest body)
{
    var bytes = Encoding.UTF8.GetBytes(SemaTrailJson.Write(body, Sender.Consumer));
    Check(bytes.Length <= limit);
    await socket.SendAsync(bytes.AsMemory(), WebSocketMessageType.Text, true, ct);
}

async Task<T> Read<T>() where T : MessageBody
{
    var bytes = new byte[limit + 1];
    var length = 0;
    while (true)
    {
        var frame = await socket.ReceiveAsync(bytes.AsMemory(length), ct);
        length += frame.Count;
        Check(frame.MessageType == WebSocketMessageType.Text && length <= limit);
        if (frame.EndOfMessage) break;
    }
    var message = SemaTrailJson.Read(new UTF8Encoding(false, true).GetString(bytes, 0, length), Sender.Host);
    return message.Body as T ?? throw new InvalidDataException($"Expected {typeof(T).Name}, received {message.Type}");
}

async Task Refused(ConsumerRequest body, string error)
{
    await Send(body);
    var refusal = await Read<ProtocolErrorBody>();
    Check(refusal.RequestId == body.RequestId && refusal.SessionId == session && refusal.Error == error && refusal.OutcomeKnown);
}

async Task<UiSnapshotBody> Snapshot(string id, long watermark)
{
    await Send(new GetUiStateBody(id, session));
    var page = await Read<UiSnapshotBody>();
    Check(page.RequestId == id && page.SessionId == session && page.EventSeq == watermark && !page.Partial &&
        page.Elements.Length <= caps.Limits.MaxPageSize);
    return page;
}

static void Check(bool ok, [System.Runtime.CompilerServices.CallerLineNumber] int line = 0)
{
    if (!ok) throw new InvalidDataException($"Conformance failure at line {line}");
}
