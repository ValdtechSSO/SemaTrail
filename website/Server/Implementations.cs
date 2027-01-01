using System.Text.RegularExpressions;

namespace SemaTrail.Web;

internal static class Implementations
{
    internal static string Render(bool es, string body)
    {
        string T(string en, string spanish) => es ? spanish : en;
        var prefix = es ? "/es/" : "/";
        var chapters = Regex.Matches(body, """<h2 id="([^"]+)">([^<]+)</h2>""");
        var index = string.Concat(chapters.Select((m, i) =>
            $"""<a href="#{m.Groups[1].Value}"><span>{i+1:00}</span>{m.Groups[2].Value}</a>"""));
        var pipeline = $"""
            <figure class="build-path">
              <div><small>01</small>{T("Source","Código")}<code>.nwui + .resx</code></div>
              <div><small>02</small>{T("Analysis","Análisis")}<code>surface.json</code></div>
              <div><small>03</small>{T("Review","Revisión")}<code>guia.json</code></div>
              <div><small>04</small>{T("Release","Publicación")}<code>map + controls</code></div>
              <figcaption>{T("Compile the reviewed guide against the map from the same commit.","Compila la guía revisada con el mapa del mismo commit.")}</figcaption>
            </figure>
            """;
        var exchange = $"""
            <figure class="exchange">
              <figcaption>{T("A single step","Un paso de la guía")} · 0.7.0</figcaption>
              <ol>
                <li><b>UI</b><span>⟶ {T("Question + visible controls","Pregunta y controles visibles")}</span><b>Host</b></li>
                <li><b>Host</b><span>⟶ {T("Task + permissions","Tarea y permisos")}</span><b>Agent</b></li>
                <li><b>Host</b><span>⟵ {T("Next step","Paso propuesto")}</span><b>Agent</b></li>
                <li><b>UI</b><span>⟵ {T("Highlight New contact","Señalar Nuevo contacto")}</span><b>Host</b></li>
                <li><b>UI</b><span>⟶ {T("Click observed · form open","Clic observado · ficha abierta")}</span><b>Host</b></li>
              </ol>
            </figure>
            """;
        body = body.Replace("<p>:::exchange</p>", exchange);
        var trace = $"""
            <figure class="trace" hidden>
              <figcaption>{T("Inspect a message","Inspecciona un mensaje")} <span>JSON · 0.7.0</span></figcaption>
              <div class="exchanges" role="group" aria-label="{T("Session messages","Mensajes de sesión")}"></div>
              <p aria-live="polite"></p>
              <pre tabindex="0" aria-label="JSON"><code></code></pre>
            </figure>
            """;
        var sample = $"""
            <div class="adapter">
              <a href="/implementations/GuideHost.cs" download>{T("Download GuideHost.cs","Descargar GuideHost.cs")} ↓</a>
              <details><summary>{T("View C# source","Ver código C#")}</summary>
              <pre tabindex="0"><code>{System.Net.WebUtility.HtmlEncode(File.ReadAllText("Guides/GuideHost.cs"))}</code></pre>
              </details>
            </div>
            """;
        body = body.Replace("<p>:::sample</p>",sample);
        body = body.Replace("<p>:::pipeline</p>",pipeline).Replace("<p>:::trace</p>",trace);
        return $"""
            <main id="main" class="implementation">
              <section class="wrap guide-hero">
                <div>
                  <div class="eyebrow"><span class="dot"></span>{T("Implementations","Implementaciones")} <span class="slash">/</span> 0.7.0</div>
                  <h1>{T("Bring SemaTrail","Integra SemaTrail")} <span>{T("into your app.","en tu aplicación.")}</span></h1>
                </div>
                <div>
                  <p>{T("Build a guide that highlights “New contact”, waits for a click and checks that the editor opened. The person decides what to save.",
                       "Crea una guía que señale «Nuevo contacto», espere el clic y compruebe que se abrió el editor. La persona decide qué guardar.")}</p>
                  <div class="actions">
                    <a class="primary" href="#{chapters[0].Groups[1].Value}">{T("Start building","Empezar")} <span>↓</span></a>
                    <a class="secondary" href="/live/?lang={(es ? "es" : "en")}"><img src="/play.svg" class="icon" alt="">{T("See the demo","Ver la demo")}</a>
                  </div>
                  <div class="sdk-links">
                    <a href="{Site.SdkRepo}"><img src="/github.svg" class="icon" alt="">{T("SDK on GitHub","SDK en GitHub")}</a>
                    <a href="{Site.SdkRelease}" aria-label="{T("SDK release ","Versión del SDK ")}{Site.SdkTag}">{Site.SdkTag} ↗</a>
                  </div>
                </div>
                {Architecture(es)}
              </section>
              <div class="guide-divider"><div class="wrap guide-content">
                <nav aria-label="{T("Chapters","Capítulos")}" class="chapters">
                  <strong class="kicker">{T("In this guide","En esta guía")}</strong>{index}
                </nav>
                <article>{body}</article>
              </div></div>
            </main>
            """;
    }

    private static string Architecture(bool es)
    {
        string T(string en, string spanish) => es ? spanish : en;
        var app = T("Your app", "Tu aplicación");
        var api = T("Product API", "API del producto");
        var voice = T("Narration &amp; dictation", "Voz y dictado");
        var agent = T("External agent", "Agente externo");
        var publish = T("publish-from-studio", "publica-desde-studio");
        var host = T("implement-the-host", "implementa-el-host");

        string Node(string kind, string link, string icon, string label, string description) => $"""
            <a class="component {kind}" href="#{link}">
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="{icon}"/></svg>
              <span><strong>{label}</strong><small>{description}</small></span>
              <span aria-hidden="true">↘</span>
            </a>
            """;

        // Keep endpoints in reading order even when the diagram folds into a single column.
        string Flow(string route, string from, string to, string data, string? reply = null) => $"""
            <div class="transfer {route}">
              <span><b>{from} → {to} · </b>{data}</span>
              {(reply == null ? "" : $"<span><b>{to} → {from} · </b>{reply}</span>")}
            </div>
            """;

        return $"""
        <figure class="blueprint">
          <figcaption>
            <strong>{T("Architecture and data flow","Arquitectura y flujo de datos")}</strong>
            <span>{T("Open a component to see how to integrate it","Selecciona un componente para ver cómo integrarlo")}</span>
          </figcaption>
          <div class="network">
            {Node("analysis", T("build-the-map","construye-el-mapa"),
                "M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18",
                "Functional Map", "Roslyn · C# + .nwui + .resx")}
            {Flow("across publish", "Functional Map", "Studio", T("Map + UI surface","Mapa y controles"))}
            {Node("studio", publish, "M3 6h6m4 0h8M3 12h11m4 0h3M3 18h3m4 0h11M9 4v4m9 2v4M7 16v4",
                "Studio", T("Edit steps and approve audio","Edita pasos y aprueba audios"))}
            {Flow("across publish", "Studio", "PostgreSQL", T("Guide + clips","Guía y audios"))}
            {Node("store", publish, "M3 6a9 3.5 0 1 0 18 0 9 3.5 0 1 0-18 0v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0",
                "PostgreSQL", T("Published versions","Versiones publicadas"))}

            {Flow("bend install", "Functional Map", "Host SDK", T("Installed controls.json","controls.json instalado"))}
            {Flow("bend read", "PostgreSQL", "Host SDK", T("Published map + audio","Mapa y audio publicados"))}

            {Node("surface", T("connect-your-ui","conecta-tu-interfaz"), "M2 4h20v16H2zM2 9h20M6 6.5h.1M9 6.5h.1M7 14h10",
                app, T("User · SDK widget · surface","Usuario · widget SDK · surface"))}
            {Flow("across runtime", app, "Host SDK", T("Question + state","Pregunta y estado"), T("UI commands","Indicaciones"))}
            {Node("host", host, "M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5",
                "Host SDK", "ASP.NET Core · controller")}
            {Flow("across", "Host SDK", "ProcedureAgent", T("Task + state","Tarea y estado"), T("Next step","Siguiente paso"))}
            {Node("planner", T("inspect-the-session","inspecciona-la-sesión"), "M4 5h.1M9 5h12M4 12h.1M9 12h12M4 19h.1M9 19h12M2 12l2 2 3-4",
                "ProcedureAgent", T("Checks progress against the guide","Evalúa el avance en la guía"))}

            {Flow("vertical media", app, voice, T("Request or recording","Solicitud o grabación"), T("Clip or draft","Audio o borrador"))}
            {Node("optional speech", T("optional-narration-and-dictation","narración-y-dictado-opcionales"),
                "M2 10v4M6 6v12M10 3v18M14 8v8M18 5v14M22 10v4",
                voice, T("HTTPS · clip reader and STT","HTTPS · lector de clips y STT"))}
            {Flow("vertical auth", "Host SDK", api, T("Validate session","Validar sesión"), T("User + rights","Usuario y permisos"))}
            {Node("product", host, "M12 2l9 4v5c0 5-4 9-9 11-5-2-9-6-9-11V6zM8 12l3 3 5-6",
                api, T("Access and business rules","Acceso y reglas de negocio"))}
            {Flow("bend consumer", "Host SDK", agent, T("Allowed catalog","Catálogo autorizado"), T("Proposed action","Acción propuesta"))}
            {Node("optional external", T("connect-an-external-agent","conecta-un-agente-externo"),
                "M12 2v4M4 6h16v14H4zM1 11v4M23 11v4M9 11v1m6-1v1M9 16h6",
                agent, T("WSS · explicit consent","WSS · con consentimiento"))}
          </div>
          <div class="network-key">
            <span>{T("Central publishing","Publicación central")}</span>
            <span>{T("Help session","Sesión de ayuda")}</span>
            <span>{T("Optional channels","Canales opcionales")}</span>
            <a href="#{T("inspect-the-session","inspecciona-la-sesión")}">{T("Inspect WSS messages","Ver mensajes WSS")} →</a>
          </div>
          <details class="other-routes">
            <summary>{T("What travels outside the help WebSocket?","¿Qué datos viajan fuera del WebSocket de ayuda?")}</summary>
            <div class="network routes">
              <strong>Studio</strong>
              {Flow("across publish", "Studio", "TTS", T("Reviewed text","Texto revisado"), T("Voice clip","Grabación"))}
              <strong>{T("Speech synthesis","Síntesis de voz")} · TTS</strong>
              <p>{T("A speech provider such as OpenAI generates the clip. Review it in Studio before publishing.","Un proveedor como OpenAI genera la voz. Revisa la grabación en Studio antes de publicarla.")}</p>

              <strong>{T("SDK player","Reproductor SDK")}</strong>
              {Flow("across", T("Player","Reproductor"), "/voice", T("Command ID","ID de la orden"), "MP3")}
              <strong>{T("Narration","Narración")} · /voice</strong>
              <p>{T("Once the user enables narration, the host retrieves the approved clip for the current instruction.","Cuando la persona activa la voz, el host busca el audio aprobado para la instrucción actual.")}</p>

              <strong>{T("Dictation · microphone","Dictado · micrófono")}</strong>
              {Flow("across", T("Dictation","Dictado"), "/dictation", T("Recording","Grabación"), T("Draft","Borrador"))}
              <strong>{T("Transcription","Transcripción")} · /dictation</strong>
              <p>{T("The server sends the recording to the STT provider when recording ends. The user reviews the draft before sending it to the guide.","Al pulsar «Terminar», el servidor envía la grabación al proveedor STT. La persona revisa el borrador antes de enviarlo a la guía.")}</p>

              <strong>{T("Contact form","Formulario de contacto")}</strong>
              {Flow("across", T("Form","Formulario"), api, T("Save","Guardar"), T("Result","Resultado"))}
              <strong>{api}</strong>
              <p>{T("The API checks write access and stores the contact in the product database. The guide observes the UI change.","La API comprueba el permiso de escritura y guarda el contacto en la base de datos del producto. La guía observa el cambio en la interfaz.")}</p>
            </div>
          </details>
        </figure>
        """;
    }
}
