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
                  <p>{T("Build a guide that highlights “New contact”, waits for a click and checks that the editor opened. The person decides what to save.",
                       "Crea una guía que señale «Nuevo contacto», espere el clic y compruebe que se abrió el editor. La persona decide qué guardar.")}</p>
                  <div class="actions">
                    <a class="primary" href="#{chapters[0].Groups[1].Value}">{T("Start building","Empezar")} <span>↓</span></a>
                    <a class="secondary" href="{prefix}flow"><img src="/play.svg" class="icon" alt="">{T("See the demo","Ver la demo")}</a>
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
        return $"""
        <figure class="blueprint">
          <figcaption><span>{T("Architecture","Arquitectura")}</span><span>SEMATRAIL / SDK</span></figcaption>
          <svg viewBox="0 0 560 282" role="img" aria-labelledby="arch-label">
            <title id="arch-label">{T("The application talks to the host. The host checks the map and access. An external assistant needs separate consent.",
            "La aplicación habla con el host. El host consulta el mapa y comprueba los permisos. Un asistente externo requiere consentimiento aparte.")}</title>
            <defs>
              <pattern id="grid" width="17" height="17" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1" fill="#45655b"/></pattern>
              <marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto-start-reverse"><path fill="#ff9567" d="M0 0L6 3L0 6Z"/></marker>
            </defs>
            <rect width="560" height="282" fill="url(#grid)"/>
            <g stroke="#ff9567" stroke-width="2" fill="none" marker-end="url(#arrow)">
              <path d="M155 134H215"/><path d="M216 150H156"/>
              <path d="M338 123H360Q373 123 373 110V75Q373 63 385 63H405"/>
              <path d="M406 217H385Q373 217 373 205V174Q373 161 360 161H339" stroke-dasharray="5 5"/>
            </g>
            <g text-anchor="middle" fill="#faf8eb" font-size="16" font-weight="650">
              <rect x="14" y="77" width="140" height="125" rx="13" fill="#fbfaf6"/>
              <g fill="#749184"><circle cx="28" cy="90" r="2.6"/><circle cx="37" cy="90" r="2.6"/><circle cx="46" cy="90" r="2.6"/></g>
              <path stroke="#d4dbd3" d="M14 101H154"/>
              <text x="84" y="125" fill="#142d24">{T("Your app","Tu aplicación")}</text>
              <rect x="27" y="139" width="114" height="29" rx="6" fill="#fff1e5" stroke="#dc4a16" stroke-width="2"/>
              <text x="84" y="158" font-size="13" fill="#a93809">{T("New contact","Nuevo contacto")}</text>
              <path d="M121 158l2 23 6-7 6 10 5-3-7-10 10-1Z" stroke="#fff" stroke-width="1.5" fill="#192d26"/>
              <text x="184" y="119" font-size="13" fill="#a9c7bc">WSS</text>
              <rect x="218" y="87" width="118" height="108" rx="15" fill="#f46a34"/>
              <g stroke="#301f17" fill="none" stroke-width="2.6" stroke-linejoin="round">
                <path d="M254 117l23-12 23 12-23 12Z M254 125l23 12 23-12 M254 133l23 12 23-12"/>
              </g>
              <text x="277" y="173" font-size="20" fill="#211e16">Host</text>
              <rect x="408" y="18" width="139" height="89" rx="12" stroke="#7ea894" fill="#28473c"/>
              <g fill="none" stroke="#bce3c8" stroke-width="2">
                <ellipse cx="478" cy="38" rx="16" ry="6"/><path d="M462 38v20c0 8 32 8 32 0V38M462 48c0 8 32 8 32 0"/>
              </g>
              <text x="478" y="89">{T("Task map","Mapa de tareas")}</text>
              <rect x="408" y="174" width="139" height="87" rx="12" stroke-dasharray="5 4" stroke="#98b9ad" fill="#213e34"/>
              <path fill="none" stroke="#f8b793" stroke-width="2.4" d="M478 185l6 13 13 5-13 5-6 13-6-13-13-5 13-5Z"/>
              <text x="478" y="243">{T("External agent","Agente externo")}</text>
            </g>
          </svg>
          <div class="key"><span>{T("Integrated guide","Guía integrada")}</span><span>{T("Optional channel","Canal opcional")}</span></div>
        </figure>
        """;
    }
}
