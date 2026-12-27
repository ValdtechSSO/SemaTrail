#!/usr/bin/env node
import { createReadStream } from 'node:fs';
import { decode, validateTranscript, protocolVersion, FrameError, TranscriptError } from './index.mjs';

const usage = 'sematrail validate (--from consumer|host|surface|controller | --transcript) <file|->';
const [command, mode, value, file, ...extra] = process.argv.slice(2);
const transcript = mode === '--transcript';
const source = transcript ? value : file;

async function readInput(stream, limit) {
    const chunks = [];
    let size = 0;
    for await (const chunk of stream) {
        size += chunk.length;
        if (size > limit) throw new FrameError(1009);
        chunks.push(chunk);
    }
    try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(Buffer.concat(chunks)); }
    catch { throw new FrameError(1007); }
}

if (command === '--help') console.log(usage);
else if (command !== 'validate' || !source || extra.length ||
    (transcript ? file !== undefined : mode !== '--from' || !['consumer', 'host', 'surface', 'controller'].includes(value))) {
    console.error(usage);
    process.exitCode = 2;
} else {
    try {
        const input = await readInput(source === '-' ? process.stdin : createReadStream(source),
            transcript ? 8388608 : 262144);
        const summary = transcript ? validateTranscript(input) :
            { protocolVersion, from: value, type: decode(value, input).type, messages: 1 };
        console.log(JSON.stringify({ valid: true, ...summary }));
    } catch (error) {
        const known = error instanceof FrameError || error instanceof TranscriptError;
        console.error(JSON.stringify({ valid: false, code: known ? error.code : 'INPUT', line: error.line }));
        process.exitCode = known ? 1 : 2;
    }
}
