import { exchange } from "../flow/messages.mjs";

const es = document.documentElement.lang === "es";
const t = (en, spanish) => es ? spanish : en;
const trace = document.querySelector(".trace");
const rail = trace.querySelector(".exchanges");
const code = trace.querySelector("code");
const detail = trace.querySelector("p");
const descriptions = {
  sessionStart: t("The tab requests guided mode and offers sequences and fresh state after a wait.", "La pestaña solicita el modo guiado y ofrece secuencias y estado tras la espera."),
  sessionReady: t("The controller grants commands and confirms catalog availability.", "El controlador concede las órdenes y confirma que tiene catálogo."),
  userMessage: t("The person asks how to create a contact.", "La persona pregunta cómo crear un contacto."),
  getUiState: t("Without an initial snapshot, the controller requests the current screen.", "Sin una captura inicial, el controlador pide el estado actual."),
  uiSnapshot: t("The New contact button is visible and enabled at revision 1.", "En la revisión 1, el botón «Nuevo contacto» está visible y habilitado."),
  executeSequence: t("The host points to the button, explains it and waits. The person clicks.", "El host señala el botón, explica el paso y espera. La persona hace clic."),
  commandAcknowledged: t("The UI received this command. Its effect is still unknown.", "La interfaz recibió esta orden. Todavía no sabemos qué efecto tuvo."),
  commandResult: t("Match the command ID and sequence, then inspect the status and observed revision.", "Comprueba el identificador de orden y la secuencia. Revisa el estado y la revisión observada."),
  sessionEnd: t("Release the connection and remove any remaining highlights.", "Libera la conexión y retira cualquier resaltado pendiente.")
};
const option = document.createElement("label");
const attached = document.createElement("input");
attached.type = "checkbox";
attached.checked = true;
option.append(attached, t("Include state with the question", "Adjuntar el estado a la pregunta"));
rail.before(option);
function render() {
  const frames = Object.values(exchange(es ? "es" : "en", attached.checked)).flat();
  const buttons = [];
  function show(i) {
    const { message } = frames[i];
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    detail.textContent = message.body.state?.revision === 2
      ? t("Revision 2 shows the editor. There is still no evidence of a saved contact.", "La revisión 2 muestra el editor. Aún no hay evidencia de que se haya guardado el contacto.")
      : descriptions[message.body.action ?? message.type];
    code.textContent = JSON.stringify(message, null, 2);
    code.parentElement.scrollTop = 0;
  }
  for (const [i, { from, message }] of frames.entries()) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = from;
    b.setAttribute("aria-label", from + " · " + message.type + " · " + (i + 1));
    const name = document.createElement("span");
    name.textContent = message.type;
    const line = document.createElement("i");
    line.setAttribute("aria-hidden", "true");
    b.append(name, line);
    b.addEventListener("click", () => show(i));
    buttons.push(b);
  }
  rail.replaceChildren(...buttons);
  show(3);
}
attached.addEventListener("change", render);
render();
trace.hidden = false;

const chapters = [...document.querySelectorAll(".chapters a")];
const headings = chapters.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
let queued = false;
function track() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    const current = headings.findLastIndex(h => h.getBoundingClientRect().top <= 115);
    chapters.forEach((a, i) => {
      if (current === i) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
    queued = false;
  });
}
window.addEventListener("scroll", track, { passive:true });
window.addEventListener("resize", track);
track();
