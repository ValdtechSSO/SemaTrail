// Usage: node tools/contacts.cjs <combined site or standalone host> [--standalone]
const { chromium, webkit } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const origin = new URL(process.argv[2]).origin;
const standalone = process.argv.includes("--standalone");

async function run(engine) {
  const browser = await engine.launch();
  try {
    for (const lang of ["es", "en"]) {
      const prefix = lang === "es" ? "/es/" : "/";
      const page = await browser.newPage({ reducedMotion:"reduce" });
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      page.on("request", r => {
        if (new URL(r.url()).origin !== origin || r.url().includes("/tinyasr/")) errors.push(r.url());
      });
      const fits = async () => assert.ok(await page.evaluate(() =>
        document.documentElement.scrollWidth <= innerWidth + 1), page.url());
      if (!standalone) {
        for (const route of ["", "implementations"]) {
          await page.goto(origin + prefix + route);
          await page.waitForSelector("[data-ready]");
          for (const width of [360, 1280]) {
            await page.setViewportSize({width,height:820});
            await fits();
            if (process.env.SCREEN && !route && lang === "es")
              await page.screenshot({path:process.env.SCREEN + "/home" + width + ".png"});
          }
          if (!route) assert.equal(await page.locator(".journeys a:visible").count(),4);
        }
      }
      for (const widget of [false,true]) {
        await page.goto(origin + "/live/?lang=" + lang + (widget ? "" : "&widget=0"));
        await page.waitForSelector("#connection.ready");
        for (const width of [375,1280]) {
          await page.setViewportSize({width,height:820});
          await fits();
        }
        assert.equal(await page.locator(".ia-toggle:visible").count(),Number(widget));
        assert.equal(await page.locator("#question").count(),Number(!widget));
        if (widget) {
          await page.click(".ia-toggle");
          // The widget keeps the SDK controls. Text-only builds offer neither voice nor dictation.
          const audio = await page.locator("html[data-text-only]").count() === 0;
          assert.equal(await page.locator(".ia-panel #voice, .ia-panel #mic").count(),0);
          assert.equal(await page.locator(".ia-speak").count(),Number(audio));
          if (!audio) assert.equal(await page.locator(".ia-dictate").count(),0);
          const shared = await page.locator(".ia-dictate").count();
          assert.equal(await page.locator(".ia-send:visible").count(),1 - shared);
          if (audio) {
            await page.click(".ia-speak");
            await page.waitForSelector(".ia-sound-controls .ia-volume");
            await page.click(".ia-speak");
            await page.waitForSelector(".ia-sound-controls", {state:"detached"});
          }
        }
        await page.fill(widget ? ".ia-input" : "#question",lang === "es" ?
          "¿Cómo creo un contacto?" : "How do I create a contact?");
        await page.click(widget ? ".ia-send" : "#send");
        await page.waitForSelector("#create[data-ia-target]");
        if (widget && process.env.SCREEN) await page.screenshot({path:process.env.SCREEN + "/widget.png"});
        await page.click("#create");
        await page.waitForSelector(".record-pane #name[data-ia-target]");
        await page.fill("#name", "Demo Vega");
        await page.press("#name", "Tab");
        await page.waitForSelector("#email[data-ia-target]");
        await page.fill("#email", "demo@example.com");
        await page.press("#email", "Tab");
        await page.waitForSelector("#save[data-ia-target]");
        await page.click("#save");
        await page.waitForSelector(".record-pane", {state:"detached"});
        await page.waitForSelector(".grid-host .blg-arcadia-theme .identity strong:text-is('Demo Vega')");
        if (widget) await page.click(".ia-close");
        await page.click("#mode");
        await page.waitForSelector(widget ? "#question" : ".ia-toggle");
        assert.equal(await page.locator(".identity strong").first().innerText(),"Demo Vega");
        await page.goto(origin + "/live/?lang=" + lang + "&role=reader" + (widget ? "" : "&widget=0"));
        await page.waitForSelector("#connection.ready");
        assert.equal(await page.locator("#create, [id^=edit-]").count(),0);
      }
      assert.deepEqual(errors,[]);
      console.log(engine.name(),lang,"panel + widget, editor + reader OK");
      await page.close();
    }
  } finally { await browser.close(); }
}

(async () => {
  await run(chromium);
  if (process.env.WEBKIT === "1") await run(webkit);
})().catch(error => { console.error(error); process.exitCode = 1; });
