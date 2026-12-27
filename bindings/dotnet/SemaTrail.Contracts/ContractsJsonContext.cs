using System.Text.Json.Serialization;
using System.Text.Json.Serialization.Metadata;

namespace SemaTrail.Contracts;

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase,
    DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull, UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow,
    GenerationMode = JsonSourceGenerationMode.Metadata)]
[JsonSerializable(typeof(DescribeCapabilitiesBody))]
[JsonSerializable(typeof(NegotiateBody))]
[JsonSerializable(typeof(RequestSessionBody))]
[JsonSerializable(typeof(PauseBody))]
[JsonSerializable(typeof(ResumeBody))]
[JsonSerializable(typeof(StopBody))]
[JsonSerializable(typeof(CancelBody))]
[JsonSerializable(typeof(GetUiStateBody))]
[JsonSerializable(typeof(FindFeaturesBody))]
[JsonSerializable(typeof(GetProcedureBody))]
[JsonSerializable(typeof(ProposeCommandBody))]
[JsonSerializable(typeof(GetCommandResultBody))]
[JsonSerializable(typeof(CapabilitiesBody))]
[JsonSerializable(typeof(NegotiatedBody))]
[JsonSerializable(typeof(SessionPendingBody))]
[JsonSerializable(typeof(SessionReadyBody))]
[JsonSerializable(typeof(CancelAcceptedBody))]
[JsonSerializable(typeof(SessionPausedBody))]
[JsonSerializable(typeof(SessionResumedBody))]
[JsonSerializable(typeof(SessionEndBody))]
[JsonSerializable(typeof(ProtocolErrorBody))]
[JsonSerializable(typeof(UiSnapshotBody))]
[JsonSerializable(typeof(StateChangedBody))]
[JsonSerializable(typeof(UserInterventionBody))]
[JsonSerializable(typeof(ResyncRequiredBody))]
[JsonSerializable(typeof(FeaturesBody))]
[JsonSerializable(typeof(ProcedureBody))]
[JsonSerializable(typeof(CommandAcknowledgedBody))]
[JsonSerializable(typeof(CommandResultBody))]
public sealed partial class ContractsJsonContext : JsonSerializerContext;

public static partial class SemaTrailJson
{
    private static readonly Dictionary<string, JsonTypeInfo> Bodies = new(StringComparer.Ordinal)
    {
        ["describeCapabilities"] = ContractsJsonContext.Default.DescribeCapabilitiesBody,
        ["negotiate"] = ContractsJsonContext.Default.NegotiateBody,
        ["requestSession"] = ContractsJsonContext.Default.RequestSessionBody,
        ["pause"] = ContractsJsonContext.Default.PauseBody,
        ["resume"] = ContractsJsonContext.Default.ResumeBody,
        ["stop"] = ContractsJsonContext.Default.StopBody,
        ["cancel"] = ContractsJsonContext.Default.CancelBody,
        ["getUiState"] = ContractsJsonContext.Default.GetUiStateBody,
        ["findFeatures"] = ContractsJsonContext.Default.FindFeaturesBody,
        ["getProcedure"] = ContractsJsonContext.Default.GetProcedureBody,
        ["proposeCommand"] = ContractsJsonContext.Default.ProposeCommandBody,
        ["getCommandResult"] = ContractsJsonContext.Default.GetCommandResultBody,
        ["capabilities"] = ContractsJsonContext.Default.CapabilitiesBody,
        ["negotiated"] = ContractsJsonContext.Default.NegotiatedBody,
        ["sessionPending"] = ContractsJsonContext.Default.SessionPendingBody,
        ["sessionReady"] = ContractsJsonContext.Default.SessionReadyBody,
        ["cancelAccepted"] = ContractsJsonContext.Default.CancelAcceptedBody,
        ["sessionPaused"] = ContractsJsonContext.Default.SessionPausedBody,
        ["sessionResumed"] = ContractsJsonContext.Default.SessionResumedBody,
        ["sessionEnd"] = ContractsJsonContext.Default.SessionEndBody,
        ["protocolError"] = ContractsJsonContext.Default.ProtocolErrorBody,
        ["uiSnapshot"] = ContractsJsonContext.Default.UiSnapshotBody,
        ["stateChanged"] = ContractsJsonContext.Default.StateChangedBody,
        ["userIntervention"] = ContractsJsonContext.Default.UserInterventionBody,
        ["resyncRequired"] = ContractsJsonContext.Default.ResyncRequiredBody,
        ["features"] = ContractsJsonContext.Default.FeaturesBody,
        ["procedure"] = ContractsJsonContext.Default.ProcedureBody,
        ["commandAcknowledged"] = ContractsJsonContext.Default.CommandAcknowledgedBody,
        ["commandResult"] = ContractsJsonContext.Default.CommandResultBody,
    };
}
