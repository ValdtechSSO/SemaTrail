// Dictado del widget oficial. El SDK graba, muestra el borrador y pide confirmación. TinyASR transcribe en el dispositivo.
export function installDictation(appId, t, record) {
  const provider = {
    kind: "tinyasr",
    supported: () => !!globalThis.Worker && !!globalThis.WebAssembly && !!globalThis.OfflineAudioContext &&
      !!globalThis.DecompressionStream,
    async prepare(locale, signal) {
      const start = performance.now();
      const ms = () => ({ms:performance.now() - start});
      let settled = false;
      signal.addEventListener("abort", () => { if (!settled) record("dictation.cancel"); }, {once:true});
      record("dictation.prepare");
      try {
        // El motor solo se descarga al pulsar el micrófono.
        const { createTinyAsr } = await import("./tinyasr/tinyasr.mjs");
        const session = await createTinyAsr({
          baseUrl: new URL("./tinyasr/", import.meta.url),
          terms: {es:["Contacto", "Clientes", "Favoritos"], en:["Contact", "Customers", "Favorites"]},
          confirmDownload({bytes}) {
            const size = new Intl.NumberFormat(locale, {maximumFractionDigits:1}).format(bytes / 1e6);
            const accepted = confirm(t(`¿Descargar TinyASR en español (≈ ${size} MB)? El audio se procesa en este dispositivo.`,
              `Download TinyASR for English (≈ ${size} MB)? Audio is processed on this device.`));
            if (accepted) record("dictation.download");
            return accepted;
          }
        }).prepare(locale, signal);
        if (!session) {
          settled = true;
          record("dictation.unavailable");
          return null;
        }
        record("dictation.ready", ms());
        return {
          async transcribe(bytes) {
            settled = true;
            record("dictation.request");
            try {
              const draft = await session.transcribe(bytes);
              record(draft.trim() ? "dictation.draft" : "dictation.empty");
              return draft;
            } catch (error) { record("dictation.error"); throw error; }
          }
        };
      } catch (error) {
        if (!signal.aborted) record("dictation.error", ms());
        throw error;
      }
    }
  };
  globalThis[Symbol.for("interactiveassistance.dictation")] = {appId, appVersion:"1", provider};
}
