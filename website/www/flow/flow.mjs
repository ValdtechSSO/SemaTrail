import {exchange, effects} from "./messages.mjs";

const $ = selector => document.querySelector(selector);
const locale = document.documentElement.lang;
const t = (en, es) => locale === "es" ? es : en;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const stations = [...document.querySelectorAll(".station")];
const wires = [...document.querySelectorAll(".wire")];
const play = $("#play"), timeline = $("#timeline"), target = $("#new");
const number = n => String(n).padStart(2, "0");
const setText = (selector, value) => $(selector).textContent = value;

function story(attached, frames) {
  // A positive link runs left to right. Negative links carry the response.
  return [
    {id:"ask", link:1, signal:t("Request for help","Solicitud de ayuda"), label:t("Ask","Pregunta"),
      title:frames.question[0].message.body.text,
      detail:t("You ask for help in Contacts. With your permission, the app opens a connection and identifies the controls on screen in parallel.",
        "Pides ayuda en Contactos. Con tu permiso, la aplicación abre la conexión y, al mismo tiempo, identifica los controles en pantalla.")},
    {id:"session", link:2, back:true, signal:"sessionStart ⇄ sessionReady", label:t("Session","Sesión"),
      title:t("Agree on the rules","Se acuerda el modo de guía"),
      detail:t("The app and controller agree on guided mode. They can group instructions and share the screen state with your question and after your click.",
        "La aplicación y el controlador acuerdan agrupar las instrucciones y compartir el estado de la interfaz con tu pregunta y tras el clic.")},
    {id:"question", link:2, signal:attached?"userMessage + state":"userMessage", label:t("State","Estado"),
      title:attached?t("One message, enough context","La pregunta ya trae el contexto"):t("The question goes first","La pregunta viaja sola"),
      detail:attached?t("The app includes the visible controls. The controller checks the session, app version, language and revision. The state is current, so it skips getUiState.",
        "La aplicación incluye los controles visibles. El controlador valida sesión, versión, idioma y revisión. Como el estado sigue vigente, se ahorra la consulta getUiState."):
        t("The app has no complete, current snapshot. It sends your question immediately and leaves out the state.",
        "La aplicación no dispone de un estado completo y vigente. Envía tu pregunta en ese momento y omite el estado.")},
    ...(attached ? [] : [
      {id:"read", link:-2, back:true, signal:"getUiState ⇄ uiSnapshot", label:t("Read","Consulta"),
        title:t("Read the screen once","Se consulta la interfaz"),
        detail:t("The controller requests the missing information. The app returns the controls and their revision. The same check applies if a previous snapshot is out of date.",
          "El controlador pide el estado que falta. La aplicación devuelve los controles y su revisión. Esta consulta también sirve cuando el estado anterior ha caducado.")}
    ]),
    {id:"plan", link:3, back:true, signal:t("Intent + catalog","Intención + catálogo"), label:t("Plan","Plan"),
      title:t("Choose an authorized step","Se elige un paso autorizado"),
      detail:t("The assistant matches your question to a task in the catalog. The controller checks permission to guide you to the New contact button.",
        "El asistente identifica la tarea en el catálogo. El controlador comprueba si tiene permiso para guiarte hasta el botón «Nuevo contacto».")},
    {id:"sequence", link:-2, back:true, signal:"agentCommand · executeSequence", label:t("Guide","Guía"),
      title:t("One command, four steps","Una orden, cuatro pasos"),
      detail:t("The app acknowledges receipt and checks the target. It moves the guide cursor, highlights the button, explains the step and waits for you.",
        "La aplicación confirma la recepción y valida el destino. Mueve el cursor de guía, resalta el botón, explica el paso y espera tu clic.")},
    {id:"wait", link:1, signal:"waitForUser", label:t("Your turn","Tu turno"),
      title:t("You decide when to click","Tú decides cuándo hacer clic"),
      detail:t("Select New contact in the demo. The guide can point to it, but only your click opens the form. You can also skip ahead to preview the result.",
        "Pulsa «Nuevo contacto» en la demo. El cursor solo señala el botón. Tu clic abre el formulario. También puedes avanzar para ver el resultado simulado.")},
    {id:"result", link:2, signal:"commandResult + state", label:t("Result","Resultado"),
      title:t("The form is open","Se abre el formulario"),
      detail:t("The app reports the click, the four step outcomes and the new state. The click is the evidence. A change of screen alone would not prove it.",
        "La aplicación devuelve el clic observado, el resultado de los cuatro pasos y el nuevo estado. Un cambio de pantalla por sí solo no demostraría el clic.")},
    {id:"end", link:-2, signal:"sessionEnd", label:t("Finish","Cierre"),
      title:t("Verified. Nothing saved.","Formulario verificado"),
      detail:t("The controller matches the result to the command and confirms the Name field is visible without a second read. This guide ends here. You still decide what to enter and save.",
        "El controlador vincula el resultado con la orden y confirma que «Nombre» ya está visible sin otra consulta. Aquí termina la guía. Tú decides qué escribir y guardar.")}
  ];
}

let steps, index, elapsed, last, raf, running = false, autoContinue = false;
let rate = 1;
const duration = 6200;
const current = () => steps[index];
const atEnd = () => index === steps.length - 1;
const inMotion = () => running && !document.hidden;
const progress = () => timeline.children[index].firstElementChild;
const animations = () => $(".stage").getAnimations({subtree:true});

function sync() {
  cancelAnimationFrame(raf);
  const label = running ? t("Pause","Pausar") : atEnd() ? t("Replay","Volver a ver") : t("Play","Reproducir");
  play.setAttribute("aria-label",label);
  play.title = label;
  play.firstElementChild.hidden = running;
  play.lastElementChild.hidden = !running;
  for (const animation of animations()) {
    animation.playbackRate = rate;
    if (animation.playState === "finished") continue;
    if (inMotion()) animation.play();
    else animation.pause();
  }
  if (inMotion()) {
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
}

function tick(time) {
  elapsed += Math.max(0, time-last)*rate;
  last = time;
  if (elapsed >= duration) return show(index+1, true);
  progress().style.transform = "scaleX(" + elapsed/duration + ")";
  raf = requestAnimationFrame(tick);
}

function show(next, autoplay = false) {
  const wasTarget = document.activeElement === target;
  index = next;
  elapsed = 0;
  const {id, label, title, detail, link, back, signal} = current();
  const waiting = id === "wait", guided = waiting || id === "sequence";
  const opened = id === "result" || id === "end";
  autoContinue = autoplay && waiting;
  running = autoplay && !waiting && !atEnd();
  $(".stage").dataset.step = id;
  setText("#signal",signal);
  setText("#heading",title);
  setText("#description",detail);
  const counter = t("Step ","Paso ") + number(index+1) + " / " + number(steps.length) + " · " + label;
  setText("#counter",counter);
  if (!running) setText("#status",counter + ". " + title + ". " + detail);
  $("#effects").hidden = id !== "sequence";
  $(".contacts").hidden = opened;
  $(".editor").hidden = !opened;
  $(".chat").hidden = guided || opened;
  $(".hint").hidden = !guided;
  target.disabled = !guided;
  if (wasTarget && !guided) play.focus({preventScroll:true});
  const start = Math.abs(link) - 1;
  stations.forEach((s,i) => {
    s.classList.toggle("active",i === start || i === start+1);
    s.classList.toggle("sender",i === start + Number(link < 0));
  });
  wires.forEach((wire,i) => {
    wire.classList.toggle("active",i === start);
    wire.classList.toggle("reverse",link < 0);
    wire.classList.toggle("both",!!back);
  });
  [...timeline.children].forEach((button,i) => {
    button.setAttribute("aria-current", i===index ? "step" : "false");
    button.firstElementChild.style.transform = "scaleX(" + Number(i < index || (i===index && (waiting || atEnd()))) + ")";
  });
  $("#prev").disabled = index === 0;
  $("#next").disabled = atEnd();
  play.disabled = waiting;
  if (waiting) play.title = t("Waiting for your click","Esperando tu clic");
  if (waiting && (document.activeElement === play || document.activeElement === document.body)) target.focus({preventScroll:true});
  document.querySelectorAll("#records span").forEach(row => row.classList.toggle("selected", row.dataset.step === id));
  sync();
  if (!running) animations().forEach(a => { if (a.effect.getTiming().iterations !== Infinity) a.finish(); });
}

function setup() {
  const attached = $("#scenario").value === "attached";
  const frames = exchange(locale,attached);
  steps = story(attached,frames);
  setText(".hint span",frames.sequence[0].message.body.payload.text);
  timeline.replaceChildren(...steps.map(({label,title},i) => {
    const button = document.createElement("button");
    button.append(document.createElement("i"), label);
    button.title = title;
    button.setAttribute("aria-label", (i+1) + ". " + label + ". " + title);
    button.onclick = () => show(i);
    return button;
  }));
  $("#records").replaceChildren(...Object.entries(frames).flatMap(([step,rows]) => rows.map(row => {
    const span = document.createElement("span");
    span.textContent = JSON.stringify(row) + "\n";
    span.dataset.step = step;
    return span;
  })));
  const count = $("#records").childElementCount;
  setText(".transcript small", count + t(" messages"," mensajes") + " · JSONL");
  show(0, !reduced.matches);
}

$("#effects").replaceChildren(...effects.map(action => {
  const code = document.createElement("code");
  code.textContent = action;
  return code;
}));
$(".player").hidden = $(".transcript").hidden = false;
for (const button of document.querySelectorAll(".controls button")) button.title = button.ariaLabel;
$("#scenario").onchange = setup;
$("#speed").onchange = e => { rate = Number(e.target.value); sync(); };
$("#restart").onclick = () => show(0, !reduced.matches);
$("#prev").onclick = () => show(index-1);
$("#next").onclick = () => show(index+1);
target.onclick = () => show(steps.findIndex(s=>s.id==="result"), running || autoContinue);
play.onclick = () => {
  if (atEnd()) return show(0,true);
  running = !running;
  sync();
};
document.addEventListener("visibilitychange",sync);
reduced.addEventListener("change", () => {
  if (reduced.matches) { running = autoContinue = false; sync(); }
});
setup();
