// Voz local para el widget oficial. El SDK decide cuándo hablar y muestra los controles. El texto no sale del dispositivo.
const synth = globalThis.speechSynthesis;
const locale = () => document.documentElement.lang;
const report = name => document.dispatchEvent(new CustomEvent("live:activity", {detail:name}));
let current, on = false, unlocked = false, volume = 1, speed = 1;

export function localVoice(locale) {
  const local = synth?.getVoices().filter(v => v.localService) ?? [];
  return local.find(v => v.lang === locale && /Mónica|Monica|Samantha/.test(v.name)) ??
    local.find(v => v.lang === locale) ?? local.find(v => v.lang.startsWith(locale.slice(0, 2)));
}

export function available() {
  return !!synth && !!globalThis.SpeechSynthesisUtterance && !document.documentElement.hasAttribute("data-text-only");
}

// Algunos navegadores cargan la lista de voces después de la primera consulta.
async function ready() {
  const voice = localVoice(locale());
  if (voice) return voice;
  await new Promise(resolve => {
    synth.addEventListener("voiceschanged", resolve, {once:true});
    setTimeout(resolve, 900);
  });
  return localVoice(locale());
}

function notice(missing) {
  const style = document.documentElement.style;
  if (missing) style.setProperty("--voice-missing", JSON.stringify(locale().startsWith("es")
    ? "No hay voz local en español. Comprueba las voces del dispositivo."
    : "No local English voice. Check your device voices."));
  else style.removeProperty("--voice-missing");
}

// Safari solo permite hablar si la primera locución parte de una pulsación.
export function unlock() {
  if (!unlocked) synth.speak(new SpeechSynthesisUtterance(""));
  unlocked = true;
  if (on) return;
  on = true;
  report("voice.on");
  void ready().then(voice => notice(on && !voice));
}

export function observe(state) {
  if (state !== "muted") return;
  on = false;
  notice(false);
  report("voice.off");
}

function silence(turn) {
  if (!turn?.speech) return;
  turn.speech.onstart = turn.speech.onboundary = turn.speech.onend = turn.speech.onerror = null;
  turn.speech = null;
  synth.cancel();
}

function speak(turn, from) {
  silence(turn);
  const speech = turn.speech = new SpeechSynthesisUtterance(turn.text.slice(from));
  turn.at = from;
  speech.voice = turn.voice;
  speech.lang = turn.voice.lang;
  speech.volume = volume;
  speech.rate = speed;
  speech.onstart = () => {
    if (!turn.started) report("voice.start");
    turn.started = true;
    turn.settle(true);
  };
  speech.onboundary = e => { turn.at = from + e.charIndex; };
  speech.onend = () => { turn.speech = null; report("voice.end"); };
  speech.onerror = () => { turn.speech = null; turn.settle(false); report("voice.error"); };
  synth.speak(speech);
}

// Una locución en curso no admite ajustes. Continúa desde la última palabra con los nuevos.
export function configure(level, pace) {
  volume = level / 100;
  speed = pace / 100;
  if (current?.speech) speak(current, current.at);
}

export function stop() {
  const turn = current;
  current = null;
  if (turn?.speech) report("voice.cancel");
  silence(turn);
}

function visible(turn) {
  const row = document.querySelector("#ia-panel .ia-lines > .ia-agent:last-child");
  return !document.hidden && row?.dataset.iaEntry === String(turn.entry) && row.textContent === turn.text &&
    row.getClientRects().length > 0;
}

export async function presented(entry, text) {
  stop();
  const turn = current = {entry, text};
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  return turn === current && visible(turn);
}

export async function load() {
  const turn = current;
  const voice = await ready();
  if (turn !== current) return false;
  notice(!voice);
  if (!voice) report("voice.unavailable");
  else turn.voice = voice;
  return !!voice;
}

export function play() {
  const turn = current;
  if (!turn?.voice || !visible(turn)) return Promise.resolve(false);
  report("voice.request");
  return new Promise(resolve => {
    turn.settle = resolve;
    // Una voz lenta en arrancar sigue siendo válida. Solo un rechazo pide otra pulsación.
    setTimeout(resolve, 300, true);
    speak(turn, 0);
  });
}

document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
window.addEventListener("pagehide", stop);
