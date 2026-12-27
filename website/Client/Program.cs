using System.Runtime.InteropServices.JavaScript;
using NetWasm.UI.Browser;
using SemaTrail.Web;

public static partial class Program
{
    [JSExport("start")]
    public static void Start(string page, string locale) =>
        BrowserApp.Start(new Site(page, locale), "#app");
}
