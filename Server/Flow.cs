namespace SemaTrail.Web;

internal static class Flow
{
    internal static string Render(bool spanish)
    {
        string T(string en, string es) => spanish ? es : en;
        static string Icon(string d) => $"""<svg aria-hidden="true" viewBox="0 0 24 24"><path d="{d}"/></svg>""";
        static string Station(string symbol, string label) =>
            $"""<div class="station"><div class="glyph">{symbol}</div><b>{label}</b></div>""";
        const string wire = """<div class="wire"><i></i><i></i></div>""";
        var person = Icon("M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2 M16 6a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z");
        var app = Icon("M4 3h16q2 0 2 2v14q0 2-2 2H4q-2 0-2-2V5q0-2 2-2Z M2 9h20M6 6h.1M9 6h.1 M9 9v12");
        var sparkle = Icon("M10 3Q10 12 1 13Q10 14 10 23Q11 14 19 13Q11 12 10 3Z M19 1v7M15.5 4.5h7M19 18v4M17 20h4");
        var question = T("How do I add a contact?", "¿Cómo creo un contacto?");
        var newContact = T("New contact", "Nuevo contacto");
        return $"""
        <main class="wrap demo" id="main">
          <div class="headline">
            <div>
              <p class="kicker"><span class="dot"></span>{T("Interactive preview", "Vista previa interactiva")} · 0.7.0</p>
              <h1>SemaTrail <em>{T("in motion", "en acción")}</em></h1>
            </div>
            <label class="scenario">{T("First question", "Primera pregunta")}
              <select id="scenario">
                <option value="attached">{T("With UI state", "Con estado de la interfaz")}</option>
                <option value="read">{T("Without UI state", "Sin estado de la interfaz")}</option>
              </select>
            </label>
          </div>
          <div class="stage">
            <div class="mapboard" aria-hidden="true">
              <div class="legend"><span>SEMATRAIL / GUIDED</span><strong id="signal"></strong></div>
              <div class="route">
                {Station(person,T("Person","Persona"))}{wire}
                {Station(app,T("Application","Aplicación"))}{wire}
                {Station("<img src=\"/trail.svg\" alt=\"\">",T("Controller","Controlador"))}{wire}
                {Station(sparkle,T("Assistant","Asistente"))}
              </div>
            </div>
            <div class="scene">
              <div class="caption">
                <span id="counter" class="kicker"></span>
                <h2 id="heading">{question}</h2>
                <p id="description">{T("The person asks for guidance. The app highlights New contact and waits for a human click. The controller checks that the editor opened.", "La persona solicita ayuda. La aplicación señala Nuevo contacto y espera el clic de la persona. El controlador comprueba si se abrió el formulario.")}</p>
                <div id="effects"></div>
              </div>
              <div class="screen">
                <div class="window"><i></i><i></i><i></i><span>{T("My workspace","Mi espacio")}</span><b>AM</b></div>
                <div class="surface">
                  <div class="toolbar">
                    <strong>{T("Contacts","Contactos")}</strong>
                    <button id="new" disabled>＋ {newContact}
                      <svg aria-hidden="true" viewBox="0 0 32 34"><path d="M3 2 28 16 17 18 13 29Z"/></svg>
                    </button>
                  </div>
                  <div class="contacts" aria-hidden="true">
                    <div><i>LV</i>Leo Vega <small>Studio Norte</small></div>
                    <div><i>MS</i>Mara Sol <small>Orbe</small></div>
                    <div><i>NR</i>Noa Ríos <small>Delta</small></div>
                  </div>
                  <div class="editor" hidden><b>{newContact}</b><div>{T("Name","Nombre")}</div></div>
                  <div class="chat">{person}<span>{question}</span></div>
                  <div class="hint" hidden>{sparkle}<span></span></div>
                </div>
              </div>
            </div>
            <div class="player" hidden>
              <div class="controls">
                <button id="restart" aria-label="{T("Restart","Reiniciar")}">{Icon("M3 10a9 9 0 1 1 1 7M3 4v6h6")}</button>
                <button id="prev" aria-label="{T("Previous step","Paso anterior")}">{Icon("M6 5v14M19 5 9 12l10 7Z")}</button>
                <button id="play"><span>{Icon("M7 5v14l12-7Z")}</span><span>{Icon("M8 5v14M16 5v14")}</span></button>
                <button id="next" aria-label="{T("Next step","Paso siguiente")}">{Icon("M18 5v14M5 5l10 7-10 7Z")}</button>
              </div>
              <div id="timeline" role="group" aria-label="{T("Steps","Pasos")}"></div>
              <select id="speed" aria-label="{T("Playback speed","Velocidad de reproducción")}">
                <option value="0.5">0.5×</option><option selected value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option>
              </select>
            </div>
          </div>
          <div id="status" role="status" class="sr"></div>
          <details class="transcript" hidden>
            <summary>{Icon("m7 6-6 6 6 6M17 6l6 6-6 6M14 3l-4 18")}{T("Inspect messages","Inspeccionar mensajes")} <small>JSONL</small></summary>
            <p>{T("Simulated exchange between the application and controller. Each line shows the sender and one message. Only the message travels over the socket. Playback is slowed down for clarity.", "Intercambio simulado entre aplicación y controlador. Cada línea indica el emisor y un mensaje. Solo el mensaje viaja por el canal. La reproducción está ralentizada para facilitar la lectura.")}</p>
            <button type="button" class="copy" data-copy="records">{T("Copy JSONL","Copiar JSONL")}</button>
            <pre tabindex="0" id="records" aria-label="JSONL"></pre>
          </details>
          <noscript>{T("Enable JavaScript to play the interactive demo.","Activa JavaScript para reproducir la demostración interactiva.")}</noscript>
          <p class="note">{T("This simulation uses fictional contacts and an integrated assistant. External assistants receive only the information the controller allows. The published documentation covers", "La simulación usa contactos ficticios y un asistente integrado. Los asistentes externos solo reciben la información que autoriza el controlador. La documentación publicada corresponde a")} <a href="{(spanish ? "/es/spec" : "/spec")}">SemaTrail 0.3.0</a>.</p>
        </main>
        """;
    }
}
