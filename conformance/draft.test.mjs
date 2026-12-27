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

// These invariants check the authored examples. They do not authenticate a peer or implement a host.
function checkTranscript(records) {
    const messages = records.map(r => r.message);
    assert.deepEqual(messages.slice(0, 6).map(m => m.type), [
        'describeCapabilities', 'capabilities', 'negotiate', 'negotiated', 'requestSession', 'sessionPending'
    ]);
    const offer = messages[1].body;
    const selection = messages[2].body;
    assert.ok(offer.supportedProtocolVersions.includes(selection.version));
    assert.ok(selection.profiles.every(profile => offer.profiles.includes(profile)));
    assert.ok(offer.locales.includes(selection.locale));
    assert.ok(offer.modes.includes(messages[4].body.mode));
    assert.deepEqual(messages[3].body, selection);
    const requests = new Map();
    const commands = new Map();
    let session, snapshot, procedure, active, paused = false, ended = false;
    let lastEvent = 0, lastCommand = 0;
    for (const { from, message: { type, body: b } } of records) {
        assert.ok(!ended, 'message after end');
        if (from === 'consumer') {
            assert.ok(!requests.has(b.requestId), 'duplicate example request');
            requests.set(b.requestId, { type, body: b });
        } else if (b.requestId) {
            assert.ok(requests.has(b.requestId), 'unknown request');
        }
        if (type === 'sessionReady') {
            assert.equal(requests.get(b.requestId).type, 'requestSession');
            assert.equal(b.mode, requests.get(b.requestId).body.mode);
            assert.deepEqual(b.profiles, selection.profiles);
            assert.equal(b.locale, selection.locale);
            session = b;
        }
        if (b.sessionId) {
            assert.equal(b.sessionId, session?.sessionId, 'unbound session');
            if (b.mapVersion) assert.equal(b.mapVersion, session.mapVersion, 'map drift');
        }
        if (type === 'uiSnapshot') {
            const keys = b.elements.map(({ target: t }) => JSON.stringify([t.scope, t.id, t.instance]));
            assert.equal(new Set(keys).size, keys.length, 'duplicate target');
        }
        if (type === 'procedure') {
            assert.equal(new Set(b.steps.map(s => s.stepId)).size, b.steps.length, 'duplicate step');
            const query = requests.get(b.requestId).body;
            assert.equal(b.procedureId, query.procedureId);
            assert.equal(b.featureId, query.featureId);
        }
        if (type === 'sessionEnd') ended = true;
        if (type === 'sessionPaused') paused = true;
        if (type === 'sessionResumed') paused = false;
        if (type === 'uiSnapshot') {
            assert.equal(b.eventSeq, lastEvent);
            snapshot = b;
        } else if (b.eventSeq !== undefined && type !== 'sessionReady') {
            assert.equal(b.eventSeq, ++lastEvent, 'event gap');
            snapshot = undefined;
        }
        if (type === 'procedure') procedure = b;
        if (type === 'proposeCommand') {
            assert.ok(!paused && !active && session.profiles.includes('guided'), 'controller unavailable');
            assert.equal(b.expectedRevision, snapshot?.revision, 'stale revision');
            assert.equal(b.procedureId, procedure.procedureId);
            const step = procedure.steps.find(s => s.stepId === b.stepId);
            assert.deepEqual(b.target, step.target, 'target outside step');
            const element = snapshot.elements.find(e => e.target.scope === b.target.scope &&
                e.target.id === b.target.id && e.target.instance === b.target.instance);
            assert.ok(element?.availableOperations.includes(b.action), 'action unavailable');
            if (b.action === 'waitForUser') assert.deepEqual(b.payload, step.completion);
            active = b;
        }
        if (type === 'protocolError') {
            if (!session) ended = true;
            if (b.requestId === active?.requestId) active = undefined;
        }
        if (type === 'commandAcknowledged' || type === 'commandResult') {
            const request = requests.get(b.requestId);
            if (request.type === 'getCommandResult') {
                assert.equal(request.body.commandId, b.commandId);
                assert.equal(commands.get(b.commandId), b.sequence);
                continue;
            }
            assert.equal(active?.requestId, b.requestId, 'wrong request');
            if (type === 'commandAcknowledged') {
                assert.ok(!commands.has(b.commandId));
                assert.equal(b.sequence, ++lastCommand);
                commands.set(b.commandId, b.sequence);
                active = { ...active, commandId: b.commandId };
            } else {
                assert.equal(active.commandId, b.commandId, 'wrong command');
                assert.equal(commands.get(b.commandId), b.sequence);
                if (b.status === 'succeeded') {
                    if (active.action === 'waitForUser') assert.equal(b.result.event, Object.keys(active.payload)[0]);
                    else if (active.action === 'explain') assert.ok(b.result.explained);
                    else assert.ok(b.result.targetVisible);
                }
                active = undefined;
            }
        }
    }
    assert.ok(ended && !active, 'incomplete example');
}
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
