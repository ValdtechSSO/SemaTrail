// Recursos públicos alojados por la aplicación. Solo se guardan los bytes verificados de estos ficheros.
const engine = ["tinyasr.wasm", 885977, "feaf674f85b66ff80243397f3c10f103d5eef92ffae277490601ea45af2eb0e7"];
const vad = ["silero_vad.onnx.gz", 1936861, "4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13"];
const models = {
  es: ["en-es-it-pt.tzf.gz", 32201841, "7f2dcfcf16abd076769291aff538afa48ae08697c1ec69b90c7b9896f28b2e20"],
  en: ["en-ru-uk.tzf.gz", 33400935, "5215d4e6c90b9c119f1267862d83833ba5b6ea9c28c5df4ebefe4265e26f2f53"]
};

function supported() {
  return isSecureContext && !!globalThis.Worker && !!globalThis.WebAssembly && !!globalThis.OfflineAudioContext &&
    !!globalThis.DecompressionStream && !!globalThis.crypto?.subtle && typeof AbortSignal.any === "function" &&
    typeof AbortSignal.timeout === "function" && new URL(import.meta.url).origin === location.origin;
}

function ask({ language, bytes }) {
  const mb = Math.ceil(bytes / 1000000);
  return window.confirm(language === "es"
    ? `¿Descargar hasta ${mb} MB para dictar en español en este dispositivo? El audio se procesa aquí.`
    : `Download up to ${mb} MB for English dictation on this device? Audio is processed here.`);
}

async function verified(response, [, size, hash], signal) {
  if (!response || response.status !== 200 || !response.body) return null;
  const bytes = new Uint8Array(size);
  const reader = response.body.getReader();
  let offset = 0;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      if (offset + value.length > size) return null;
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (offset !== size) return null;
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, b => b.toString(16).padStart(2, "0")).join("") === hash ? bytes.buffer : null;
}

async function resources(base, language, confirmDownload, signal) {
  let cache;
  try { cache = await caches.open("interactiveassistance.tinyasr.v10"); } catch { /* caché opcional */ }
  const assets = [engine, vad, models[language]].map(spec => ({ spec, url: new URL(spec[0], base).href }));
  for (const asset of assets) {
    signal.throwIfAborted();
    if (cache) {
      const existing = await cache.match(asset.url).catch(() => null);
      asset.buffer = await verified(existing, asset.spec, signal);
      if (existing && !asset.buffer) await cache.delete(asset.url).catch(() => {});
    }
  }
  const missing = assets.filter(a => !a.buffer);
  signal.throwIfAborted();
  const bytes = missing.reduce((sum, a) => sum + a.spec[1], 0);
  if (bytes && await confirmDownload({ language, bytes, signal }) !== true) return null;
  for (const asset of missing) {
    signal.throwIfAborted();
    const response = await fetch(asset.url, { mode: "same-origin", credentials: "omit", redirect: "error",
      referrerPolicy: "no-referrer", cache: "no-store", signal });
    asset.buffer = await verified(response, asset.spec, signal);
    if (!asset.buffer) throw Error("invalid asset");
    signal.throwIfAborted();
    if (cache) await cache.put(asset.url, new Response(asset.buffer)).catch(() => {});
  }
  return assets.map(a => a.buffer);
}

function exchange(worker, data, transfers, signal) {
  return new Promise((resolve, reject) => {
    const fail = () => reject(Error("unavailable"));
    signal.throwIfAborted();
    signal.addEventListener("abort", fail, { once: true });
    worker.onerror = worker.onmessageerror = fail;
    worker.onmessage = event => {
      signal.removeEventListener("abort", fail);
      if (event.data?.error) fail();
      else resolve(event.data);
    };
    worker.postMessage(data, transfers);
  });
}

// El llamante debe abortar la señal al abandonar el intento, incluso mientras espera al micrófono.
export function createTinyAsr({ baseUrl = "/tinyasr/", terms = {}, confirmDownload = ask } = {}) {
  const base = new URL(baseUrl, location.href);
  if (base.origin !== location.origin || base.username || base.password || base.search || base.hash ||
      !base.pathname.endsWith("/") || typeof confirmDownload !== "function") throw Error("invalid configuration");
  const vocabulary = {};
  for (const lang of Object.keys(models)) {
    const words = terms[lang] ?? [];
    if (!Array.isArray(words) || words.length > 64 || words.some(w =>
        typeof w !== "string" || !w.trim() || w.length > 80 || /[<>\x00-\x1f]/.test(w) || !w.isWellFormed()))
      throw Error("invalid vocabulary");
    vocabulary[lang] = [...new Set(words)];
  }

  async function prepare(locale, signal) {
    const lang = locale.split("-")[0].toLowerCase();
    if (!supported() || !Object.hasOwn(models, lang) || !(signal instanceof AbortSignal)) return null;
    const loading = AbortSignal.any([signal, AbortSignal.timeout(120000)]);
    const files = await resources(base, lang, confirmDownload, loading);
    loading.throwIfAborted();
    if (!files) return null;
    const worker = new Worker(new URL("./tinyasr-worker.mjs", import.meta.url), { type: "module" });
    let used = false;
    function close() {
      used = true;
      signal.removeEventListener("abort", close);
      worker.terminate();
    }
    signal.addEventListener("abort", close, { once: true });
    try {
      const reply = await exchange(worker, { files, lang }, files, loading);
      loading.throwIfAborted();
      if (!reply?.ready) throw Error("unavailable");
    } catch (error) {
      close();
      throw error;
    }
    async function transcribe(bytes) {
      if (used) throw Error("expired");
      used = true;
      try {
        if (!bytes?.byteLength || bytes.byteLength >= 2097152) throw Error("invalid clip");
        const decoding = AbortSignal.any([signal, AbortSignal.timeout(40000)]);
        const decoder = new OfflineAudioContext(1, 1, 16000);
        const clip = await decoder.decodeAudioData(new Uint8Array(bytes).buffer);
        decoding.throwIfAborted();
        if (!clip.length || clip.duration > 30 || clip.numberOfChannels > 2) throw Error("invalid clip");
        const pcm = clip.getChannelData(0).slice();
        if (clip.numberOfChannels === 2) {
          const second = clip.getChannelData(1);
          for (let i = 0; i < pcm.length; i++) pcm[i] = (pcm[i] + second[i]) / 2;
        }
        const reply = await exchange(worker, { pcm: pcm.buffer, terms: vocabulary[lang] }, [pcm.buffer], decoding);
        decoding.throwIfAborted();
        if (typeof reply?.draft !== "string") throw Error("invalid draft");
        return reply.draft;
      } finally { close(); }
    }
    return { transcribe };
  }
  return Object.freeze({ kind: "tinyasr", supported, prepare });
}
