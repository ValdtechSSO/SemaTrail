import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decode, decodeRecord, FrameError } from '../transport-bindings/validate.mjs';
import { checkTranscript } from '../transport-bindings/transcript.mjs';

const rows = readFileSync(new URL('./surface.jsonl', import.meta.url), 'utf8').trim().split('\n').map(decodeRecord);

test('all UI messages share one version, with endpoint-bound authority', () => {
    checkTranscript(rows);
    assert.equal(new Set(rows.map(r => r.message.type)).size, 15);
    for (const {from, message} of rows) {
        const wire = JSON.stringify(message);
        for (const old of ['1.0', '0.3.0', '0.4.0', '0.5.0', '0.6.0'])
            assert.throws(() => decode(from, wire.replace('0.7.0', old)), FrameError);
        for (const role of ['consumer', 'host']) assert.throws(() => decode(role, wire), FrameError);
        if (!['sessionEnd', 'protocolError'].includes(message.type))
            assert.throws(() => decode(from === 'controller' ? 'surface' : 'controller', wire), FrameError);
    }
});

test('reject missing flags, invalid targets, excessive counters and mismatched receipts', () => {
    for (const [i, change] of [[1, b => delete b.knowledgeAvailable], [3, b => b.elements.push(b.elements[0])],
        [4, b => delete b.target], [4, b => b.sequence = 2 ** 53], [6, b => b.error = 'STALE_STATE']]) {
        const {from, message} = structuredClone(rows[i]);
        change(message.body);
        assert.throws(() => decode(from, JSON.stringify(message)), FrameError);
    }
    for (const update of [r => r.splice(5, 1), r => r[6].message.body.sequence++,
        r => r[6].message.body.sessionId = 'other', r => r[4].from = 'host', r => r.pop()]) {
        const copy = structuredClone(rows);
        update(copy);
        assert.throws(() => checkTranscript(copy));
    }
});

test('one bounded guided sequence, one receipt and a correlated result', () => {
    const [, , result] = rows.slice(-4);
    const command = rows.at(-4).message;
    assert.equal(command.body.action, 'executeSequence');
    for (const extra of [{ actions: ['activate'] }, { effectTimeoutMs: 0 }, { condition: { invokeAction: 'save' } }]) {
        const bad = structuredClone(command);
        Object.assign(bad.body.payload, extra);
        assert.throws(() => decode('controller', JSON.stringify(bad)), FrameError);
    }
    const missing = structuredClone(rows);
    delete missing[0].message.body.sequences;
    assert.throws(() => checkTranscript(missing));
    const wrong = structuredClone(result.message);
    wrong.body.result.steps.reverse();
    assert.throws(() => decode('surface', JSON.stringify(wrong)), FrameError);
    const partial = structuredClone(result.message);
    Object.assign(partial.body, {status: 'cancelled', error: 'USER_INTERRUPTED'});
    delete partial.body.result.event;
    delete partial.body.state;
    partial.body.result.steps.length = 2;
    partial.body.result.steps[1].status = 'cancelled';
    assert.deepEqual(decode('surface', JSON.stringify(partial)), partial);
    partial.body.result.steps[0].status = 'failed';
    assert.throws(() => decode('surface', JSON.stringify(partial)), FrameError);
});

test('a fresh wait observation is negotiated and confined to the same surface', () => {
    const valid = rows.at(-2).message;
    assert.equal(valid.body.state.revision, valid.body.observedRevision);
    for (const change of [
        b => b.state.revision++, b => b.state.sessionId = 'another', b => b.state.partial = true,
        b => b.state.elements.push(b.state.elements[0]), b => b.state.elements[0].value = 'forbidden',
        b => b.state.schemaVersion = '0.5.0', b => delete b.result.event,
        b => { b.status = 'cancelled'; b.error = 'USER_INTERRUPTED'; delete b.result; }
    ]) {
        const bad = structuredClone(valid);
        change(bad.body);
        assert.throws(() => decode('surface', JSON.stringify(bad)), FrameError);
    }
    for (const change of [r => delete r[0].message.body.stateAfterWait, r => delete r[1].message.body.stateAfterWait,
        r => r.at(-2).message.body.state.locale = 'another', r => r.at(-2).message.body.state.appVersion = 'other',
        r => r[6].message.body.state = r[3].message.body]) {
        const bad = structuredClone(rows);
        change(bad);
        assert.throws(() => checkTranscript(bad));
    }
    const fallback = structuredClone(rows);
    delete fallback.at(-2).message.body.state;
    checkTranscript(fallback);
});

test('only a guided controller can accept a complete initial observation', () => {
    for (const change of [s => s.partial = true, s => s.sessionId = 'other',
        s => s.schemaVersion = '0.6.0', s => s.elements.push(s.elements[0]), s => s.password = 'invalid']) {
        const sample = structuredClone(rows[2].message);
        change(sample.body.state);
        assert.throws(() => decode('surface', JSON.stringify(sample)), FrameError);
    }
    for (const change of [r => delete r[1].message.body.stateOnQuestion, r => r[2].message.body.state.locale = 'other',
        r => r.splice(3, 0, r[2])]) {
        const copy = structuredClone(rows);
        change(copy);
        assert.throws(() => checkTranscript(copy));
    }
    const explicit = structuredClone(rows);
    delete explicit[1].message.body.stateOnQuestion;
    delete explicit[2].message.body.state;
    checkTranscript(explicit);
});
