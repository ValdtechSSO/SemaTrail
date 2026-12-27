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
        for (const old of ['1.0', '0.3.0'])
            assert.throws(() => decode(from, wire.replace('0.4.0', old)), FrameError);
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
