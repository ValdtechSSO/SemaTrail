import { standalone } from "./environment.mjs";
// Todo el audio queda en el dispositivo. El host local recibe PCM solo al confirmar.
async function pcm(recording) {
  const decoder = new OfflineAudioContext(1, 1, 16000);
  const buffer = await decoder.decodeAudioData(await recording.arrayBuffer());
  const samples = buffer.getChannelData(0).subarray(0, 16000 * 15);
  const bytes = new DataView(new ArrayBuffer(samples.length * 2));
  for (let i = 0; i < samples.length; i++) {
    bytes.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  }
  return bytes.buffer;
}

export function installAudio(locale, t, record, panel) {
  const lifetime = new AbortController();
  const options = {signal:lifetime.signal};
  const $ = selector => panel.querySelector(selector);
  const send = $("#send, .ia-send");
  const voice = $("#voice"), mic = $("#mic"), input = $("#question, .ia-input");
  const actions = $(".record-actions"), finish = $("#finish"), download = $("#download-model");
  const status = text => $("#audio-status").textContent = text;
  const synth = window.speechSynthesis;
  let enabled = false, capture = null, pendingSpeech = "";
  let currentSpeech;
  const duration = start => ({ms:performance.now() - start});
  function stopSpeech() {
    if (currentSpeech) {
      record("voice.cancel", duration(currentSpeech.start));
      currentSpeech = null;
    }
    synth?.cancel();
  }
  function speak(text) {
    if (!enabled || capture || !text) return;
    const local = synth?.getVoices().filter(v => v.localService) ?? [];
    const selected = local.find(v => v.lang === locale && /Mónica|Monica|Samantha/.test(v.name)) ??
      local.find(v => v.lang === locale) ?? local.find(v => v.lang.startsWith(locale.slice(0, 2)));
    if (!selected) {
      record("voice.unavailable");
      pendingSpeech = text;
      status(t("No hay voz local en español. Comprueba las voces del dispositivo.",
        "No local English voice. Check your device voices."));
      return;
    }
    pendingSpeech = "";
    status("");
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = selected;
    speech.lang = selected.lang;
    stopSpeech();
    const turn = currentSpeech = {start:performance.now()};
    record("voice.request");
    speech.onstart = () => {
      if (turn !== currentSpeech) return;
      record("voice.start", duration(turn.start));
      turn.start = performance.now();
    };
    function complete(kind) {
      if (turn !== currentSpeech) return;
      currentSpeech = null;
      record(kind, duration(turn.start));
    }
    speech.onend = () => complete("voice.end");
    speech.onerror = () => complete("voice.error");
    try { synth.speak(speech); }
    catch { complete("voice.error"); }
  }
  voice.setAttribute("aria-pressed", "false");
  synth?.addEventListener("voiceschanged", () => speak(pendingSpeech), options);
  voice.addEventListener("click", () => {
    enabled = !enabled;
    record(enabled ? "voice.on" : "voice.off");
    voice.setAttribute("aria-pressed", String(enabled));
    voice.title = enabled ? t("Silenciar", "Mute") : t("Activar voz", "Enable voice");
    voice.setAttribute("aria-label", voice.title);
    status("");
    if (!enabled) {
      pendingSpeech = "";
      stopSpeech();
      return;
    }
    speak($(".agent:last-child, .ia-agent:last-child")?.textContent ?? $(".welcome p")?.textContent);
  });
  const observer = new MutationObserver(records => {
    for (const change of records) for (const item of change.addedNodes)
      if (item.matches?.(".agent, .ia-agent")) speak(item.textContent);
  });
  observer.observe($(".messages, .ia-lines"), {childList:true, subtree:true});

  function release(session) {
    clearTimeout(session.timer);
    if (session.recorder?.state === "recording") {
      session.recorder.stop();
      record("mic.stop", duration(session.started));
    }
    session.stream?.getTracks().forEach(track => track.stop());
  }
  function close(session, message) {
    if (session !== capture) return;
    capture = null;
    release(session);
    session.controller.abort();
    mic.disabled = voice.disabled = send.disabled = input.disabled = false;
    mic.classList.remove("recording");
    actions.hidden = true;
    mic.focus({preventScroll:true});
    status(message);
  }
  function discard() {
    if (capture) record("dictation.cancel");
    if (capture) close(capture, t("Dictado descartado.", "Dictation discarded."));
  }
  async function submit(session) {
    if (session !== capture || session.sent) return;
    session.sent = true;
    const start = performance.now();
    finish.disabled = true;
    status(t("Transcribiendo en este equipo…", "Transcribing on this device…"));
    try {
      release(session);
      const audio = await session.audio;
      if (session !== capture) return;
      const body = standalone ? await pcm(audio) : new Uint8Array(await audio.arrayBuffer());
      if (session !== capture) return;
      record("dictation.request");
      let draft;
      if (standalone) {
        const response = await fetch("/dictation?lang=" + locale.slice(0, 2), {
          method:"POST", headers:{"Content-Type":"application/octet-stream"},
          signal:session.controller.signal, body
        });
        session.http = response.status;
        if (!response.ok) throw new Error();
        draft = (await response.text()).trim();
      } else {
        draft = (await session.recognizer.transcribe(body)).trim();
      }
      if (session !== capture) return;
      record(draft ? "dictation.draft" : "dictation.empty", {...duration(start), http:session.http});
      if (!draft) return close(session, t("No se detectó voz.", "No speech detected."));
      close(session, t("Revisa el borrador antes de enviarlo.", "Review your draft before sending."));
      input.value = (input.value + " " + draft).trim();
      input.dispatchEvent(new Event("input", {bubbles:true}));
      input.focus();
    } catch {
      if (session === capture) record("dictation.error", {...duration(start), http:session.http});
      close(session, t("No se pudo transcribir. Comprueba el modelo local y repite la frase.",
        "Transcription failed. Check the local model and try again."));
    }
  }

  function confirmDownload({bytes, signal}) {
    const size = new Intl.NumberFormat(locale, {maximumFractionDigits:1}).format(bytes / 1e6);
    status(t(`¿Descargar TinyASR en español (≈ ${size} MB)? El audio se procesa en este dispositivo.`,
      `Download TinyASR for English (≈ ${size} MB)? Audio is processed on this device.`));
    download.hidden = false;
    download.setAttribute("aria-describedby", "audio-status");
    download.focus();
    return new Promise((resolve, reject) => {
      signal.throwIfAborted();
      signal.addEventListener("abort", () => reject(signal.reason), {once:true});
      download.addEventListener("click", () => {
        record("dictation.download");
        download.hidden = true;
        $("#discard").focus();
        status(t("Descargando y verificando TinyASR…", "Downloading and verifying TinyASR…"));
        resolve(true);
      }, {once:true, signal});
    });
  }

  async function prepareLocal(session) {
    const start = performance.now();
    record("dictation.prepare");
    status(t("Preparando el dictado local…", "Preparing local dictation…"));
    try {
      const { createTinyAsr } = await import("./tinyasr/tinyasr.mjs");
      if (session !== capture) return false;
      const provider = createTinyAsr({
        baseUrl:new URL("./tinyasr/", import.meta.url), confirmDownload,
        terms:{es:["Contacto", "Clientes", "Favoritos"], en:["Contact", "Customers", "Favorites"]}
      });
      if (navigator.mediaDevices?.getUserMedia && window.MediaRecorder)
        session.recognizer = await provider.prepare(locale, session.controller.signal);
      if (session !== capture) return false;
      if (!session.recognizer) {
        record("dictation.unavailable");
        close(session, t("Dictado local no disponible. Escribe la pregunta.",
          "Local dictation unavailable. Type your question."));
        return false;
      }
      record("dictation.ready", duration(start));
      return true;
    } catch {
      if (session === capture) record("dictation.error", duration(start));
      close(session, t("No se pudo preparar TinyASR. Vuelve a intentarlo o escribe la pregunta.",
        "Could not load TinyASR. Try again or type your question."));
      return false;
    }
  }

  mic.addEventListener("click", async () => {
    if (capture) return;
    const session = capture = { controller: new AbortController() };
    if (enabled) stopSpeech();
    mic.disabled = voice.disabled = send.disabled = input.disabled = true;
    download.hidden = finish.hidden = finish.disabled = true;
    actions.hidden = false;
    $("#discard").focus();
    if (!standalone && !await prepareLocal(session)) return;
    if (session !== capture) return;
    status(t("Permite el micrófono para dictar en local.", "Allow microphone access for local dictation."));
    const requested = performance.now();
    record("mic.request");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio:true});
      session.stream = stream;
      if (capture !== session) return release(session);
      // WebKit can record fragmented MP4 that decodeAudioData cannot read.
      const opus = "audio/webm;codecs=opus";
      const recorder = session.recorder = new MediaRecorder(stream,
        MediaRecorder.isTypeSupported?.(opus) ? {mimeType:opus} : {});
      const chunks = [];
      session.audio = new Promise(resolve => {
        recorder.ondataavailable = e => chunks.push(e.data);
        recorder.onstop = () => resolve(new Blob(chunks, {type:recorder.mimeType}));
      });
      recorder.onerror = () => {
        if (capture === session) record("mic.error");
        close(session, t("Grabación interrumpida.", "Recording interrupted."));
      };
      for (const track of stream.getAudioTracks())
        track.addEventListener("ended", recorder.onerror, {once:true});
      recorder.start();
      session.started = performance.now();
      record("mic.start", duration(requested));
      finish.hidden = finish.disabled = false;
      finish.focus();
      mic.classList.add("recording");
      status(t("Escuchando hasta 15 s. Pulsa «Terminar» para transcribir en este equipo.",
        "Listening for up to 15 s. Press “Finish” to transcribe on this device."));
      session.timer = setTimeout(() => {
        if (capture !== session) return;
        record("mic.limit");
        release(session);
        status(t("Grabación detenida. Pulsa «Terminar» para transcribir o cancela.",
          "Recording stopped. Press “Finish” to transcribe or cancel."));
      }, 15000);
    } catch (error) {
      if (session === capture) record(error.name === "NotAllowedError" ? "mic.denied" : "mic.error", duration(requested));
      close(session, t("No se pudo grabar. Comprueba el permiso del micrófono.",
        "Recording failed. Check your microphone permission."));
    }
  });
  finish.addEventListener("click", () => { if (capture && !finish.disabled) submit(capture); });
  $("#discard").addEventListener("click", discard);
  document.addEventListener("keydown", e => { if (e.key === "Escape") discard(); }, options);
  document.addEventListener("click", e => {
    if (e.target.closest("#send, #pause, #stop, .ia-send, .ia-pause, .ia-stop")) {
      if (enabled) stopSpeech();
      if (!capture) status("");
    }
  }, options);
  document.addEventListener("live:closed", discard, options);
  document.addEventListener("visibilitychange", () => { if (document.hidden) discard(); }, options);
  window.addEventListener("pagehide", () => { discard(); if (enabled) stopSpeech(); }, {capture:true, ...options});
  return () => {
    lifetime.abort();
    observer.disconnect();
    discard();
    if (enabled) stopSpeech();
  };
}
