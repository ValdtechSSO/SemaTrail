// Un solo modelo y una sola grabación por worker. La página lo termina al obtener el borrador.
let api, model, language;
const decoder = new TextDecoder("utf-8", { fatal: true });

function read(pointer) {
  const bytes = new Uint8Array(api.memory.buffer);
  const end = bytes.indexOf(0, pointer);
  if (!pointer || end < 0) throw Error("invalid response");
  return decoder.decode(bytes.subarray(pointer, end));
}

function usingBuffer(value, use) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value + "\0") : value;
  const pointer = api.tinyasr_alloc(bytes.byteLength);
  if (!pointer) throw Error("allocation");
  try {
    new Uint8Array(api.memory.buffer, pointer, bytes.byteLength).set(bytes);
    return use(pointer, bytes.byteLength);
  } finally {
    api.tinyasr_dealloc(pointer, bytes.byteLength);
  }
}

function checked(create) {
  return usingBuffer(new Uint8Array(512), (error, length) => {
    const handle = create(error, length);
    if (!handle) throw Error("unavailable");
    return handle;
  });
}

async function unpack(buffer) {
  const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function load({ files, lang }) {
  const [wasm, vad, weights] = files;
  const result = await WebAssembly.instantiate(wasm, { env: { now: () => performance.now() / 1000 } });
  api = result.instance.exports;
  if (api.tinyasr_version() !== 10) throw Error("version");
  language = lang;
  const voice = await unpack(vad);
  const data = await unpack(weights);
  model = usingBuffer(data, (p, size) => usingBuffer(voice, (v, n) =>
    checked((err, len) => api.tinyasr_load(p, size, v, n, err, len))));
}

function recognize({ pcm, terms }) {
  const file = usingBuffer(language, lang => checked((err, len) =>
    api.tinyasr_file_new(model, lang, 4, err, len)));
  try {
    if (terms.length) usingBuffer(terms.join("\n"), p => api.tinyasr_file_set_context(file, 0, p, 0, 0));
    let draft = "";
    function drain() {
      let pointer;
      while ((pointer = api.tinyasr_file_next(file))) {
        for (const word of JSON.parse(read(pointer))) {
          if (typeof word.text !== "string") throw Error("invalid response");
          draft += (word.join ? "" : " ") + word.text;
        }
      }
    }
    const bytes = new Uint8Array(pcm);
    // Cinco segundos de audio float32 mono a 16 kHz.
    for (let i = 0; i < bytes.length; i += 320000) {
      usingBuffer(bytes.subarray(i, i + 320000), (p, n) => api.tinyasr_file_push(file, p, n / 4));
      drain();
    }
    api.tinyasr_file_finish(file);
    drain();
    return draft.trim();
  } finally {
    api.tinyasr_file_free(file);
  }
}

self.onmessage = async ({ data }) => {
  try {
    if (data.files) {
      await load(data);
      self.postMessage({ ready: true });
    } else {
      self.postMessage({ draft: recognize(data) });
    }
  } catch {
    // No exponer detalles del motor ni fragmentos de audio.
    self.postMessage({ error: true });
  }
};
