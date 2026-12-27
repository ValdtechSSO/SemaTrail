// Stateless validation of the public documents. No scenario, correlation or session logic.
import { readFileSync, readdirSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import { createScanner, SyntaxKind, parseTree } from 'jsonc-parser';

const directory = new URL('../schemas/0.7.0/', import.meta.url);
const ajv = new Ajv({ strict: true, ownProperties: true });
for (const name of readdirSync(directory)) {
    ajv.addSchema(JSON.parse(readFileSync(new URL(name, directory), 'utf8')));
}
const formats = new Map(['consumer', 'host', 'surface', 'controller'].map(role => [
    role, ajv.getSchema('https://raw.githubusercontent.com/ValdtechSSO/SemaTrail/0.7.0/schemas/0.7.0/message.schema.json#/$defs/' + role)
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
    if (!formats.has(role)) throw new FrameError(1008);
    if (typeof text !== 'string') throw new FrameError(1002);
    if (!Number.isSafeInteger(limit) || limit < 1 || Buffer.byteLength(text) > Math.min(limit, 262144))
        throw new FrameError(1009);
    const message = parse(text, 12);
    if (!formats.get(role)(message)) throw new FrameError(1008);
    if (role === 'controller' && message.type === 'sessionReady' && (message.body.stateOnQuestion || message.body.stateAfterWait) && message.body.mode !== 'guided')
        throw new FrameError(1008);
    const snapshot = message.type === 'uiSnapshot' ? message.body : ['commandResult','userMessage'].includes(message.type) ? message.body.state : undefined;
    if (role === 'surface' && snapshot) {
        if (message.type === 'userMessage' && (snapshot.partial || snapshot.sessionId !== message.body.sessionId))
            throw new FrameError(1008);
        if (message.type === 'commandResult') {
            const { sessionId, observedRevision, status, result } = message.body;
            if (status !== 'succeeded' || snapshot.sessionId !== sessionId || snapshot.partial ||
                snapshot.revision !== observedRevision || result?.actions !== undefined || result?.targetVisible !== undefined ||
                !['activated','gone','visible','enabled','scopeActive','routeActive'].includes(result?.event)) throw new FrameError(1008);
        }
        const ids = new Set();
        for (const element of snapshot.elements) {
            const id = JSON.stringify([element.scope, element.id, element.instance]);
            if (ids.has(id) || (element.visible && element.revealedBy)) throw new FrameError(1008);
            ids.add(id);
        }
    }
    if (role === 'surface' && message.type === 'commandResult' && message.body.result?.steps) {
        const {status, result: {steps, event, actions, targetVisible, routeId}} = message.body;
        const order = ['moveCursor', 'highlight', 'explain', 'waitForUser'];
        if (actions !== undefined || targetVisible !== undefined) throw new FrameError(1008);
        for (const [i, step] of steps.entries()) {
            const last = i === steps.length - 1;
            const early = last && i > 0 && step.action === 'waitForUser' && event === 'activated';
            if ((!early && step.action !== order[i]) || step.status !== (last ? status : 'succeeded'))
                throw new FrameError(1008);
        }
        if (status === 'succeeded'
            ? steps.at(-1).action !== 'waitForUser' || !['activated','gone','enabled','visible','scopeActive','routeActive'].includes(event)
            : event !== undefined || routeId !== undefined) throw new FrameError(1008);
    }
    return message;
}

// Preserve the exact message slice for byte limits and lexical validation.
export function decodeRecord(text) {
    const record = parse(text, 13);
    if (!record || typeof record !== 'object' || Object.keys(record).length !== 2 ||
        !Object.hasOwn(record, 'message') || !Object.hasOwn(record, 'from')) throw new FrameError(1002);
    const node = parseTree(text).children.find(p => p.children[0].value === 'message').children[1];
    return { from: record.from, message: decode(record.from, text.slice(node.offset, node.offset + node.length)) };
}

function parse(text, depth) {
    const scanner = createScanner(text, true);
    const stack = [];
    let lastString;
    for (let token = scanner.scan(); token !== SyntaxKind.EOF; token = scanner.scan()) {
        if (scanner.getTokenError()) throw new FrameError(1002);
        switch (token) {
            case SyntaxKind.OpenBraceToken:
            case SyntaxKind.OpenBracketToken:
                if (stack.length === depth) throw new FrameError(1002);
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
    try { return JSON.parse(text); } catch { throw new FrameError(1002); }
}
