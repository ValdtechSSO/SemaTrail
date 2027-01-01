using NetWasm.UI;
using NetWasm.UI.Reactive;
using static NetWasm.UI.Html;

namespace SemaTrail.Web;

public sealed class Site(string page, string locale) : Component
{
    const string Repo = "https://github.com/ValdtechSSO/SemaTrail";
    internal const string SdkRepo = "https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK";
    internal const string SdkTag = "v0.1.0-preview.4";
    internal const string SdkRelease = SdkRepo + "/releases/tag/" + SdkTag;
    readonly Signal<int> selected = new(0);
    readonly Signal<bool> menu = new(false);
    bool Spanish => locale == "es";
    string T(string en, string es) => Spanish ? es : en;
    string Url(string path) => (Spanish ? "/es/" : "/") + path;
    string LiveUrl => Spanish ? "/live/?lang=es" : "/live/?lang=en";
    static Element Icon(string file) => Img(Src("/" + file + ".svg"), Alt(""), Class("icon"));
    static Element Brand(string href) => A(Href(href), Class("brand"), Icon("trail"), "SemaTrail");

    protected override Node Build() =>
        Div(A(Href("#main"),Class("skip"),T("Skip to content","Saltar al contenido")),
            Header(Div(Class("wrap bar"),
                Brand(Url("")),
                Nav(Id("navigation"), Class(() => menu.Value ? "opened" : "closed"),
                    Attr("aria-label",T("Main","Principal")),
                    NavItem("docs",T("Docs","Guías")),
                    NavItem("implementations",T("Implementations","Implementaciones")),
                    NavItem("spec",T("Specification","Especificación")),
                    NavItem("examples",T("Examples","Ejemplos")),
                    NavItem("community",T("Community","Comunidad")),
                    A(Class("live-demo"), Href(LiveUrl),
                        T("Live demo","Demo en vivo"))),
                Div(Class("utility"),
                    A(Class("language"), Href((Spanish ? "/" : "/es/") + page),
                        Attr("hreflang",T("es","en")), Attr("aria-label",T("Leer en español","Read in English")),
                        Icon("globe"),T("ES","EN")),
                    A(Href(Repo),Class("github"),Attr("aria-label","GitHub"), Icon("github"), Span("GitHub"), Span(Class("ext"),"↗")),
                    Button(Type("button"),Class("toggle"),Attr("aria-controls","navigation"),
                        Attr("aria-label", T("Navigation","Navegación")),
                        Attr("aria-expanded",() => menu.Value ? "true" : "false"),
                        OnClick(() => {menu.Value = !menu.Value;}),Text(() => menu.Value ? "×" : "☰"))))),
            page == "" ? Home() : page == "examples" ? Examples() : page is "flow" or "implementations" ? Div() : PageHeading());

    Element NavItem(string route, string label) =>
        A(Href(Url(route)), Attr("aria-current",page == route ? "page" : "false"), label);

    Element Home() => Main(Id("main"),
        Section(Class("hero"),
            Div(Class("wrap landscape"),
                Div(Class("intro"),
                    A(Class("eyebrow"),Href(Repo + "/tree/main"),Span(Class("dot")),
                        T("Open protocol","Protocolo abierto"),Span(Class("slash"),"/"), T("Draft 0.7.0","Borrador 0.7.0")),
                    H1(T("AI guidance.","Guía con IA."),Br(),Span(T("Human control.","Control humano."))),
                    P(T("SemaTrail is an open protocol for AI assistants to guide people through apps. The assistant points out the next step. The person takes it.",
                        "SemaTrail es un protocolo abierto para guiar a las personas dentro de una aplicación. El asistente señala el siguiente paso y la persona decide cuándo darlo.")),
                    Div(Class("actions journeys"),
                        A(Class("primary"),Href(LiveUrl),Icon("play"),T("Try it live","Probar en vivo")),
                        A(Class("secondary"),Href(Url("implementations")),T("Integrate in my app","Integrar en mi app"),Span("→")),
                        A(Href(Url("implementations#studio")),T("Edit with Studio","Editar con Studio")),
                        A(Href(Url("community")),T("Contribute","Contribuir"))),
                    Div(Class("sdk-links"),
                        A(Href(SdkRepo), Icon("github"), T("SDK on GitHub","SDK en GitHub")),
                        A(Href(SdkRelease), Attr("aria-label", T("SDK release ","Versión del SDK ") + SdkTag), SdkTag + " ↗"))),
                Div(Class("map"),Attr("aria-hidden","true"),
                    Img(Class("terrain"),Src("/terrain.svg"),Alt(""),Attr("width","660"),Attr("height","530")),
                    Span(Class("pin one"),T("Observe","Observar")),
                    Span(Class("pin two"),T("Guide","Guiar")),
                    Span(Class("pin three"),T("Verify","Verificar"))))),
        Walkthrough(),
        Section(Class("wrap profiles"),
            Div(Class("kicker"), T("Protocol profiles","Perfiles del protocolo")),
            H2(T("Start with the access you need.","Elige los permisos necesarios.")),
            Div(Class("profile-grid"),
                Profile("01","Core",T("Negotiate access and end the session at any time.","Negocia el acceso y termina la sesión en cualquier momento."),"3-core"),
                Profile("02","Observe",T("Read the state the application chooses to share.","Consulta el estado que la aplicación decide compartir."),"4-observe"),
                Profile("03","Catalog",T("Find the available tasks and their approved steps.","Descubre las tareas y sus pasos autorizados."),"5-catalog"),
                Profile("04","Guided",T("Highlight a control and wait for the person to act.","Señala un control y espera a que la persona actúe."),"6-guided"))));

    Element Profile(string number,string name,string detail,string id) =>
        A(Href(Url("spec")+"#"+id),Small(number),H3(name,Span("↗")),P(detail));

    Element Examples() => Main(Id("main"), Walkthrough(),
        Section(Class("wrap examples"),
            H2(T("Explore the transcripts","Explora las conversaciones")),
            P(T("Each line records the sender and one message. Only the message travels over the socket.",
                "Cada línea guarda el emisor y un mensaje. Solo se transmite el mensaje por el canal.")),
            Div(Class("rows"),
                A(Href(Url("flow")),Span(T("Try a guided sequence","Probar una secuencia guiada")),Code("executeSequence →")),
                A(Href(Repo + "/blob/main/conformance/surface.jsonl"),Span(T("Application and controller","Aplicación y controlador")),Code("surface.jsonl ↗")),
                Sample("guided",T("Open the editor","Abrir el editor")),
                Sample("catalog",T("Read the catalog","Consultar el catálogo")),
                Sample("controls",T("Pause, resume and stop","Pausar, reanudar y detener")),
                Sample("denied",T("Decline access","Denegar acceso")),
                Sample("stale",T("Refresh stale state","Actualizar un estado obsoleto")),
                Sample("timeout",T("Handle a timeout","Gestionar el tiempo de espera")))));

    Element Sample(string name,string label) =>
        A(Href(Repo + "/blob/main/examples/"+name+".jsonl"),Span(label),Code(name+".jsonl ↗"));

    Element Walkthrough() => Section(Class("session"),
        Div(Class("wrap session-grid"),
            Div(Class("steps"),
                Div(Class("kicker"),T("A guided session","Sesión guiada")),
                page == "" ? H2(T("How it works","Cómo funciona")) : H1(T("How it works","Cómo funciona")),
                P(T("Four messages from a conversation between an external assistant and the host.","Cuatro mensajes de una conversación entre un asistente externo y el host.")),
                El("blockquote", T("“How do I add a customer?”","«¿Cómo añado un cliente?»")),
                Step(0,T("Ask for permission","Pedir permiso"),T("The host asks the person to approve guidance for this tab.","La aplicación pide permiso para guiar en esta pestaña.")),
                Step(1,T("Find the task","Buscar la tarea"),T("The assistant searches the authorized catalog for the task.","El asistente busca la tarea en el catálogo autorizado.")),
                Step(2,T("Highlight the control","Señalar el control"),T("The assistant asks the host to highlight Add customer. The person clicks it.","El asistente pide al host que resalte Añadir cliente. La persona pulsa el botón.")),
                Step(3,T("Verify the result","Comprobar el resultado"),T("The app confirms the editor opened. Saving still requires a person.","La aplicación confirma que el editor se abrió. Guardar sigue en manos de la persona.")),
                A(Class("demo-link"), Href(Url("flow")), Icon("play"),
                    T("Explore the protocol step by step","Explorar el protocolo paso a paso"))),
            Div(Class("terminal"),
                Div(Class("term-head"), Span(Class("file"),Span(Class("braces"),"{ }"),"guided.jsonl"),
                    Button(Type("button"),Class("copy"),Attr("data-copy","packet"),Icon("copy"),Span(T("Copy","Copiar")))),
                Div(Class("term-flow"),Span(Text(() => selected.Value == 3 ? "Host" : T("Consumer","Consumidor"))),
                    Span(Class("flow-line"),"→"),Text(() => selected.Value == 3 ? T("Consumer","Consumidor") : "Host")),
                Pre(Id("packet"), Attr("tabindex","0"), Attr("aria-label",T("Message","Mensaje")),
                    Code(When(() => selected.Value == 0, () => Packet(0)),
                        When(() => selected.Value == 1, () => Packet(1)),
                        When(() => selected.Value == 2, () => Packet(2)),
                        When(() => selected.Value == 3, () => Packet(3)))),
                Div(Class("term-foot"),Span("WebSocket"), Span("sematrail.consumer.v1")))));

    Element Step(int i,string title,string description) =>
        Button(Type("button"),Class(() => selected.Value==i ? "step active" : "step"),
            Attr("aria-pressed",() => selected.Value==i ? "true":"false"),Attr("aria-controls","packet"),
            OnClick(() => {selected.Value=i;}),
            Span(Class("num"),"0"+(i+1)), Span(Strong(title),Span(Class("detail"),description)), Span(Class("step-arrow"),"→"));

    static Element Packet(int index)
    {
        var spans = new List<Content>();
        var json = Messages.Get(index);
        int start = 0;
        while(start < json.Length)
        {
            var quote = json.IndexOf('"',start);
            if (quote < 0) break;
            var end = json.IndexOf('"',quote+1);
            if (end < 0) break;
            if(quote>start) spans.Add(Text(json.Substring(start,quote-start)));
            spans.Add(Span(Class(end+1 < json.Length && json[end+1]==':' ? "key":"value"),json.Substring(quote,end-quote+1)));
            start=end+1;
        }
        if(start<json.Length) spans.Add(Text(json.Substring(start)));
        return Span(Spread(spans.ToArray()));
    }

    Element PageHeading() => Div(Class("wrap docbar"),
        Nav(Attr("aria-label",T("Documentation","Documentación")),
            NavItem("docs",T("Quickstart","Inicio rápido")),
            NavItem("spec",T("Protocol","Protocolo")),
            NavItem("runtime",T("Application","Aplicación")),
            NavItem("websocket","WebSocket"),
            NavItem("packages",T("Local SDK","SDK local")),
            NavItem("schemas",T("Schemas","Esquemas")),
            NavItem("security",T("Security","Seguridad")),
            NavItem("conformance",T("Conformance","Conformidad")),
            NavItem("community",T("Community","Comunidad"))));
}
