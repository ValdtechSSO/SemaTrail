// Synthetic SemaTrail surface traffic. The person and the integrated assistant
// are shown in the animation, but neither is a sender on this channel.
export const effects = ["moveCursor", "highlight", "explain", "waitForUser"];

export function exchange(locale, attached) {
  const es = locale === "es";
  const base = {schemaVersion:"0.7.0", sessionId:"demo"};
  const context = {appVersion:"demo", locale};
  const frame = (from, type, body) => ({from, message:{type, body:{...base, ...body}}});
  const app = (type, body) => frame("surface", type, body);
  const host = (type, body) => frame("controller", type, body);
  const target = {scope:"contacts", id:"new"};
  const list = {...base, ...context, revision:1, activeScopes:["contacts"], elements:[
    {...target, label:es?"Nuevo contacto":"New contact", role:"button", visible:true,
      enabled:true, operations:["highlight"], impact:"navigation"}
  ], capabilities:[], partial:false};
  const editor = {...base, ...context, revision:2, activeScopes:["editor"], elements:[
    {scope:"editor", id:"name", label:es?"Nombre":"Name", role:"textbox", visible:true,
      enabled:true, operations:["highlight"], impact:"localEdit"}
  ], capabilities:[], partial:false, activations:[{sequence:1, target, skipped:false}]};
  const text = es?"¿Cómo creo un contacto?":"How do I add a contact?";
  const hint = es?"Pulsa «Nuevo contacto».":"Select “New contact”.";
  const receipt = sequence => ({commandId:"c"+sequence, sequence});
  const guide = receipt(attached ? 1 : 2);
  return {
    session:[
      app("sessionStart", {...context, appId:"contacts", requestedMode:"guided", sequences:true, stateAfterWait:true}),
      host("sessionReady", {mode:"guided", commands:["getUiState", ...effects, "executeSequence"],
        knowledgeAvailable:true, stateOnQuestion:true, stateAfterWait:true})
    ],
    question:[app("userMessage", attached ? {text,state:list} : {text})],
    read:attached ? [] : [
      host("agentCommand", {...receipt(1), expectedRevision:0, action:"getUiState", timeoutMs:5000}),
      app("commandAcknowledged", receipt(1)),
      app("uiSnapshot", list),
      app("commandResult", {...receipt(1), status:"succeeded", observedRevision:1, result:{}})
    ],
    sequence:[
      host("agentCommand", {...guide, expectedRevision:1, action:"executeSequence", target,
        payload:{durationMs:250, text:hint, condition:{activated:target}, effectTimeoutMs:2500}, timeoutMs:30000}),
      app("commandAcknowledged", guide)
    ],
    result:[
      app("commandResult", {...guide, status:"succeeded", observedRevision:2,
        result:{steps:effects.map(action => ({action,status:"succeeded"})), event:"activated"}, state:editor})
    ],
    end:[host("sessionEnd", {})]
  };
}
