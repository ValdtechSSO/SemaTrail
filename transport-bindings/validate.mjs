// Stateless validation of the public documents. No scenario, correlation or session logic.
import { readFileSync, readdirSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { createScanner, SyntaxKind } from 'jsonc-parser';

const directory = new URL('../schemas/0.3.0/', import.meta.url);
const ajv = new Ajv({ strict: true, ownProperties: true });
for (const name of readdirSync(directory)) {
    ajv.addSchema(JSON.parse(readFileSync(new URL(name, directory), 'utf8')));
}
const formats = new Map(['consumer', 'host'].map(role => [
    role, ajv.getSchema('https://raw.githubusercontent.com/ValdtechSSO/SemaTrail/0.3.0/schemas/0.3.0/message.schema.json#/$defs/' + role)
]));

export class FrameError extends Error {
    constructor(code) {
        super('Invalid SemaTrail frame');
        this.code = code;
    }
}

// ws checks UTF-8 before delivery. Check lexical constraints before JSON.parse loses
// duplicate keys, numeric spelling and the original nesting structure.
export function decode(role, text, limit = 262144) {
    if (Buffer.byteLength(text) > Math.min(limit, 262144)) throw new FrameError(1009);
    const scanner = createScanner(text, true);
    const stack = [];
    let lastString;
    for (let token = scanner.scan(); token !== SyntaxKind.EOF; token = scanner.scan()) {
        if (scanner.getTokenError()) throw new FrameError(1002);
        switch (token) {
            case SyntaxKind.OpenBraceToken:
            case SyntaxKind.OpenBracketToken:
                if (stack.length === 12) throw new FrameError(1002);
                stack.push(new Set());
                break;
            case SyntaxKind.CloseBraceToken:
            case SyntaxKind.CloseBracketToken:
                stack.pop();
                break;
            case SyntaxKind.StringLiteral:
                lastString = scanner.getTokenValue();
                if (!lastString.isWellFormed()) throw new FrameError(1007);
                break;
            case SyntaxKind.ColonToken: {
                const keys = stack.at(-1);
                if (!keys || keys.has(lastString)) throw new FrameError(1002);
                keys.add(lastString);
                break;
            }
            case SyntaxKind.NumericLiteral:
                if (!/^-?[0-9]+$/.test(scanner.getTokenValue())) throw new FrameError(1002);
        }
    }
    let message;
    try { message = JSON.parse(text); } catch { throw new FrameError(1002); }
    if (!formats.get(role)(message)) throw new FrameError(1008);
    return message;
}
