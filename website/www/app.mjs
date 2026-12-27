import { open } from "./browser/SemaTrail.Web.mjs";
const html = document.documentElement;
const es = html.lang === "es";
const copy = (button, source) => {
  const label = button.querySelector('span') ?? button;
  const text = label.textContent;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(source.textContent);
      label.textContent = es ? "Copiado" : "Copied";
    } catch {
      const selection = window.getSelection();
      selection.selectAllChildren(source);
      label.textContent = es ? "Seleccionado" : "Selected";
    }
    setTimeout(() => label.textContent = text, 1600);
  });
};
for (const code of document.querySelectorAll('article pre > code')) {
  const button = document.createElement('button');
  button.textContent = es ? "Copiar" : "Copy";
  button.className = 'snippet';
  code.parentElement.before(button);
  copy(button,code);
}
const app = await open();
app.start(document.body.dataset.page, html.lang);
html.dataset.ready = 'true';
for (const button of document.querySelectorAll('[data-copy]')) copy(button, document.getElementById(button.dataset.copy));
