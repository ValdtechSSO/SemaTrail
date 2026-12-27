// Usage: node tools/check-flow.mjs /path/to/sematrail-0.7.0
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {exchange} from "../www/flow/messages.mjs";

const root = process.argv[2] ? pathToFileURL(resolve(process.argv[2]) + "/") : new URL("../../", import.meta.url);
const bindings = new URL("transport-bindings/", root);
const guided = readFileSync(new URL("examples/guided.jsonl", root),"utf8").trim().split("\n").map(line => JSON.parse(line).message);
const snippets = readFileSync(new URL("../UI/Messages.cs", import.meta.url),"utf8");
const packets = [...snippets.matchAll(/=> """([\s\S]*?)"""/g)].map(match => JSON.parse(match[1]));
assert.equal(packets.length, 4);
for (const packet of packets) {
  const match = guided.find(m => m.type === packet.type && m.body.requestId === packet.body.requestId);
  assert.deepEqual(packet, match);
}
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
