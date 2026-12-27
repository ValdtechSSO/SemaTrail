// Usage: node tools/check-flow.mjs /path/to/sematrail-0.7.0
import assert from "node:assert/strict";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {exchange} from "../www/flow/messages.mjs";

const bindings = pathToFileURL(resolve(process.argv[2] ?? "../SemaTrail", "transport-bindings") + "/");
const {decodeRecord} = await import(new URL("validate.mjs", bindings));
const {checkTranscript} = await import(new URL("transcript.mjs", bindings));
for (const locale of ["es","en"]) {
  for (const attached of [false,true]) {
    const rows = Object.values(exchange(locale,attached)).flat().map(x => decodeRecord(JSON.stringify(x)));
    checkTranscript(rows);
    const commands = rows.filter(r => r.message.type === "agentCommand").map(r => r.message.body.action);
    assert.deepEqual(commands, attached ? ["executeSequence"] : ["getUiState","executeSequence"]);
    const question = rows.find(r => r.message.type === "userMessage");
    assert.equal(Boolean(question.message.body.state),attached);
    const result = rows.at(-2).message.body;
    assert.equal(result.result.event, "activated");
    assert.equal(result.state.elements[0].id, "name");
    assert.equal(result.state.revision, result.observedRevision);
    console.log(locale, attached ? "attached" : "explicit read", rows.length, "messages OK");
  }
}
