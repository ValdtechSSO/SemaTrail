// Los identificadores internos solo se usan para medir la duración de cada comando.
const commands = new Map();

export function closed() {
  commands.clear();
  document.dispatchEvent(new Event("live:closed"));
}

export function activity(name) {
  document.dispatchEvent(new CustomEvent("live:activity", {detail:name}));
}

export function report(outgoing, type, action, target, status, error, correlation) {
  let ms;
  if (type === "agentCommand") commands.set(correlation, {action, target, start:performance.now()});
  if (type === "commandResult") {
    const command = commands.get(correlation);
    if (command) {
      ms = performance.now() - command.start;
      action = command.action;
      target = command.target;
      commands.delete(correlation);
    }
  }
  document.dispatchEvent(new CustomEvent("live:message", {
    detail:{outgoing, type, action, target, status, error, ms}
  }));
}

export function cancelCapture() {
  const button = document.querySelector(".record-actions:not([hidden]) #discard");
  button?.click();
  return !!button;
}

export function selectRole(role) {
  return document.dispatchEvent(new CustomEvent("live:role", {detail:role, cancelable:true}));
}
