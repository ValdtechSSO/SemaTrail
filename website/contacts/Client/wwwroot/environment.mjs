// Only the standalone development host accepts audio and diagnostic batches.
const root = new URL(".", import.meta.url);
export const standalone = root.pathname === "/" && ["localhost", "127.0.0.1", "[::1]"].includes(root.hostname);
