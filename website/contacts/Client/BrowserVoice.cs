using System.Runtime.InteropServices.JavaScript;
using InteractiveAssistance.Browser;
using SemaTrail.Contracts.Runtime;

namespace Live;

/// <summary>Connects the narration controls of the official widget to the voices installed on the device.</summary>
internal sealed partial class BrowserVoice : INarrationDevice
{
    internal static BrowserVoice? TryCreate() => Available() ? new() : null;

    public void Unlock() => UnlockVoice();
    public void Configure(int volume, int speed) => ConfigureVoice(volume, speed);
    public Task<bool> PresentedAsync(int entry, string text) => Presented(entry, text);
    public Task<bool> LoadAsync(AgentCommand order, string text, bool repeat) => Load();
    public Task<bool> PlayAsync(bool manual) => Play();
    // Local speech needs no server grant, so a cursor movement never interrupts the sentence.
    public Task<bool> ConfirmMovementAsync(AgentCommand order) => Task.FromResult(true);
    public void ResumeMovement() { }
    public void Stop() => StopVoice();
    public void Observe(string locale, string state) => ObserveVoice(state);

    private const string Module = "live.voice";
    [JSImport("available", Module)] private static partial bool Available();
    [JSImport("unlock", Module)] private static partial void UnlockVoice();
    [JSImport("configure", Module)] private static partial void ConfigureVoice(int volume, int speed);
    [JSImport("presented", Module)] private static partial Task<bool> Presented(int entry, string text);
    [JSImport("load", Module)] private static partial Task<bool> Load();
    [JSImport("play", Module)] private static partial Task<bool> Play();
    [JSImport("stop", Module)] private static partial void StopVoice();
    [JSImport("observe", Module)] private static partial void ObserveVoice(string state);
}
