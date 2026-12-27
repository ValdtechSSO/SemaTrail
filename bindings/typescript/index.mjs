import { decode, decodeRecord, FrameError } from './transport-bindings/validate.mjs';
import { checkTranscript } from './transport-bindings/transcript.mjs';
export { decode, FrameError };
export { runGuide } from './bindings/typescript/guide.js';

export const protocolVersion = '0.4.0';

export function encode(role, message, limit) {
    let text;
    try {
        text = JSON.stringify(message, (_, value) => {
            if (typeof value === 'number' && !Number.isSafeInteger(value)) throw new FrameError(1002);
            return value;
        });
    } catch { throw new FrameError(1002); }
    decode(role, text, limit);
    return text;
}

export class TranscriptError extends Error {
    constructor(code, line) {
        super('Invalid SemaTrail transcript');
        this.code = code;
        this.line = line;
    }
}

// One complete session in the form used by examples/*.jsonl.
// Never return the input, tokens or assertion values in diagnostics.
export function validateTranscript(text) {
    if (typeof text !== 'string' || Buffer.byteLength(text) > 8388608)
        throw new TranscriptError('INPUT_LIMIT');
    const lines = text.split(/\r?\n/);
    if (lines.at(-1) === '') lines.pop();
    if (!lines.length || lines.length > 10000) throw new TranscriptError('RECORD_COUNT');
    const records = lines.map((line, i) => {
        try { return decodeRecord(line); }
        catch (error) { throw new TranscriptError(error instanceof FrameError ? error.code : 'RECORD', i + 1); }
    });
    let line;
    try { checkTranscript(records, n => { line = n; }); }
    catch { throw new TranscriptError('SEQUENCE', line); }
    return { messages: records.length, protocolVersion };
}
