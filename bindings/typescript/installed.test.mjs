// Copied to a new consumer directory. No relative imports from the checkout.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { decode, encode, FrameError, TranscriptError, validateTranscript, runGuide } from '@sematrail/core';

const read = file => readFileSync(file, 'utf8');
const guided = read('examples/guided.jsonl');
const message = JSON.parse(guided.split('\n')[0]).message;
const frame = JSON.stringify(message);

test('all checked sessions, directions and rejection fixtures', () => {
    let count = 0;
    for (const file of readdirSync('examples').filter(f => f.endsWith('.jsonl'))) {
        const text = read('examples/' + file);
        const lines = text.trimEnd().split('\n');
        assert.equal(validateTranscript(text).messages, lines.length);
        for (const line of lines) {
            const { from, message } = JSON.parse(line);
            const json = encode(from, message);
            assert.deepEqual(decode(from, json), message);
            assert.throws(() => decode(from === 'host' ? 'consumer' : 'host', json), FrameError);
            count++;
        }
    }
    assert.equal(count, 120);
    const invalid = read('invalid.jsonl').trimEnd().split('\n');
    assert.equal(invalid.length, 50);
    for (const line of invalid) {
        const { from, message } = JSON.parse(line);
        assert.throws(() => decode(from, JSON.stringify(message)), FrameError);
        assert.throws(() => encode(from, message), FrameError);
    }
});

test('rejects invalid roles, duplicate keys, numeric spelling and oversized inputs', () => {
    assert.throws(() => decode('other', frame), { code: 1008 });
    assert.throws(() => decode('consumer', frame, 5), { code: 1009 });
    assert.throws(() => encode('consumer', message, NaN), { code: 1009 });
    assert.throws(() => decode('consumer', frame.replace('"r1"', '"r1","requestId":"r2"')), { code: 1002 });
    assert.throws(() => validateTranscript(guided.replace('"from":', '"from":"consumer","from":')), { code: 1002, line: 1 });
    assert.throws(() => validateTranscript(guided.replace('"revision":67', '"revision":67.0')), { code: 1002 });
    assert.throws(() => validateTranscript(guided.replace('"revision":67', '"revision":6.7e1')), { code: 1002 });
    assert.throws(() => validateTranscript(guided.replace('"r1"', '"r1","requestId":"r2"')), { code: 1002 });
    assert.throws(() => validateTranscript(' '.repeat(8388609)), { code: 'INPUT_LIMIT' });
});

test('rejects uncorrelated, incomplete, duplicate and post-session records', () => {
    const lines = guided.trim().split('\n');
    for (const bad of [guided.replace('"r1"', '"r99"'), lines.slice(0, -1).join('\n'),
        guided + lines.at(-1), [...lines.slice(0, 7), lines[6], ...lines.slice(7)].join('\n'),
        guided.replaceAll('"mode":"guided"', '"mode":"readOnly"'),
        guided.replace('"type":"features"', '"type":"procedure"'),
        guided.replace('"expectedRevision":67', '"expectedRevision":88')]) {
        assert.throws(() => validateTranscript(bad), TranscriptError);
    }
});

test('Stop can terminate an in-flight command without a final result', () => {
    const lines = guided.trim().split('\n');
    const interrupted = [...lines.slice(0, 15), ...lines.slice(-2)].join('\n');
    assert.equal(validateTranscript(interrupted).messages, 17);
});

test('CLI validates files and stdin, returns stable exit codes and redacts input', () => {
    const cli = (args, input) => spawnSync('./node_modules/.bin/sematrail', args, { input, encoding: 'utf8' });
    const good = cli(['validate', '--transcript', 'examples/guided.jsonl']);
    assert.equal(good.status, 0, good.stderr);
    assert.equal(JSON.parse(good.stdout).messages, 27);
    const single = ['validate', '--from', 'consumer', '-'];
    assert.equal(cli(single, frame).status, 0);
    assert.equal(cli(single, Buffer.from([255])).status, 1);
    assert.equal(cli(['validate', '--from', 'host', '-'], frame).status, 1);
    assert.equal(cli(['validate', '--from', 'host', 'missing.json']).status, 2);
    assert.equal(cli(['validate'], frame).status, 2);
    const bad = cli(['validate', '--transcript', '-'], guided.replace('"r1"', '"SecretMarker"'));
    assert.equal(bad.status, 1);
    assert.equal(JSON.parse(bad.stderr).code, 'SEQUENCE');
    assert.ok(!bad.stderr.includes('SecretMarker'));
});

test('SDK refuses remote cleartext and never sends tokens over ws', async () => {
    const options = { query: 'Example', locale: 'en-US', endpoint: 'ws://example.invalid/' };
    assert.equal((await runGuide(options)).outcome, 'UNTRUSTED_ENDPOINT');
    const local = { ...options, token: 'SecretMarker', endpoint: 'ws://127.0.0.1/' };
    assert.deepEqual(await runGuide(local), { outcome: 'TLS_REQUIRED', trace: [], stopped: false });
});

test('installed surface and controller schemas', () => {
    const text = read('surface.jsonl');
    const lines = text.trim().split('\n');
    assert.equal(validateTranscript(text).messages, lines.length);
    for (const line of lines) {
        const {from, message} = JSON.parse(line);
        const wire = encode(from, message);
        assert.deepEqual(decode(from, wire), message);
        assert.throws(() => encode('consumer', message), FrameError);
    }
});
