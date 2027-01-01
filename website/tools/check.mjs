import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source = path => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

const sdk = "https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK";
const tag = "v0.1.0-preview.4";
function checkSdk(html, path) {
  for (const url of [sdk, sdk + "/releases/tag/" + tag]) {
    assert.ok(html.includes('href="' + url + '"'), path + " " + url);
  }
  assert.ok(html.includes(tag), path);
}

const root = new URL(process.argv[2] ?? "http://127.0.0.1:8080");
const get = async (path, status = 200) => {
  const response = await fetch(new URL(path, root), {redirect:"manual", signal:AbortSignal.timeout(15000)});
  assert.equal(response.status, status, path);
  return response;
};

const sitemap = await (await get("/sitemap.xml")).text();
const paths = new Set([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => new URL(m[1]).pathname));
assert.equal(paths.size, 36);
const sample = await get("/implementations/GuideHost.cs");
assert.match(sample.headers.get("content-disposition"),/attachment; filename=GuideHost.cs/);
assert.equal(await sample.text(), source("website/Guides/GuideHost.cs"));
const download = "/downloads/SemaTrail.Contacts.zip";
const digest = createHash("sha256").update(new Uint8Array(await (await get(download)).arrayBuffer())).digest("hex");
assert.equal(await (await get(download + ".sha256")).text(), digest + "  SemaTrail.Contacts.zip\n");
assert.equal(await (await get("/downloads/contacts.json")).text(), source("website/contacts/StudioBridge/projects/contacts.json"));
const pages = new Map(), schemas = new Set();
for (const path of paths) {
  const response = await get(path);
  const html = await response.text();
  assert.ok(html.includes('<html lang="' + (path.startsWith("/es/") ? "es" : "en") + '"'), path);
  assert.match(html, /<h1[ >]/, path);
  const lang = path.startsWith("/es/") ? "es" : "en";
  assert.ok(html.includes('href="/live/?lang=' + lang + '"'), path);
  assert.match(html, /id="main"/, path);
  assert.ok(html.includes('rel="canonical" href="https://sematrail.com' + path + '"'), path);
  assert.match(html, /src="\/app.mjs"/, path);
  assert.match(response.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/, path);
  assert.ok(html.includes('© Valdtech · SemaTrail 0.7.0'), path);
  assert.doesNotMatch(html, /0\.3\.0|\/(?:tree|blob)\/0\.7\.0\//, path);
  const footer = html.split("<footer>")[1]?.split("</footer>")[0] ?? "";
  checkSdk(footer, path + " footer");
  for (const [repo, label] of [
    ["ValdtechSSO/DnetNetWasmUI", lang === "es" ? "Controles DnetNetWasmUI" : "DnetNetWasmUI controls"],
    ["matengo/NetWasm.UI", lang === "es" ? "Framework NetWasm.UI" : "NetWasm.UI framework"],
    ["zion-sati/NetWasm", lang === "es" ? "Compilador NetWasm" : "NetWasm compiler"]
  ]) {
    assert.ok(footer.includes(`href="https://github.com/${repo}">${label}`), path + " footer " + label);
  }
  pages.set(path,html);
}
for (const prefix of ["/", "/es/"]) {
  for (const route of ["docs", "spec", "integration"]) {
    const article = pages.get(prefix + route);
    for (const capability of ["stateOnQuestion", "stateAfterWait", "executeSequence"]) {
      assert.ok(article.includes(capability), prefix + route + " " + capability);
    }
  }
  assert.ok(pages.get(prefix + "runtime").includes("commandAcknowledged"));
  assert.ok(pages.get(prefix + "packages").includes("npm run pack:local"));
  assert.ok(pages.get(prefix + "websocket").includes("sematrail.consumer.v1"));
  assert.ok(pages.get(prefix + "schemas").includes("surface.schema.json"));
  for (const route of ["", "docs", "implementations"]) {
    checkSdk(pages.get(prefix + route).split("<footer>")[0], prefix + route);
  }
  const guide = pages.get(prefix + "implementations");
  const lang = prefix === "/" ? "en" : "es";
  const journeys = pages.get(prefix).split('class="actions journeys"')[1]?.split("</div>")[0] ?? "";
  for (const href of ["/live/?lang=" + lang, prefix + "implementations", prefix + "implementations#studio", prefix + "community"])
    assert.ok(journeys.includes('href="' + href + '"'), prefix + href);
  for (const token of [download, download + ".sha256", "/downloads/contacts.json", 'class="exchange"',
     'id="studio"', 'href="/live/?lang=' + lang + '"', 'BlgGrid', 'DnetFloatingPanel', "SemaTrail.NetWasm-0.1.0-preview.4.zip", "SemaTrail.Studio-portable-0.1.0-preview.1.zip"])
    assert.ok(guide.includes(token), prefix + token);
  for (const [,file,line] of guide.matchAll(/SemaTrail\/blob\/main\/website\/contacts\/([\w./-]+)(?:#L(\d+))?/g)) {
    const body = source("website/contacts/" + file);
    if (line) assert.ok(body.split("\n")[Number(line)-1]?.trim(), file + " " + line);
  }
  assert.ok(guide.includes("git clone --branch " + tag + " --depth 1 " + sdk + ".git"));
  assert.ok(guide.includes("tools/bootstrap.sh full"));
  assert.doesNotMatch(guide, /cd \.\.\/DnetInteractiveAssistance\s/);
  assert.ok(pages.get(prefix).includes('href="' + prefix + 'implementations"'));
  for (const token of ["GuideHost.cs", "SemaTrail.Contracts", "@sematrail/core", "FunctionalMap", "RunSurfaceAsync",
    "sessionStart","commandResult","sematrail.consumer.v1","IA_NARRATION","IA_DICTATION",
    'class="blueprint"', 'class="build-path"', 'class="trace"', 'src="/implementations/guide.mjs"']) {
    assert.ok(guide.includes(token), prefix + "implementations " + token);
  }
  const diagram = guide.match(/<figure class="blueprint">([\s\S]*?)<\/figure>/)?.[1];
  assert.ok(diagram, prefix + "architecture");
  const es = prefix === "/es/";
  const ui = es ? "Tu aplicación" : "Your app";
  const api = es ? "API del producto" : "Product API";
  const consumer = es ? "Agente externo" : "External agent";
  for (const [from, to, reply] of [
    ["Functional Map", "Studio"], ["Studio", "PostgreSQL"], ["Functional Map", "Host SDK"],
    ["PostgreSQL", "Host SDK"], [ui, "Host SDK", true], ["Host SDK", "ProcedureAgent", true],
    ["Host SDK", api, true], ["Host SDK", consumer, true], [ui, es ? "Voz y dictado" : "Narration &amp; dictation", true],
    ["Studio", "TTS", true], [es ? "Reproductor" : "Player", "/voice", true],
    [es ? "Dictado" : "Dictation", "/dictation", true], [es ? "Formulario" : "Form", api, true]
  ]) {
    assert.ok(diagram.includes(from + " → " + to), prefix + from + " → " + to);
    if (reply) assert.ok(diagram.includes(to + " → " + from), prefix + to + " → " + from);
  }
  assert.equal(guide.match(/<h2 id=/g)?.length, 12);
  assert.doesNotMatch(guide, /:::(trace|pipeline|sample|exchange)/);
  assert.ok(!pages.get(prefix).includes("/implementations/guide.mjs"));
  const page = pages.get(prefix + "flow");
  assert.ok(pages.get(prefix).includes('href="' + prefix + 'flow"'));
  assert.ok(page.includes('src="/flow/flow.mjs"'));
  assert.ok(page.includes("0.7.0") && !page.includes("noindex"));
  assert.ok(!pages.get(prefix).includes('/flow/flow.mjs'));
}
for (const [path,html] of pages) {
  for (const [,href] of html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)) {
    const target = new URL(href, new URL(path, root));
    if (target.origin !== root.origin) continue;
    if ([download, download + ".sha256", "/downloads/contacts.json"].includes(target.pathname)) continue;
    if (target.pathname === "/implementations/GuideHost.cs" || target.pathname === "/live/") continue;
    if (target.pathname.endsWith(".schema.json")) {
      schemas.add(target.pathname);
      continue;
    }
    const body = pages.get(target.pathname);
    assert.ok(body, path + " -> " + href);
    if (target.hash) assert.ok(body.includes('id="' + decodeURIComponent(target.hash.slice(1)) + '"'),path + " -> " + href);
  }
}
assert.equal(schemas.size, 7);
for (const schema of schemas) {
  assert.ok(schema.startsWith("/schemas/0.7.0/"), schema);
  assert.equal(await (await get(schema)).text(), source(schema.slice(1)), schema);
  if (!schema.endsWith("/surface.schema.json")) {
    const archived = schema.replace("/0.7.0/", "/0.3.0/");
    assert.equal(await (await get(archived)).text(), source("website/Reference" + archived), archived);
  }
}
for (const asset of ["/site.css","/implementations/guide.css","/implementations/guide.mjs","/play.svg","/flow/flow.css","/flow/flow.mjs","/flow/messages.mjs","/app.mjs","/browser/SemaTrail.Web.mjs","/browser/SemaTrail.Web.wasm","/robots.txt","/healthz"]) {
  const response = await get(asset);
  assert.ok((await response.arrayBuffer()).byteLength > 0);
  // ETags come from the file date and size. A fixed archive date lets browsers keep files from an older release.
  const modified = response.headers.get("last-modified");
  assert.ok(!modified || new Date(modified).getUTCFullYear() > 2000, asset + " has a fixed file date");
}
await get("/missing-page",404);
await get("/.well-known/acme-challenge/not-a-real-token",404);
console.log("Passed SSR, navigation, anchors, assets, 7 current schemas, 6 archived schemas and error paths on " + pages.size + " pages.");
