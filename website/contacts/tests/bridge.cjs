// Usage: node tests/bridge.cjs <publish directory> <Studio portable> [--postgres]
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");
const { randomBytes, createHash } = require("node:crypto");
const { createServer } = require("node:net");
const { setTimeout: delay } = require("node:timers/promises");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const [host, studio] = process.argv.slice(2).map(p=>path.resolve(p));
const postgres = process.argv.includes("--postgres");
const tmp = fs.mkdtempSync(path.join(require("node:os").tmpdir(),"studio-guide-"));
const children = new Set();
const env = { HOME:process.env.HOME, PATH:process.env.PATH, DOTNET_NOLOGO:"1", Logging__LogLevel__Default:"Warning" };
const apps = ["contacts","projects"];
let browser, db, server;

async function address() {
  const net = createServer().listen(0,"127.0.0.1");
  await once(net,"listening");
  const url = "http://127.0.0.1:" + net.address().port;
  await new Promise(resolve=>net.close(resolve));
  return url;
}
function docker(...args) {
  const result = spawnSync("docker",args,{encoding:"utf8",env:{...process.env,POSTGRES_PASSWORD:dbKey}});
  assert.equal(result.status,0,result.stderr);
  return result.stdout.trim();
}
const dbKey = randomBytes(20).toString("hex");
async function stop(child) {
  if (!children.has(child)) return;
  const closed = once(child,"exit");
  child.kill();
  await closed;
}
async function start(dir,dll,url,settings,probe) {
  const local = dll === "Studio.Server.dll" && !postgres;
  const args = local ? [dll,"--local",settings.StudioRoot,"empty",new URL(url).port] : [dll];
  const child = spawn("dotnet",args,{cwd:dir,env:{...env,...settings,ASPNETCORE_URLS:url}});
  children.add(child);
  child.once("exit",()=>children.delete(child));
  child.logs = "";
  for (const stream of [child.stdout,child.stderr]) stream.on("data",b=>child.logs+=b);
  for (let i=0;i<150 && children.has(child);i++) {
    try { if ((await fetch(url+probe)).status < 500) return child; } catch {}
    await delay(100);
  }
  throw Error(dll+" failed to start");
}
let key = randomBytes(16).toString("hex"), adapter = randomBytes(16).toString("hex");
const state = path.join(tmp,"state");
const settings = {StudioRoot:path.join(tmp,"studio"),Samples:"false"};
for (const [i,name,password,role] of [[0,"editor",key,"admin"],[1,"bridge",adapter,"adapter"]]) {
  const prefix="Users__"+i+"__";
  for (const [k,v] of Object.entries({Name:name,Password:password,Tenant:"demo",Apps__0:"*",Roles__0:role}))
    settings[prefix+k]=v;
}
let url;
async function api(route,body,failed=false) {
  const res = await fetch(url+"/api"+route,{method:body?"POST":"GET",headers:{
    Authorization:"Basic "+Buffer.from("editor:"+key).toString("base64"),"X-Studio":"1","Content-Type":"application/json"
  },body:body && JSON.stringify(body)});
  if (failed) { assert([403,409,422].includes(res.status)); return; }
  const text = await res.text();
  assert(res.ok,route+" "+res.status+" "+text.slice(0,450));
  return text && JSON.parse(text);
}
function options(app,useAdapter) {
  return {TRAIL_STATE:state,TRAIL_APP:app,STUDIO_URL:url,STUDIO_USER:useAdapter?"bridge":"editor",STUDIO_PASSWORD:useAdapter?adapter:key};
}
function cli(app,cmd,id,extra={},failure) {
  const res = spawnSync("dotnet",["Reference.dll",cmd,...(id?[id]:[])],
    {encoding:"utf8",cwd:host,env:{...env,...options(app,cmd==="verify"),...extra}});
  if (failure) { assert.equal(res.status,1); assert.match(res.stderr,failure); }
  else assert.equal(res.status,0,cmd+" "+res.stderr);
  return res.stdout.trim();
}
const edit = async (app,op,value,other={})=>{
  const route="/"+app;
  return api(route,{op,version:(await api(route)).version,value,...other});
};
const candidate = async app=>(await edit(app,"candidate","text",{note:"Prueba sin audio"})).candidate;
async function modify(app) {
  for (const [locale,value] of [["es-ES","Abre la ficha de prueba con el botón Nuevo."],["en-US","Open the test form with the New button."]])
    await edit(app,"text",value,{task:"create",step:"create",locale,field:"explain"});
  await edit(app,"move","1",{task:"create",step:app==="contacts"?"email":"code",locale:"es-ES"});
}
async function launch(app,shared=false) {
  const origin=await address();
  const child = await start(host,"Reference.dll",origin,
    shared?{...options(app,true),TRAIL_SHARED:"1"}:{TRAIL_STATE:state,TRAIL_APP:app},"/live/");
  return {origin,child,app};
}
async function open(site,lang="es",reader=false) {
  const page=await browser.newPage({reducedMotion:"reduce"});
  page.setDefaultTimeout(7500);
  page.on("pageerror",e=>console.error(e.message));
  page.on("console",m=>{ if(m.type()==="error") console.error(m.text().slice(0,200)); });
  await page.goto(site.origin+"/live/?widget=0&lang="+lang+(reader?"&role=reader":""));
  await page.waitForSelector("#connection.ready");
  assert.equal(await page.locator("#mic, #voice").count(),0);
  return {page,lang,app:site.app};
}
async function check({page,lang,app},changed,reader=false) {
  const guide=require("../StudioBridge/projects/"+app+".json").languages[lang==="es"?0:1].guide;
  const task=guide.tasks[0];
  await page.fill("#question",task.aliases.find(x=>x.startsWith(lang==="es"?"cómo creo":"how do I")));
  await page.click("#send");
  if (reader) {
    await page.locator(".agent").filter({hasText:"permission"}).last().waitFor();
    assert.equal(await page.locator("#create").count(),0);
  } else {
    const expected=changed?(lang==="es"?"Abre la ficha de prueba":"Open the test form"):task.steps[0].explain;
    await page.locator(".agent").filter({hasText:expected}).last().waitFor();
    await page.click("#create[data-ia-target]");
    const first=task.steps[changed?2:1].id;
    await page.waitForSelector("#"+first+"[data-ia-target]");
    assert(await page.isVisible("#name"));
    assert(await page.isVisible(app==="contacts"?"#email":"#code"));
    assert.equal(await page.locator("#save").count(),0);
  }
  await page.close();
}
async function run(app) {
  const source=require("../StudioBridge/projects/"+app+".json");
  await api("",source);
  await api("",{schema:1,features:[]},true);
  const a=await candidate(app);
  assert.equal((await api("/"+app)).capability,postgres?"runtime":"export");
  cli(app,"stage",a);
  cli(app,"stage",a,{TRAIL_TENANT:"another"},/Organización/);
  cli(app,"select",a);
  const site=await launch(app);
  await check(await open(site),false);
  if(postgres) {
    await api("/"+app,{op:"publish",value:a,version:(await api("/"+app)).version},true);
    cli(app,"verify",a);
    await edit(app,"publish",a);
  }
  const live=postgres?await launch(app,true):site;
  const before=await open(live);
  await modify(app);
  const b=await candidate(app);
  cli(app,"stage",b);
  cli(app,"verify",b,{},/Edición sin comprobar/);
  cli(app,"select",b);
  await check(await open(site,"en"),true);
  if(postgres) {
    await check(await open(live),false);
    cli(app,"verify",b);
    await edit(app,"publish",b);
  }
  await check(before,false);
  await check(await open(live,"en",true),true,true);
  const during=await open(live,"en");
  await check(await open(live),true);
  const folder=path.join(state,"demo",app,"1");
  const broken="a".repeat(32);
  for(const [field,value,reason] of [["app","other",/Aplicación/],["build","2",/Compilación/],["revision","other",/Compilación/],["surface","wrong",/Controles/],["tenant","other",/Organización/],["hash","bad",/Integridad/],
      ["target","other",/Controles/],["policy","other",/Permiso/],["order","invalid",/Secuencia/]]) {
    const d=JSON.parse(fs.readFileSync(path.join(folder,a+".json")));
    d.release.id=broken;
    if(field==="tenant") d.tenant=value;
    else if(field==="surface") d.release.languages[1].controls=value;
    else if(field==="hash") d.maps["en-US"]+=value;
    else if (["target","policy","order"].includes(field)) {
      // Re-hashing a structurally valid but incompatible map must not grant access.
      const doc=JSON.parse(d.maps["en-US"]);
      const feature=doc.features.find(x=>x.feature.id==="create").feature;
      if(field==="target") doc.build.fingerprint="0".repeat(64);
      if(field==="policy") feature.requiredCapability=value;
      if(field==="order") feature.steps.reverse();
      d.maps["en-US"]=JSON.stringify(doc);
      d.release.languages.find(l=>l.locale==="en-US").map=createHash("sha256").update(d.maps["en-US"]).digest("hex");
    } else d.release[field]=value;
    fs.writeFileSync(path.join(folder,broken+".json"),JSON.stringify(d));
    cli(app,"select",broken,{},reason);
    assert.equal(fs.readFileSync(path.join(folder,"local"),"utf8"),b);
  }
  fs.writeFileSync(path.join(folder,"local"),broken);
  await check(await open(site),true);
  assert.match(site.child.logs,/última guía válida/);
  if(postgres) await edit(app,"rollback",b);
  cli(app,"select",a);
  await check(during,true);
  await check(await open(live),false);
  // Leave the non-default edition selected to prove restart reads from disk.
  cli(app,"select",b);
  if(postgres) {
    await edit(app,"rollback",a);
    await check(await open(live),true);
  }
  await stop(site.child);
  if(postgres) await stop(live.child);
  console.log(app,"OK",postgres?"PostgreSQL":"local","A → B → A, ES/EN, reader, session isolation and rejections");
}
(async()=>{
  url=await address();
  if(postgres) {
    db=docker("run","--pull=never","--rm","-d","-p","127.0.0.1::5432","-e","POSTGRES_PASSWORD","--tmpfs","/var/lib/postgresql/data","postgres:17-alpine");
    const port=docker("port",db,"5432/tcp").split(":").at(-1);
    for(let i=0;i<60;i++) {
      if(spawnSync("docker",["exec",db,"pg_isready","-U","postgres","-h","127.0.0.1"]).status===0) break;
      await delay(250);
    }
    settings.ConnectionStrings__Studio="Host=127.0.0.1;Port="+port+";Username=postgres;Password="+dbKey;
    for(const app of apps) for(const line of cli(app,"contract").split("\n")) {
      const [k,v]=line.split("=");
      settings[k]=v;
    }
  }
  server=await start(studio,"Studio.Server.dll",url,settings,"/api");
  if(!postgres) {
    key = server.logs.match(/editor · ([a-f0-9]{32})/)[1];
    server.logs="";
  }
  browser=await chromium.launch();
  for(const app of apps) await run(app);
  await stop(server);
  for(const app of apps) {
    const local=await launch(app,postgres);
    await check(await open(local),true);
    if(postgres) assert.match(local.child.logs,/última guía válida/);
    await stop(local.child);
  }
  console.log("OK restart with Studio offline");
})().catch(e=>{ console.error(e);process.exitCode=1; }).finally(async()=>{
  await browser?.close();
  for(const child of children) await stop(child);
  if(db) docker("stop",db);
  fs.rmSync(tmp,{recursive:true,force:true});
});
