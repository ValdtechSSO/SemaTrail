import { monitorConnection } from "./connection.mjs";
import { standalone } from "./environment.mjs";
import { diagnostics } from "./diagnostics.mjs";
import { installAudio } from "./audio.mjs";

const params = new URLSearchParams(location.search);
const en = params.get("lang") === "en";
const widget = params.get("widget") === "1";
document.documentElement.toggleAttribute("data-widget", widget);
const reader = params.get("role") === "reader";
const locale = en ? "en-US" : "es-ES";
const t = (es, english) => en ? english : es;
const $ = selector => document.querySelector(selector);
document.documentElement.lang = locale;
document.title = "SemaTrail · " + t("Demo en vivo", "Live demo");

const endpoint = new URL("./assistance", import.meta.url);
endpoint.protocol = location.protocol === "https:" ? "wss:" : "ws:";
endpoint.searchParams.set("lang", en ? "en" : "es");
endpoint.searchParams.set("role", reader ? "reader" : "editor");

const trace = await diagnostics(locale, reader ? "reader" : "editor", t).catch(() => {
  $("#sync").textContent = t("Diagnóstico no disponible", "Diagnostics unavailable");
  return {record() {}, render() {}, updateStatus() {}};
});
try {
  const { open } = await import("./browser/Live.mjs");
  const app = await open();
  monitorConnection(() => app.reconnect(), trace.record, t);
  app.start(endpoint.href, locale, reader, document.documentElement.dataset.app === "projects", widget);
  $("#loading").remove();
  trace.record("page.ready", {ms:performance.now()});
  trace.updateStatus();
} catch (error) {
  trace.record("app.startFailed");
  $("#loading").textContent = t("No se pudo iniciar la demo. Recarga la página.", "Could not start the demo. Refresh the page.");
  throw error;
}

$("#role").value = reader ? "reader" : "editor";
const textOnly = document.documentElement.hasAttribute("data-text-only");
if (!standalone && !textOnly) {
  const logo = $(".wordmark");
  const home = document.createElement("a");
  home.href = en ? "/" : "/es/";
  home.setAttribute("aria-label", t("Volver a SemaTrail", "Back to SemaTrail"));
  logo.before(home);
  home.append(logo);
  const note = document.createElement("small");
  note.className = "privacy";
  note.textContent = t("Usa datos ficticios. La guía recibe tu pregunta al enviarla. El audio se queda en tu dispositivo.",
    "Use sample data. The guide receives your question when you send it. Audio stays on your device.");
  $(".composer")?.append(note);
}
$("#language").title = t("Cambiar a inglés", "Switch to Spanish");
$("#language").setAttribute("aria-label", $("#language").title);
function restart(key, value) {
  if (!confirm(t("Se reiniciará la demo y se perderán los cambios de esta pestaña. ¿Continuar?",
    "This will reset the demo and discard changes in this tab. Continue?"))) {
    $("#role").value = reader ? "reader" : "editor";
    return;
  }
  trace.record(key === "role" ? "page.role" : key === "lang" ? "page.language" : "page.reset");
  if (key) params.set(key, value);
  location.search = params.toString();
}
$("#role").onchange = e => restart("role", e.target.value);
$("#language").addEventListener("click", () => restart("lang", en ? "es" : "en"));
$("#reset").addEventListener("click", () => restart());
$("#close").ariaLabel = t("Cerrar", "Close");
$("#inspect").addEventListener("click", () => { trace.render(); $("dialog").showModal(); });
document.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.isComposing) return;
  if (e.target.id === "question") $("#send").click();
  if (["search", "name", "email", "code"].includes(e.target.id)) e.target.blur();
});
const stream = $(".stream");
if (stream) new MutationObserver(records => {
  for (const change of records) for (const node of change.addedNodes)
    if (node.classList?.contains("agent")) trace.record("ui.answer");
  stream.scrollTop = stream.scrollHeight;
}).observe(stream, {childList:true, subtree:true});
if (widget || textOnly) {
  $("#voice")?.remove();
  $("#mic")?.remove();
} else {
  installAudio(locale, t, trace.record);
}

const links = document.createElement("details");
links.className = "demo-source frame";
const title = document.createElement("summary");
title.textContent = t("Ver código por paso", "View code by step") + " · SDK 0.1.0-preview.3";
links.append(title);
function link(parent, text, href) {
  const a = document.createElement("a");
  a.textContent = text;
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  parent.append(a);
}
const menu = document.createElement("div");
menu.className = "demo-nav";
const alternate = new URL(location.href);
alternate.searchParams.set("widget", widget ? "0" : "1");
link(menu, widget ? t("Probar el panel", "Try the panel") : t("Probar el widget del SDK", "Try the SDK widget"), alternate);
menu.append(links);
$(".mast").after(menu);
const repo = "https://github.com/ValdtechSSO/SemaTrail/blob/main/website/contacts/";
for (const [label, file] of [
  [t("Conectar", "Connect"), "Client/Program.cs"],
  [t("Resolver la pregunta", "Resolve the question"), "Public/LiveDemo.cs"],
  [t("Seleccionar la guía", "Select the guide"), "Server/Catalog.cs"],
  [t("Buscar y filtrar", "Search and filter"), "Client/App.nwui#L35"],
  [t("Favoritos", "Favorites"), "Client/App.nwui#L46"],
  [t("Nuevo contacto", "New contact"), "Client/App.nwui#L26"],
  [t("Nombre", "Name"), "Client/App.nwui#L76"],
  [t("Correo", "Email"), "Client/App.nwui#L77"],
  [t("Guardar", "Save"), "Client/App.cs#L104"],
  [t("Editar en Studio", "Edit in Studio"), en ? "README.md" : "README.es.md"]
]) link(links, label, repo + file);
