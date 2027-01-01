// The SDK owns the socket. Retry the handshake only, never a question or command.
export function monitorConnection(reconnect, record, t) {
  const status = () => document.querySelector("#connection");
  const delays = [1000, 2000, 4000, 8000, 16000, 30000];
  let retry, attempt = 0, terminal = false, away = false;
  let phase = "idle", started;
  function show(text, ready = false) {
    const node = status();
    if (!node) return;
    node.textContent = text;
    node.classList.toggle("ready", ready);
  }
  function stopRetry() {
    clearTimeout(retry);
    retry = undefined;
  }
  function end() {
    terminal = true;
    stopRetry();
    show(t("Sesión finalizada", "Session ended"));
  }
  function schedule(immediate = false) {
    if (terminal || away || phase !== "lost" || retry !== undefined) return;
    show(t("Sin conexión", "Disconnected"));
    if (!navigator.onLine) return;
    if (attempt >= delays.length) {
      record("channel.exhausted");
      show(t("Sin conexión · pregunta para reintentar", "Offline · ask to retry"));
      return;
    }
    const delay = immediate ? 0 : delays[attempt] + Math.floor(Math.random() * 500);
    record("channel.retry", {ms:delay});
    retry = setTimeout(() => {
      retry = undefined;
      if (terminal || away || phase !== "lost" || !navigator.onLine) return;
      attempt++;
      reconnect();
    }, delay);
  }
  function lost() {
    if (phase === "lost") return;
    const wasReady = phase === "ready";
    phase = "lost";
    if (away || terminal) return;
    const ms = started == null ? undefined : performance.now() - started;
    record(!navigator.onLine ? "channel.offline" : wasReady ? "channel.interrupted" : "channel.openFailed",
      {ms, error:"ConnectionLost"});
    schedule();
  }
  document.addEventListener("live:activity", ({detail}) => {
    if (detail === "channel.connecting") {
      stopRetry();
      terminal = false;
      phase = "opening";
      started = performance.now();
      show(attempt ? t("Reconectando…", "Reconnecting…") : t("Conectando…", "Connecting…"));
    }
    if (detail === "channel.failed") lost();
    if (detail === "channel.stopped") end();
  });
  document.addEventListener("live:closed", lost);
  document.addEventListener("live:message", ({detail}) => {
    if (detail.type === "sessionReady") {
      stopRetry();
      phase = "ready";
      started = performance.now();
      if (attempt) record("channel.recovered");
      attempt = 0;
      show(t("En línea", "Online"), true);
    } else if (detail.type === "sessionEnd" || detail.type === "protocolError") {
      record(detail.type === "protocolError" ? "channel.protocolError" :
        detail.outgoing ? "channel.clientEnd" : "channel.hostEnd", {error:detail.error});
      end();
    }
  });
  window.addEventListener("offline", () => {
    stopRetry();
    if (!terminal) {
      record("network.offline");
      show(t("Sin conexión", "Disconnected"));
    }
  });
  function resume() {
    if (terminal || away || !navigator.onLine) return;
    if (phase === "ready") show(t("En línea", "Online"), true);
    if (phase === "lost") {
      attempt = 0;
      schedule(true);
    }
  }
  window.addEventListener("online", resume);
  window.addEventListener("pagehide", () => { away = true; stopRetry(); });
  window.addEventListener("pageshow", e => {
    if (e.persisted) { away = false; resume(); }
  });
}
