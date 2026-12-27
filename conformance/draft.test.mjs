import { checkTranscript } from '../transport-bindings/transcript.mjs';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import Ajv from 'ajv/dist/2020.js';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const lines = path => read(path).trimEnd().split('\n').map(line => JSON.parse(line));
const schemaDir = 'schemas/0.3.0/';
const ajv = new Ajv({ strict: true, ownProperties: true });
const schemas = readdirSync(new URL(schemaDir, root)).map(name => JSON.parse(read(schemaDir + name)));
for (const schema of schemas) ajv.addSchema(schema);
const entry = 'https://raw.githubusercontent.com/ValdtechSSO/SemaTrail/0.3.0/schemas/0.3.0/message.schema.json';
const anyMessage = ajv.getSchema(entry);
const roles = ['consumer', 'host'];
const accepts = Object.fromEntries(roles.map(role => [role, ajv.getSchema(entry + '#/$defs/' + role)]));
const examples = readdirSync(new URL('examples/', root)).filter(name => name.endsWith('.jsonl'));
const sessions = new Map(examples.map(file => [file, lines('examples/' + file)]));

test('all local schemas and every definition compile in strict Draft 2020-12 mode', () => {
    for (const schema of schemas) {
        assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
        assert.ok(ajv.validateSchema(schema));
        for (const name of Object.keys(schema.$defs)) {
            assert.ok(ajv.getSchema(schema.$id + '#/$defs/' + name), name);
        }
    }
});

test('each message type has a positive example in its unique direction', () => {
    const seen = new Set();
    for (const [file, records] of sessions) {
        for (const [index, { from, message }] of records.entries()) {
            const where = file + ':' + (index + 1) + ' ' + message.type;
            assert.ok(Buffer.byteLength(JSON.stringify(message)) <= 262144, where);
            assert.ok(anyMessage(message), where);
            assert.deepEqual(roles.filter(r => accepts[r](message)), [from], where);
            seen.add(message.type);
        }
    }
    const defs = ajv.getSchema(entry).schema.$defs;
    const types = roles.flatMap(role => defs[role].oneOf.map(item => item.properties.type.const));
    assert.deepEqual([...seen].sort(), types.sort());
});

test('the bootstrap offer and example agree with the reference binding', () => {
    const binding = read('transport-bindings/websocket-reference.md');
    const first = JSON.parse(binding.match(/```json\n(.*?)\n```/s)[1]);
    assert.deepEqual(first, sessions.get('guided.jsonl')[0].message);
    assert.match(binding, /Sec-WebSocket-Protocol: sematrail\.consumer\.v1/);
    for (const { message } of lines('transport-bindings/legacy-1.0.jsonl')) {
        assert.equal(message.body.schemaVersion, '1.0');
        assert.equal(anyMessage(message), false, message.type);
    }
});

test('a visual success alone never counts as an observed dialog', () => {
    for (const [file, opened] of [['guided.jsonl', true], ['timeout.jsonl', false]]) {
        const messages = sessions.get(file).map(r => r.message);
        const step = messages.find(m => m.type === 'procedure').body.steps[0];
        const result = action => {
            const request = messages.find(m => m.type === 'proposeCommand' && m.body.action === action);
            return messages.find(m => m.type === 'commandResult' && m.body.requestId === request.body.requestId).body;
        };
        assert.equal(result('highlight').result.targetVisible, true);
        const wait = result('waitForUser');
        assert.equal(wait.status, opened ? 'succeeded' : 'timedOut');
        assert.equal(messages.some(m => m.type === 'uiSnapshot' &&
            m.body.revision >= wait.observedRevision && m.body.activeScopes.includes(step.completion.scopeActive)), opened);
    }
});

for (const { name, from, message } of lines('conformance/invalid.jsonl')) {
    test('reject ' + name, () => {
        assert.ok(roles.includes(from));
        assert.equal(accepts[from](message), false);
    });
}

test('size, precision, enum and cardinality boundaries', () => {
    const check = (def, value) => ajv.getSchema('https://raw.githubusercontent.com/ValdtechSSO/SemaTrail/0.3.0/schemas/0.3.0/common.schema.json#/$defs/' + def)(value);
    for (const [def, last, over] of [
        ['id', 'a'.repeat(128), 'a'.repeat(129)],
        ['text', 'ñ'.repeat(2000), 'ñ'.repeat(2001)],
        ['revision', Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER + 1],
        ['sequence', 1, 0],
        ['profiles', ['core', 'observe'], ['core', 'observe', 'operate']],
        ['condition', { enabled: { scope: 'editor', id: 'save' } }, { anyActivated: [] }]
    ]) {
        assert.equal(check(def, last), true, def);
        assert.equal(check(def, over), false, def);
    }
    const snapshot = sessions.get('guided.jsonl').find(r => r.message.type === 'uiSnapshot').message;
    const page = structuredClone(snapshot);
    page.body.elements = Array.from({ length: 100 }, (_, i) =>
        ({ ...snapshot.body.elements[0], target: { scope: 'list', id: 'item', instance: 'i' + i } }));
    assert.ok(accepts.host(page));
    page.body.elements.push(snapshot.body.elements[0]);
    assert.equal(accepts.host(page), false);
});

for (const [file, records] of sessions) test('correlation and ordering in ' + file, () => checkTranscript(records));

test('schema-valid mutations can still violate session semantics', () => {
    for (const [type, changes, error] of [
        ['getUiState', { sessionId: 'other' }, /unbound session/],
        ['procedure', { mapVersion: 'other' }, /map drift/],
        ['proposeCommand', { expectedRevision: 20 }, /stale revision/],
        ['proposeCommand', { target: { scope: 'other', id: 'row1' } }, /target outside step/],
        ['commandResult', { commandId: 'other' }, /wrong command/],
        ['stateChanged', { eventSeq: 9 }, /event gap/]
    ]) {
        const records = structuredClone(sessions.get('guided.jsonl'));
        const { from, message } = records.find(r => r.message.type === type);
        Object.assign(message.body, changes);
        assert.ok(accepts[from](message));
        assert.throws(() => checkTranscript(records), error);
    }
});
