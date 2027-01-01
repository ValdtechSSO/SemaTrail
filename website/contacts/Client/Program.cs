using System.Runtime.InteropServices.JavaScript;
using Dnet.NetWasm;
using Dnet.NetWasm.Assistance;
using InteractiveAssistance.Browser.NetWasm;
using NetWasm.UI;
using NetWasm.UI.Browser;

namespace Live;

public sealed record Session(bool English, bool Reader, string AppId, bool Widget);

internal sealed partial class LocalTools : IDictationPanel
{
    public Slot Content { get; } = new(() => new AudioTools().Render());

    [JSImport("cancelCapture", "live.events")]
    private static partial bool CancelCapture();
    public bool Cancel() => CancelCapture();
}

public static partial class Program
{
    public static void Main() { }

    // One instance per NetWasm page. Reuse the SDK service and its in-flight opening.
    internal static DnetAssistanceService? Guide { get; set; }

    [JSExport("gridSize")]
    public static void GridSize(int size) => App.WidthClass.Value = size;

    [JSExport("reconnect")]
    public static void Reconnect()
    {
        if (Guide is { IsActive: false } guide) _ = OpenAsync(guide);
    }

    private static async Task OpenAsync(DnetAssistanceService guide)
    {
        try { await guide.ConnectAsync(); }
        catch (Exception) { ObservedChannel.Activity("channel.failed"); }
    }

    [JSExport("start")]
    public static void Start(string endpoint, string locale, bool reader, bool projects, bool widget)
    {
        var appId = projects ? "projects" : "contacts";
        var services = new Services().AddDnet(locale).Add(new Session(locale == "en-US", reader, appId, widget));
        services.AddDnetAssistance(options =>
        {
            options.Dictation = new LocalTools();
            options.Texts = new Dictionary<string, string>
            {
                ["welcome"] = locale == "en-US"
                    ? "What would you like to do? Try “How do I create a contact?”"
                    : "¿Qué quieres hacer? Prueba con «¿Cómo creo un contacto?»",
                ["note"] = locale == "en-US" ? "Use sample data. Audio stays on this device." : "Usa datos ficticios. El audio se queda en este equipo."
            };
            options.AppId = appId;
            options.AppVersion = "1";
            options.Locale = locale;
            options.Connect = async ct =>
            {
                ObservedChannel.Activity("channel.connecting");
                try
                {
                    return new ObservedChannel(await BrowserWebSocketChannel.ConnectAsync(new Uri(endpoint), ct));
                }
                catch
                {
                    ObservedChannel.Activity(ct.IsCancellationRequested ? "channel.closed" : "channel.failed");
                    throw;
                }
            };
        });
        BrowserApp.Start(new App(), services, "#app");
    }
}
