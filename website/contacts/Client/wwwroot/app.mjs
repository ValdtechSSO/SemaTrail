import { monitorConnection } from "./connection.mjs";
import { standalone } from "./environment.mjs";
import { diagnostics } from "./diagnostics.mjs";
import { installAudio } from "./audio.mjs";
import { installDictation } from "./dictation.mjs";

// Pages cached before the Modern theme lack its stylesheets. Browsers keep one copy per address,
// so each language and role needs its own replacement. Try each address once to avoid a reload loop.
const refreshed = "live.refreshed" + location.search;
if (!document.documentElement.dataset.dnetTheme && !sessionStorage.getItem(refreshed)) {
  sessionStorage.setItem(refreshed, "1");
  await fetch(location.href, {cache: "reload"}).catch(() => {});
  location.reload();
  await new Promise(() => {});
}
const params = new URLSearchParams(location.search);
const en = params.get("lang") === "en";
const widget = params.get("widget") !== "0";
document.documentElement.toggleAttribute("data-widget", widget);
const reader = params.get("role") === "reader";
const locale = en ? "en-US" : "es-ES";
const t = (es, english) => en ? english : es;
const $ = selector => document.querySelector(selector);
document.documentElement.lang = locale;
document.title = "SemaTrail · " + t("Demo en vivo", "Live demo");

const textOnly = document.documentElement.hasAttribute("data-text-only");
const projects = document.documentElement.dataset.app === "projects";

const endpoint = new URL("./assistance", import.meta.url);
endpoint.protocol = location.protocol === "https:" ? "wss:" : "ws:";
endpoint.searchParams.set("lang", en ? "en" : "es");
endpoint.searchParams.set("role", reader ? "reader" : "editor");

const trace = await diagnostics(locale, reader ? "reader" : "editor", t).catch(() => {
  $("#sync").textContent = t("Diagnóstico no disponible", "Diagnostics unavailable");
  return {record() {}, render() {}, updateStatus() {}};
});
if (!textOnly && !standalone) installDictation(projects ? "projects" : "contacts", t, trace.record);
try {
  const { open } = await import("./browser/Live.mjs");
  const app = await open();
  monitorConnection(() => app.reconnect(), trace.record, t);
  app.start(endpoint.href, locale, reader, projects, widget);
  const book = $(".directory");
  if (book) new ResizeObserver(([entry]) => {
    const width = entry.contentRect.width;
    app.gridSize(width >= 760 ? 3 : width >= 585 ? 2 : width >= 445 ? 1 : 0);
  }).observe(book);
  $("#loading").remove();
  trace.record("page.ready", {ms:performance.now()});
  trace.updateStatus();
} catch (error) {
  trace.record("app.startFailed");
  $("#loading").textContent = t("No se pudo iniciar la demo. Recarga la página.", "Could not start the demo. Refresh the page.");
  throw error;
}

if (standalone || textOnly) $(".wordmark").removeAttribute("href");
$("#language").title = t("Cambiar a inglés", "Switch to Spanish");
$("#language").setAttribute("aria-label", $("#language").title);
function restart(key, value) {
  if (!confirm(t("Se reiniciará la demo y se perderán los cambios de esta pestaña. ¿Continuar?",
    "This will reset the demo and discard changes in this tab. Continue?"))) {
    return false;
  }
  trace.record(key === "role" ? "page.role" : key === "lang" ? "page.language" : "page.reset");
  if (key) params.set(key, value);
  location.search = params.toString();
  return true;
}
document.addEventListener("live:role", e => { if (!restart("role", e.detail)) e.preventDefault(); });
$("#language").addEventListener("click", () => restart("lang", en ? "es" : "en"));
$("#reset").addEventListener("click", () => restart());
$("#close").ariaLabel = t("Cerrar", "Close");
$("#inspect").addEventListener("click", () => { trace.render(); $("dialog").showModal(); });
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing) return;
  if (e.target.id === "question") $("#send").click();
  if (["search", "name", "email", "code"].includes(e.target.id)) e.target.blur();
});
// The official widget brings its own voice and dictation controls. The custom panel uses audio.mjs.
// Keep one audio lifetime per mounted panel and stop the microphone on every exit path.
let current, unmount;
function sync() {
  const official = $(".shell").dataset.mode === "widget";
  document.documentElement.toggleAttribute("data-widget", official);
  for (const link of document.querySelectorAll(".side nav .nav-item")) {
    if (link.id === "nav-" + $(".shell").dataset.section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  const composer = official ? null : $(".guide");
  if (composer !== current) {
    unmount?.();
    current = composer;
    unmount = undefined;
    if (composer) {
      if (textOnly) {
        composer.querySelector("#voice")?.remove();
        composer.querySelector("#mic")?.remove();
      } else {
        unmount = installAudio(locale, t, trace.record, composer);
      }
    }
  }

}
new MutationObserver(records => {
  sync();
  for (const change of records) for (const node of change.addedNodes) {
    if (node.matches?.(".agent, .ia-agent[data-ia-entry]")) {
      trace.record("ui.answer");
      const stream = $(".stream");
      if (stream) stream.scrollTop = stream.scrollHeight;
    }
  }
}).observe($("#app"), {childList:true, subtree:true, attributes:true, attributeFilter:["data-mode","data-section"]});
sync();

document.addEventListener("click", event => {
  const button = event.target.closest("button");
  if (button?.id === "mode") {
    $(".ia-close")?.click();
    const next = new URL(location.href);
    const panel = $(".shell").dataset.mode === "widget";
    if (panel) next.searchParams.set("widget", "0");
    else next.searchParams.delete("widget");
    history.replaceState(null, "", next);
    if (panel) params.set("widget","0"); else params.delete("widget");
  }
  if (button?.id === "hint") {
    if (!$(".ia-panel")) $(".ia-toggle")?.click();
    requestAnimationFrame(() => {
      const input = $(".ia-input");
      if (!input) return;
      if (!input.value) {
        input.value = button.textContent.trim();
        input.dispatchEvent(new Event("input",{bubbles:true}));
      }
      input.focus();
    });
  }
}, true);

const links = document.createElement("details");
links.className = "demo-source";
const title = document.createElement("summary");
title.textContent = t("Código y SDK", "Source & SDK");
links.append(title);
function link(parent, text, href) {
  const a = document.createElement("a");
  a.textContent = text;
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  parent.append(a);
}
$("#sources").append(links);
link(links, "SDK 0.1.0-preview.4", "https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/tag/v0.1.0-preview.4");
if (!standalone && !textOnly)
  link(links, t("Descargar esta demo (ZIP)", "Download this demo (ZIP)"), "/downloads/SemaTrail.Contacts.zip");
const repo = "https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/";
for (const [label, file] of [
  [t("Conectar", "Connect"), "Client/Program.cs"],
  [t("Resolver la pregunta", "Resolve the question"), "Public/LiveDemo.cs"],
  [t("Seleccionar la guía", "Select the guide"), "Server/Catalog.cs"],
  [t("Buscar y filtrar", "Search and filter"), "Client/App.nwui#L64"],
  [t("Favoritos", "Favorites"), "Client/App.nwui#L76"],
  [t("Nuevo contacto", "New contact"), "Client/App.nwui#L58"],
  [t("Nombre", "Name"), "Client/App.nwui#L172"],
  [t("Correo", "Email"), "Client/App.nwui#L173"],
  [t("Guardar", "Save"), "Client/App.cs#L193"],
  [t("Editar en Studio", "Edit in Studio"), en ? "README.md" : "README.es.md"]
]) link(links, label, repo + file);
