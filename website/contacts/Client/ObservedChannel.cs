using System.Runtime.CompilerServices;
using System.Runtime.InteropServices.JavaScript;
using InteractiveAssistance.Transport;
using SemaTrail.Contracts.Runtime;

namespace Live;

// Proyectar solo metadatos. El inspector nunca recibe preguntas, respuestas ni instantáneas.
internal sealed class ObservedChannel(IMessageChannel channel) : IMessageChannel
{
    [JSImport("activity", "live.events")]
    internal static extern void Activity(string name);

    [JSImport("report", "live.events")]
    private static extern void Report(bool outgoing, string type, string action, string target,
        string status, string error, string correlation);

    private static void Observe(bool outgoing, ProtocolMessage message)
    {
        var type = message switch
        {
            SessionStart => "sessionStart", SessionReady => "sessionReady", SessionEnd => "sessionEnd",
            UserMessage => "userMessage", UiSnapshot => "uiSnapshot", StateChanged => "stateChanged",
            AgentCommand => "agentCommand", CommandResult => "commandResult", CommandAcknowledged => "commandAcknowledged",
            UserIntervention => "userIntervention", Pause => "pause", Resume => "resume", Cancel => "cancel",
            ProtocolError => "protocolError", ResyncRequired => "resyncRequired", _ => "event"
        };
        var command = message as AgentCommand;
        var result = message as CommandResult;
        var error = message switch
        {
            ProtocolError failure => failure.Error,
            SessionEnd end => end.Error,
            _ => result?.Error
        };
        Report(outgoing, type, command?.Action ?? "", command?.Target?.Id ?? "",
            result?.Status.ToString() ?? "", error?.ToString() ?? "",
            command?.CommandId ?? result?.CommandId ?? "");
    }

    public async ValueTask SendAsync(ProtocolMessage message, CancellationToken cancellationToken = default)
    {
        await channel.SendAsync(message, cancellationToken);
        Observe(true, message);
    }

    public async IAsyncEnumerable<ProtocolMessage> ReadAllAsync([EnumeratorCancellation] CancellationToken cancellationToken = default)
    {
        await foreach (var message in channel.ReadAllAsync(cancellationToken))
        {
            Observe(false, message);
            yield return message;
        }
    }

    public ValueTask DisposeAsync()
    {
        Closed();
        return channel.DisposeAsync();
    }

    [JSImport("closed", "live.events")]
    private static extern void Closed();
}
