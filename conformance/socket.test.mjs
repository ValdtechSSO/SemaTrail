import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { on, once } from 'node:events';
import WebSocket from 'ws';
import { run, withProducer } from './run.mjs';
import { decode, FrameError } from '../transport-bindings/validate.mjs';

function reference(name) {
    return readFileSync(new URL('../examples/' + name + '.jsonl', import.meta.url), 'utf8')
        .trim().split('\n').map(line => {
            const { from, message: { type, body } } = JSON.parse(line);
            const detail = body.action ?? body.error;
            return (from === 'host' ? '< ' : '> ') + type + (detail ? ' ' + detail : '');
        });
}

for (const [scenario, outcome, fixture = scenario] of [
    ['guided', 'OBSERVED'], ['changed', 'OBSERVED', 'guided'], ['fragmented', 'OBSERVED', 'guided'],
    ['denied', 'NOT_AUTHORIZED'], ['stale', 'STALE_STATE'], ['timeout', 'TIMEOUT']
]) {
    test('two processes follow ' + fixture + ' for ' + scenario, async () => {
        const actual = await run(scenario);
        assert.deepEqual(actual, { exitCode: outcome === 'OBSERVED' ? 0 : 1,
            outcome, stopped: scenario !== 'denied', trace: reference(fixture) });
    });
}

test('cancel is accepted separately from the terminal wait result', async () => {
    const result = await run('pending', '--cancel-on-wait');
    assert.equal(result.outcome, 'USER_INTERRUPTED');
    assert.equal(result.stopped, true);
    assert.deepEqual(result.trace.slice(-6), ['< commandAcknowledged', '> cancel', '< cancelAccepted',
        '< commandResult USER_INTERRUPTED', '> stop', '< sessionEnd']);
});

for (const scenario of ['pending', 'late-result']) {
    test('Stop preempts ' + scenario + ' without waiting for completion', async () => {
        const result = await run(scenario, '--stop-on-wait');
        assert.equal(result.outcome, 'STOP_REQUESTED');
        assert.equal(result.stopped, true);
        assert.deepEqual(result.trace.slice(result.trace.indexOf('> stop')),
            scenario === 'pending' ? ['> stop', '< sessionEnd'] : ['> stop', '< commandResult', '< sessionEnd']);
    });
}

for (const [scenario, outcome, proposals] of [
    ['false-success', 'UNVERIFIED', 3], ['wrong-proof', 'WRONG_EVIDENCE', 3],
    ['wrong-command', 'INVALID_RESPONSE', 1], ['wrong-session', 'INVALID_RESPONSE', 0],
    ['no-permission', 'UNAVAILABLE', 0], ['mismatch', 'INVALID_RESPONSE', 0],
    ['no-echo', 'TRANSPORT_ERROR', 0], ['revoked', 'END_revoked', 3],
    ['disconnected', 'CONNECTION_LOST', 3], ['gap', 'EVENT_GAP', 3]
]) {
    test('consumer fails closed on ' + scenario, async () => {
        const result = await run(scenario);
        assert.equal(result.exitCode, 1);
        assert.equal(result.outcome, outcome, JSON.stringify(result));
        assert.equal(result.trace.filter(m => m.startsWith('> proposeCommand')).length, proposals);
        if (scenario === 'no-echo') assert.deepEqual(result.trace, []);
        if (scenario === 'false-success') assert.deepEqual(result.trace.slice(-4),
            ['> getUiState', '< uiSnapshot', '> stop', '< sessionEnd']);
        if (scenario === 'revoked' || scenario === 'disconnected') assert.equal(result.stopped, false);
    });
}

const token = 'sematrail.consumer.v1';
test('producer rejects absent and mixed offers before upgrade', () => withProducer('guided', async url => {
    for (const offer of [undefined, 'unknown', [token, 'other']]) {
        const socket = new WebSocket(url, offer);
        const [error] = await once(socket, 'error');
        assert.match(error.message, /400/);
    }
}));

const first = '{"type":"describeCapabilities","body":{"schemaVersion":"0.4.0","requestId":"r1"}}';
const duplicate = first.replace('"type":', '"ty\\u0070e":"other","type":');
test('wire rejects duplicate keys, binary, wrong direction and oversized messages', () => withProducer('guided', async url => {
    for (const [frame, code] of [[duplicate, 1002], [Buffer.from(first), 1003],
        [JSON.stringify({ type: 'stateChanged', body: { schemaVersion: '0.4.0', sessionId: 's1',
            eventSeq: 1, observedRevision: 7 } }), 1008], ['x'.repeat(262145), 1009]]) {
        const socket = new WebSocket(url, token);
        await once(socket, 'open');
        socket.send(frame);
        const [actual] = await once(socket, 'close');
        assert.equal(actual, code);
    }
}));

test('lexical constraints apply even when JSON.parse would accept the value', () => {
    const event = '{"type":"stateChanged","body":{"schemaVersion":"0.4.0","sessionId":"s1","eventSeq":1,"observedRevision":7}}';
    for (const bad of [event.replace(':7', ':7.0'), event.replace(':7', ':7e0'), duplicate,
        first.replace('r1', '\\ud800'), '['.repeat(13) + ']'.repeat(13)]) {
        assert.throws(() => decode('host', bad), FrameError);
    }
    assert.equal(decode('host', event).body.observedRevision, 7);
});

test('consumer reads every snapshot page before deciding', async () => {
    const result = await run('paged');
    assert.equal(result.outcome, 'OBSERVED');
    assert.equal(result.trace.filter(m => m === '> getUiState').length, 4);
    assert.equal(result.stopped, true);
});

test('consumer never merges snapshots from different revisions', async () => {
    const result = await run('page-drift');
    assert.equal(result.outcome, 'STALE_SNAPSHOT');
    assert.ok(!result.trace.includes('> proposeCommand highlight'));
    assert.equal(result.stopped, true);
});

// Probe the producer without using the consumer. Each probe owns its connection.
async function probe(url) {
    const ws = new WebSocket(url, token);
    await once(ws, 'open');
    const frames = on(ws, 'message', { close: ['close'], signal: AbortSignal.timeout(5000) });
    let count = 0;
    async function read(type) {
        const { value } = await frames.next();
        assert.ok(value, 'expected ' + type);
        const message = decode('host', value[0].toString());
        assert.equal(message.type, type);
        return message.body;
    }
    function send(type, fields = {}) {
        const requestId = 'probe' + ++count;
        ws.send(JSON.stringify({ type, body: { schemaVersion: '0.4.0', requestId, ...fields } }));
    }
    async function establish(busy = false) {
        send('describeCapabilities');
        const { profiles } = await read('capabilities');
        profiles.reverse();
        send('negotiate', { version: '0.4.0', profiles, locale: 'es-ES' });
        assert.deepEqual((await read('negotiated')).profiles, profiles);
        send('requestSession', { mode: 'guided' });
        await read('sessionPending');
        const answer = await read(busy ? 'protocolError' : 'sessionReady');
        if (!busy) assert.deepEqual(answer.profiles, profiles);
        return answer;
    }
    return { ws, send, read, establish };
}

test('wrong version receives a correlated refusal before closure', () => withProducer('guided', async url => {
    const p = await probe(url);
    p.send('describeCapabilities');
    const { profiles } = await p.read('capabilities');
    p.send('negotiate', { version: '0.2.0', profiles, locale: 'es-ES' });
    const error = await p.read('protocolError');
    assert.equal(error.error, 'VERSION_MISMATCH');
    assert.equal(error.requestId, 'probe2');
    assert.equal((await once(p.ws, 'close'))[0], 1002);
}));

test('exclusive simulated consent is released on Stop and never reuses a grant', () => withProducer('guided', async url => {
    const first = await probe(url);
    const { sessionId } = await first.establish();
    const refused = await (await probe(url)).establish(true);
    assert.equal(refused.error, 'BUSY');
    assert.equal(refused.sessionId, undefined);
    first.send('stop', { sessionId });
    assert.equal((await first.read('sessionEnd')).reason, 'stopped');
    const next = await probe(url);
    assert.notEqual((await next.establish()).sessionId, sessionId);
    next.send('getUiState', { sessionId });
    assert.equal((await once(next.ws, 'close'))[0], 1008);
}));

test('a retry and an outcome query cannot dispatch again or substitute a target', () => withProducer('pending', async url => {
    const p = await probe(url);
    const { sessionId, mapVersion } = await p.establish();
    p.send('getUiState', { sessionId });
    await p.read('uiSnapshot');
    const proposal = { requestId: 'original', sessionId, mapVersion, procedureId: 'customers.create.guided',
        stepId: 'open-editor', target: { scope: 'customers.list', id: 'customers.create.open' },
        action: 'highlight', payload: { durationMs: 0 }, expectedRevision: 67, timeoutMs: 500 };
    p.send('proposeCommand', proposal);
    const ack = await p.read('commandAcknowledged');
    const result = await p.read('commandResult');
    assert.equal(result.commandId, ack.commandId);
    p.send('proposeCommand', { ...proposal, target: { id: proposal.target.id, scope: proposal.target.scope } });
    assert.deepEqual(await p.read('commandResult'), result);
    p.send('proposeCommand', { ...proposal, target: { ...proposal.target, instance: 'other' } });
    assert.equal((await p.read('protocolError')).error, 'COMMAND_CONFLICT');
    p.send('getCommandResult', { sessionId, commandId: ack.commandId });
    assert.deepEqual(await p.read('commandResult'), { ...result, requestId: 'probe8' });
    p.send('proposeCommand', { ...proposal, requestId: 'fresh' });
    assert.equal((await p.read('commandAcknowledged')).sequence, 2);
    await p.read('commandResult');
    p.send('stop', { sessionId });
    await p.read('sessionEnd');
}));

for (const scenario of ['render', 'unstable']) {
    test('only one new observation after the confirmed event for ' + scenario, async () => {
        const result = await run(scenario);
        assert.equal(result.outcome, scenario === 'render' ? 'OBSERVED' : 'STALE_SNAPSHOT');
        assert.equal(result.stopped, true);
        assert.equal(result.trace.filter(m => m === '> getUiState').length, 3);
        assert.deepEqual(result.trace.filter(m => m.startsWith('> proposeCommand')),
            ['> proposeCommand highlight', '> proposeCommand explain', '> proposeCommand waitForUser']);
    });
}

for (const [scenario, outcome, proposals] of [
    ['hidden', 'UNAVAILABLE', 0], ['disabled', 'UNAVAILABLE', 0], ['scope', 'UNAVAILABLE', 0],
    ['missing', 'UNAVAILABLE', 0], ['ambiguous', 'TARGET_AMBIGUOUS', 0], ['map-drift', 'INVALID_RESPONSE', 0],
    ['gone', 'TARGET_NOT_FOUND', 1], ['unknown', 'OUTCOME_UNKNOWN', 1], ['foreign-event', 'INVALID_RESPONSE', 3],
    ['duplicate-event', 'EVENT_GAP', 3], ['gap', 'EVENT_GAP', 3], ['resync', 'RESYNC_REQUIRED', 3]
]) {
    test('no implicit replacement or replay on ' + scenario, async () => {
        const result = await run(scenario);
        assert.equal(result.exitCode, 1);
        assert.equal(result.outcome, outcome);
        assert.equal(result.trace.filter(m => m.startsWith('> proposeCommand')).length, proposals);
        if (['EVENT_GAP', 'RESYNC_REQUIRED'].includes(outcome)) {
            assert.equal(result.trace.filter(m => m === '> getUiState').length, 2);
            assert.deepEqual(result.trace.slice(-3), ['< uiSnapshot', '> stop', '< sessionEnd']);
        }
    });
}

test('invalid UTF-8 is rejected at the WebSocket boundary', () => withProducer('guided', async url => {
    const ws = new WebSocket(url, token);
    await once(ws, 'open');
    ws.send(Buffer.from([0xc3, 0x28]), { binary: false });
    assert.equal((await once(ws, 'close'))[0], 1007);
}));

test('consumer rejects embedded credentials, query tokens, remote cleartext and non-WebSocket URLs', async () => {
    for (const url of ['wss://user:pass@localhost/', 'wss://localhost/?token=test',
        'ws://untrusted.invalid/assistance', 'file:///local', 'http://127.0.0.1/']) {
        await assert.rejects(promisify(execFile)(process.execPath, ['examples/minimal-consumer-ts/client.ts', url],
            { env: {}, timeout: 5000 }), error => {
            assert.equal(error.code, 1);
            assert.deepEqual(JSON.parse(error.stdout), { trace: [], stopped: false, outcome: 'UNTRUSTED_ENDPOINT' });
            return true;
        });
    }
});

test('a pending wait is cancelled on pause and the old observation cannot authorize a retry', () =>
    withProducer('pending', async url => {
        const p = await probe(url);
        const { sessionId, mapVersion } = await p.establish();
        p.send('getUiState', { sessionId });
        const { elements, revision } = await p.read('uiSnapshot');
        const proposal = { sessionId, mapVersion, procedureId: 'customers.create.guided',
            stepId: 'open-editor', target: elements[0].target, expectedRevision: revision, timeoutMs: 2000,
            action: 'waitForUser', payload: { scopeActive: 'customers.create.dialog' } };
        p.send('proposeCommand', proposal);
        const ack = await p.read('commandAcknowledged');
        p.send('pause', { sessionId });
        const cancelled = await p.read('commandResult');
        assert.equal(cancelled.commandId, ack.commandId);
        assert.equal(cancelled.status, 'cancelled');
        assert.equal((await p.read('sessionPaused')).eventSeq, 1);
        p.send('resume', { sessionId });
        assert.equal((await p.read('sessionResumed')).eventSeq, 2);
        p.send('proposeCommand', proposal);
        assert.equal((await p.read('protocolError')).error, 'RESYNC_REQUIRED');
        p.send('stop', { sessionId });
        assert.equal((await p.read('sessionEnd')).reason, 'stopped');
    }));
