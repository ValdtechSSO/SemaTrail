import { standalone } from "./environment.mjs";
const $ = selector => document.querySelector(selector);
const key = "sematrail.demo.v1";
const elapsed = start => start == null ? undefined : Math.round(performance.now() - start);

// Cada pestaña conserva una prueba. La cola solo se confirma cuando el host ha escrito el lote.
export async function diagnostics(locale, role, t) {
  const schema = await (await fetch(new URL("./diagnostic-schema.json", import.meta.url), {signal:AbortSignal.timeout(2500)})).json();
  const dialog = $("dialog"), list = $("#events"), group = $("#group"), sync = $("#sync");
  let events = [], run, ack, page, pending, timer, failed = false, storage = true, leaving = false;
  let question, connection, limit = 100;
  const itemKey = seq => key + "." + run + "." + seq;
  function restore() {
    try {
      const state = JSON.parse(sessionStorage.getItem(key));
      if (state && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(state.run)) {
        run = state.run;
        events = Array.from({length:state.count}, (_, i) => JSON.parse(sessionStorage.getItem(itemKey(i+1))));
        if (events.every((e, i) => e?.seq === i+1)) {
          ack = state.ack;
          page = (events.at(-1)?.page ?? 0) + 1;
          return;
        }
      }
    } catch { storage = false; }
    run = crypto.randomUUID();
    events = [];
    ack = 0;
    page = 1;
  }
  function persist(entry) {
    if (!storage || leaving) return;
    try {
      if (entry) sessionStorage.setItem(itemKey(entry.seq), JSON.stringify(entry));
      sessionStorage.setItem(key, JSON.stringify({run, ack, count:events.length}));
    } catch { storage = false; }
  }

  function updateStatus() {
    if ($("#total")) $("#total").textContent = events.length;
    sync.textContent = !storage ? t("Sin continuidad al recargar", "History unavailable on reload")
      : failed ? t("Guardado pendiente · reintentando", "Save pending · retrying")
      : ack < events.length ? t("Guardando…", "Saving…") : t("Guardado en este equipo", "Saved on this device");
    sync.classList.toggle("warning", failed || !storage);
  }

  function schedule(delay = 120) {
    if (!timer && !pending && ack < events.length && !leaving)
      timer = setTimeout(flush, delay);
  }
  function flush() {
    clearTimeout(timer);
    timer = null;
    if (pending) return pending;
    if (!standalone || ack === events.length) return Promise.resolve(true);
    const batch = events.slice(ack, ack + 48);
    pending = fetch("/diagnostics", {
      method:"POST", headers:{"Content-Type":"application/json"}, keepalive:true,
      body:JSON.stringify({run, events:batch}), signal:AbortSignal.timeout(8000)
    }).then(response => {
      if (!response.ok) throw new Error();
      ack = batch.at(-1).seq;
      persist();
      failed = false;
      return true;
    }).catch(() => {
      failed = true;
      return false;
    }).finally(() => {
      pending = null;
      updateStatus();
      schedule(failed ? 3000 : 0);
    });
    return pending;
  }

  // Lista cerrada en ambos extremos. Nada de valores de campos, mensajes, URL ni errores en texto libre.
  function record(kind, fields = {}) {
    if (leaving || !schema.events.includes(kind)) return;
    const entry = {seq:events.length+1, at:new Date().toISOString(), page, locale, role, kind};
    if (fields.from === "sdk" || fields.from === "host") entry.from = fields.from;
    for (const name of ["action","target","status","error"]) {
      const values = schema[name === "status" ? "statuses" : name+"s"];
      if (values.includes(fields[name])) entry[name] = fields[name];
    }
    if (fields.error && !entry.error) entry.error = "Unknown";
    if (Number.isFinite(fields.ms)) entry.ms = Math.max(0, Math.round(fields.ms));
    if (Number.isInteger(fields.http) && fields.http >= 100 && fields.http <= 599) entry.http = fields.http;
    events.push(entry);
    if (!standalone) ack = events.length;
    persist(entry);
    updateStatus();
    if (dialog.open) render();
    schedule();
  }

  function begin() {
    restore();
    $("#run-id").textContent = t("Prueba ", "Test ") + run.slice(0, 8);
    if (!events.length) record("test.start");
    record("page.open");
  }
  begin();
  window.addEventListener("pagehide", () => {
    if (leaving) return;
    record("page.leave");
    leaving = true;
    clearTimeout(timer);
    timer = null;
    if (!standalone) return;
    // Incluir también los eventos que llegaron mientras se escribía el último lote.
    // La siguiente página vuelve a enviar los que quedaron sin confirmar.
    const body = JSON.stringify({run, events:events.slice(ack, ack + 64)});
    navigator.sendBeacon("/diagnostics", new Blob([body], {type:"application/json"}));
  });
  window.addEventListener("pageshow", event => {
    if (event.persisted) {
      leaving = false;
      begin();
      render();
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) void flush(); });
  window.addEventListener("error", () => record("app.error"));
  window.addEventListener("unhandledrejection", () => record("app.rejection"));
  document.addEventListener("live:activity", e => {
    if (e.detail === "channel.connecting") connection = performance.now();
    record(e.detail, e.detail === "channel.failed" ? {ms:elapsed(connection)} : {});
  });
  document.addEventListener("live:closed", () => {
    record(connection == null ? "channel.closed" : "channel.failed");
    connection = question = undefined;
  });
  document.addEventListener("live:message", ({detail:e}) => {
    const data = {...e, from:e.outgoing ? "sdk" : "host"};
    if (e.type === "sessionStart") connection ??= performance.now();
    if (e.type === "sessionReady") {
      data.ms = elapsed(connection);
      connection = undefined;
    }
    if (e.type === "userMessage") question = performance.now();
    if (e.type === "agentCommand" && question != null) {
      data.ms = elapsed(question);
      question = undefined;
    }
    record(e.type, data);
  });
  document.addEventListener("click", e => {
    const id = e.target.closest("button")?.id;
    if (!id) return;
    const suggestion = {"suggest-add":"create", "suggest-find":"search", "suggest-star":"stars", "suggest-funnel":"customers"}[id];
    if (suggestion) record("ui.suggestion", {target:suggestion});
    else if (["all","customers","leads","stars","client","lead"].includes(id)) record("ui.filter", {target:id});
    else if (["create","save","cancel","stop","tasks"].includes(id)) record("ui."+id);
    else if (id.startsWith("star-")) record("ui.star");
    else if (id.startsWith("edit-")) record("ui.edit");
  }, true);
  document.addEventListener("change", e => {
    if (["name","email","company","search"].includes(e.target.id)) record("ui.change", {target:e.target.id});
    if (e.target.id === "email" && !$("#save")) record("form.invalid");
  }, true);

  const problem = e => e.error !== "UserInterrupted" &&
    (e.error || /failed|invalid|unavailable|denied|error|rejection|timedout|rejected|exhausted|offline/i.test(e.kind+" "+e.status));
  const filters = [
    [t("Toda la actividad", "All activity"), () => true],
    [t("Guía y aplicación", "Guide and app"), e => !e.from && !/^(voice|mic|dictation)\./.test(e.kind)],
    [t("Protocolo", "Protocol"), e => e.from],
    [t("Voz y dictado", "Audio and dictation"), e => /^(voice|mic|dictation)\./.test(e.kind)],
    [t("Incidencias", "Issues"), problem]
  ];
  for (const [label] of filters) group.add(new Option(label));
  group.ariaLabel = t("Filtrar actividad", "Filter activity");
  group.onchange = () => { limit = 100; render(); list.scrollTop = 0; };
  $("#dialog-title").textContent = t("Diagnóstico de la prueba", "Test diagnostics");
  $("#legend").textContent = t("Historial de esta pestaña, del evento más reciente al primero. Sin textos ni grabaciones.",
    "History for this tab, newest first. No message content or recordings.");
  $("#older").textContent = t("Mostrar anteriores", "Show earlier events");
  $("#older").onclick = () => { limit += 100; render(); };
  $("#export").textContent = t("Descargar JSON", "Download JSON");
  $("#export").onclick = () => {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify({run, events}, null, 2)], {type:"application/json"}));
    link.download = "sematrail-" + run + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  };
  $("#new-test").textContent = t("Nueva prueba", "New test");
  $("#new-test").onclick = async () => {
    if (!confirm(!standalone ? t("Se borrará el historial de esta prueba y se reiniciarán los contactos. ¿Continuar?",
      "Clear this test history and reset contacts?") : t("Se archivará la prueba actual y se reiniciarán los contactos. ¿Continuar?",
      "Archive this test and reset the contacts?"))) return;
    const button = $("#new-test");
    button.disabled = true;
    if (events.at(-1)?.kind !== "test.end") record("test.end");
    while (ack < events.length) {
      if (!await flush()) { button.disabled = false; return; }
    }
    leaving = true;
    try {
      sessionStorage.removeItem(key);
      for (const e of events) sessionStorage.removeItem(itemKey(e.seq));
    } catch { /* La pestaña funciona también sin almacenamiento. */ }
    location.reload();
  };

  function render() {
    const matches = events.filter(filters[group.selectedIndex][1]);
    const fragment = document.createDocumentFragment();
    for (const e of matches.slice(-limit).reverse()) {
      const item = document.createElement("li"), meta = document.createElement("small");
      meta.textContent = "#" + e.seq + " · " + new Date(e.at).toLocaleTimeString(locale, {hour12:false})
        + " · " + e.locale.slice(0,2).toUpperCase() + " · " + (e.role === "reader" ? t("Lector","Reader") : "Editor");
      const source = document.createElement("span"), code = document.createElement("code");
      source.textContent = e.from === "sdk" ? "SDK → Host" : e.from === "host" ? "Host → SDK" : t("Aplicación", "App");
      code.textContent = e.kind;
      if (problem(e)) item.classList.add("problem");
      item.append(meta, source, code, [e.action, e.target, e.status, e.error, e.http && "HTTP " + e.http,
        e.ms != null ? e.ms + " ms" : ""].filter(Boolean).join(" · "));
      fragment.append(item);
    }
    list.replaceChildren(fragment);
    if (!matches.length) list.textContent = t("Sin eventos en esta categoría.", "No events in this category.");
    $("#older").hidden = matches.length <= limit;
  }
  return {record, render, updateStatus};
}
