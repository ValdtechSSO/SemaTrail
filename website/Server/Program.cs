using Markdig;
using Markdig.Extensions.AutoIdentifiers;
using Microsoft.AspNetCore.StaticFiles;
using NetWasm.UI.Server;
using SemaTrail.Web;
using System.Net;
using System.Text.RegularExpressions;

var builder = WebApplication.CreateBuilder(args);

builder.WebHost.ConfigureKestrel(k => k.AddServerHeader = false);
builder.Services.AddResponseCompression(o =>
{
    o.EnableForHttps = true;
    o.MimeTypes = ["text/html","text/css","text/javascript","application/javascript","application/wasm","image/svg+xml","application/json"];
});
var app = builder.Build();
app.UseResponseCompression();
app.Use(async (http,next) =>
{
    var h=http.Response.Headers;
    h.XContentTypeOptions="nosniff";
    h["Referrer-Policy"]="strict-origin-when-cross-origin";
    h["Permissions-Policy"]="microphone=(), camera=(), geolocation=()";
    h.ContentSecurityPolicy="default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval'; form-action 'none'";
    if (!http.Request.Path.StartsWithSegments("/.well-known/acme-challenge") && http.Request.Host.Host.Equals("www.sematrail.com", StringComparison.OrdinalIgnoreCase))
    {
        http.Response.Redirect("https://sematrail.com"+http.Request.Path+http.Request.QueryString,permanent:true);
        return;
    }
    await next();
});
#if SEMATRAIL_LIVE
LiveDemo.Map(app);
#else
// Standalone documentation builds link to the hosted demo.
app.MapGet("/live/", (HttpRequest request) =>
    request.Host.Host.Equals("sematrail.com", StringComparison.OrdinalIgnoreCase)
        ? Results.StatusCode(503)
        : Results.Redirect("https://sematrail.com/live/?lang=" + (request.Query["lang"] == "es" ? "es" : "en") + (request.Query["widget"] == "1" ? "&widget=1" : "")));
#endif
var mime = new FileExtensionContentTypeProvider();
mime.Mappings[".sha256"]="text/plain";
mime.Mappings[".mjs"]="text/javascript";
mime.Mappings[".type-symbols"]="application/octet-stream";
mime.Mappings[".wasm"]="application/wasm";
app.UseStaticFiles(new StaticFileOptions { ContentTypeProvider=mime,
    OnPrepareResponse = ctx => {
        ctx.Context.Response.Headers.CacheControl="public, max-age=0, must-revalidate";
        if (ctx.Context.Request.Path == "/downloads/contacts.json")
            ctx.Context.Response.Headers.ContentDisposition = "attachment; filename=contacts.json";
    } });
app.MapGet("/.well-known/acme-challenge/{token}", (string token) =>
{
    if (!Regex.IsMatch(token, "^[a-zA-Z0-9_-]{1,200}\\z")) return Results.NotFound();
    var file = Path.Combine("/acme/.well-known/acme-challenge", token);
    return File.Exists(file) ? Results.File(file, "text/plain") : Results.NotFound();
});
app.MapGet("/healthz", () => Results.Text("ok"));
app.MapGet("/implementations/GuideHost.cs", () => Results.File(
    Path.GetFullPath("Guides/GuideHost.cs"), "text/plain", "GuideHost.cs"));
var articles = new Dictionary<string, (string En,string Es,string? Doc)>
{
    [""]=("AI guidance. Human control.","Guía con IA. Control humano.",null),
    ["implementations"]=("Implementations","Implementaciones","Implementations"),
    ["flow"]=("SemaTrail in motion","SemaTrail en acción",null),
    ["examples"]=("Message examples","Ejemplos de mensajes",null),
    ["docs"]=("Quickstart","Inicio rápido","Start"),
    ["spec"]=("Protocol specification","Especificación del protocolo","SPECIFICATION"),
    ["runtime"]=("Application channel","Canal de aplicación","runtime/README"),
    ["packages"]=("Local packages","Paquetes locales","LOCAL_PACKAGES"),
    ["websocket"]=("WebSocket binding","Transporte WebSocket","transport-bindings/websocket-reference"),
    ["schemas"]=("JSON Schemas","Esquemas JSON","Schemas"),
    ["security"]=("Security","Seguridad","Security"),
    ["conformance"]=("Conformance","Conformidad","Conformance"),
    ["community"]=("Community","Comunidad","Community"),
    ["integration"]=("Integration and migration","Integración y migración","INTEGRATION"),
    ["deployment"]=("Deployment","Despliegue","DEPLOYMENT"),
    ["threats"]=("Threat model","Modelo de amenazas","THREAT_MODEL"),
    ["governance"]=("Governance","Gobernanza","GOVERNANCE"),
    ["contributing"]=("Contributing","Contribuciones","CONTRIBUTING")
};
var md = new MarkdownPipelineBuilder().UsePipeTables().UseAutoIdentifiers(AutoIdentifierOptions.GitHub).DisableHtml().Build();
var urls=new List<string>();
const string origin = "https://sematrail.com";
const string repo = "https://github.com/ValdtechSSO/SemaTrail";
string RenderArticle(string doc,string lang)
{
    bool localized=doc is "Implementations" or "Start" or "Schemas" or "Community" or "Security" or "Conformance";
    string prefix=lang=="es"?"/es/":"/";
    var source=localized ? $"Guides/{doc}.{lang}.md" : $"Reference/{doc}.md";
    if (doc=="LOCAL_PACKAGES")
    {
        localized=true;
        source=lang=="es" ? "Reference/LOCAL_PACKAGES.md" : "Reference/LOCAL_PACKAGES.en.md";
    }
    var body=Markdown.ToHtml(File.ReadAllText(source),md);
    body=Regex.Replace(body,"href=\"([^\"]+)\"",m =>
    {
        var relative=m.Groups[1].Value;
        if(relative.StartsWith('#')||relative.StartsWith('/')||relative.StartsWith("https://"))return m.Value;
        var parts=relative.Split('#',2);
        var path=new Uri(new Uri("https://example.invalid/"+doc+".md"),parts[0]).AbsolutePath.TrimStart('/');
        var route=articles.FirstOrDefault(e=>e.Value.Doc+".md"==path).Key;
        string target=path switch
        {
            "LOCAL_PACKAGES.md" => "/es/packages",
            "LOCAL_PACKAGES.en.md" => "/packages",
            "SECURITY.md" => prefix+"security",
            "CONFORMANCE.md" => prefix+"conformance",
            "examples" => prefix+"examples",
            "schemas/0.7.0" => prefix+"schemas",
            "proposals" => repo+"/tree/main/proposals",
            _ when route!=null => prefix+route,
            _ when path.StartsWith("schemas/") && path.EndsWith(".json") => "/"+path,
            _ => repo+"/blob/main/"+path
        };
        return "href=\""+target+(parts.Length>1?"#"+parts[1]:"")+"\"";
    });
    if (doc=="Implementations") return Implementations.Render(lang=="es",body);
    var toc=Regex.Matches(body,"<h2 id=\"([^\"]+)\">(.+?)</h2>").Select(m=>$"<a href=\"#{m.Groups[1].Value}\">{m.Groups[2].Value}</a>").ToArray();
    var onPage=lang=="es"?"En esta página":"On this page";
    var aside=toc.Length>0?$"""<aside><strong>{onPage}</strong>{string.Concat(toc)}</aside>""":"";
    var label=!localized&&lang=="es"?"Documento de referencia en inglés":lang=="es"?"Documentación":"Documentation";
    var language=localized?lang:"en";
    return $"""<main class="wrap document" id="main"><article lang="{language}"><div lang="{lang}" class="kicker">{label} / 0.7.0</div>{body}</article>{aside}</main>""";
}
foreach(var lang in new[]{"en","es"})
foreach(var (key,meta) in articles)
{
    var es = lang=="es";
    var path=(es?"/es/":"/")+key;
    var description=es?"Protocolo abierto para guiar a las personas dentro de una aplicación con su permiso.":"An open protocol for AI assistants to guide people through applications with their permission.";
    var title = (es ? meta.Es : meta.En)+" · SemaTrail";
    var isFlow=key=="flow";
    if (isFlow) description=es
        ? "Prueba una guía interactiva para crear un contacto y explora los mensajes del borrador SemaTrail 0.7.0."
        : "Try an interactive guide to adding a contact and inspect the messages in the SemaTrail 0.7.0 draft.";
    var extra=isFlow ? """<link rel="stylesheet" href="/flow/flow.css"><script type="module" src="/flow/flow.mjs"></script>""" : "";
    if (key=="implementations")
    {
        description=es ? "Integra SemaTrail en una aplicación real. Configura los SDK, conecta una pantalla al host y verifica el recorrido con un ejemplo de Contactos."
            : "Integrate SemaTrail into a real application. Set up the SDKs, connect your UI to a host and verify a Contacts workflow.";
        extra="""<link rel="stylesheet" href="/implementations/guide.css"><script type="module" src="/implementations/guide.mjs"></script>""";
    }
    var article=isFlow?Flow.Render(es):meta.Doc==null?"":RenderArticle(meta.Doc,lang);
    var shell=$"""
        <!doctype html>
        <html lang="{lang}"><head>
        <meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
        <title>{title}</title><meta name="description" content="{description}">
        <link rel="canonical" href="{origin}{path}">
        <link rel="alternate" hreflang="en" href="{origin}/{key}">
        <link rel="alternate" hreflang="es" href="{origin}/es/{key}">
        <meta property="og:title" content="{title}"><meta property="og:url" content="{origin}{path}">
        <meta property="og:description" content="{description}"><meta property="og:type" content="website">
        <meta name="theme-color" content="#fcfbf7"><link rel="icon" href="/trail.svg">
        <link rel="preload" href="/fonts/dm-sans.woff2" as="font" type="font/woff2" crossorigin>
        <link rel="stylesheet" href="/site.css"><link rel="modulepreload" href="/app.mjs">
        {extra}</head><body data-page="{key}"><div id="app"></div>{article}
        <footer><div class="wrap foot"><span>© Valdtech · SemaTrail 0.7.0 · {(es ? "Borrador" : "Draft")}</span>
        <div class="sdk-links"><a href="{Site.SdkRepo}">Interactive Assistance SDK</a>
        <a href="{Site.SdkRelease}" aria-label="{(es ? "Versión del SDK " : "SDK release ")}{Site.SdkTag}">{Site.SdkTag} ↗</a></div>
        <a href="{repo}/blob/main/LICENSING.md">Apache 2.0 / CC BY 4.0</a>
        <div class="toolchain">
        <a href="https://github.com/ValdtechSSO/DnetNetWasmUI">{(es ? "Controles DnetNetWasmUI" : "DnetNetWasmUI controls")} ↗</a>
        <a href="https://github.com/matengo/NetWasm.UI">{(es ? "Framework NetWasm.UI" : "NetWasm.UI framework")} ↗</a>
        <a href="https://github.com/zion-sati/NetWasm">{(es ? "Compilador NetWasm" : "NetWasm compiler")} ↗</a>
        </div></div></footer>
        <script type="module" src="/app.mjs"></script>
        </body></html>
        """;
    urls.Add(origin+path);
    app.MapMethods(path, ["GET","HEAD"],async (HttpContext http)=>
    {
        var result=await ServerRenderer.RenderAsync(()=>new Site(key,lang),
            new ServerRenderOptions{Path=path,QueueTimeout=TimeSpan.FromSeconds(3)}, http.RequestAborted);
        if (!result.Rendered||result.TimedOut) return Results.StatusCode(503);
        var html=ServerRenderer.InjectIntoPage(shell,result);
        var inline=Regex.Match(html,@"<script>([\s\S]*?)</script>");
        if(inline.Success)
        {
            var hash=Convert.ToBase64String(System.Security.Cryptography.SHA256.HashData(System.Text.Encoding.UTF8.GetBytes(inline.Groups[1].Value)));
            http.Response.Headers.ContentSecurityPolicy=http.Response.Headers.ContentSecurityPolicy.ToString()
                .Replace("'wasm-unsafe-eval'","'wasm-unsafe-eval' 'sha256-"+hash+"'");
        }
        return Results.Content(html,"text/html; charset=utf-8");
    });
}
app.MapGet("/robots.txt",()=>Results.Text("User-agent: *\nAllow: /\nSitemap: "+origin+"/sitemap.xml\n"));
app.MapGet("/sitemap.xml",()=>Results.Content("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">"+
    string.Concat(urls.Select(u=>"<url><loc>"+u+"</loc></url>"))+"</urlset>","application/xml"));
app.MapFallback(() => Results.Content("""<!doctype html><html lang="en"><title>404 · SemaTrail</title><body><main><h1>Page not found</h1><a href="/">SemaTrail</a></main></body></html>""","text/html",statusCode:404));
app.Run();
