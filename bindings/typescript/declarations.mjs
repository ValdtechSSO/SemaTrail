// Static shapes for the seven versioned schemas. Runtime decode additionally checks
// constraints such as lengths, ranges, uniqueness, conditions and closed objects.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const dir = new URL('../../schemas/0.5.0/', import.meta.url);
const docs = readdirSync(dir).sort().map(f => JSON.parse(readFileSync(new URL(f, dir))));
const names = new Map();
for (const doc of docs) {
    for (const key of Object.keys(doc.$defs)) {
        const name = key[0].toUpperCase() + key.slice(1);
        names.set(doc.$id + '#/$defs/' + key, name);
    }
}
if (new Set(names.values()).size !== names.size) throw new Error('Duplicate schema type');

function render(node, id) {
    if (node.$ref) {
        const name = names.get(new URL(node.$ref, id).href);
        if (!name) throw new Error('Unknown reference ' + node.$ref);
        return name;
    }
    if (Object.hasOwn(node, 'const')) return JSON.stringify(node.const);
    if (node.enum) return node.enum.map(v => JSON.stringify(v)).join(' | ');
    if (node.oneOf) return node.oneOf.map(branch => render(branch, id)).join('\n  | ');
    if (node.type === 'array') return 'Array<' + render(node.items, id) + '>';
    if (node.type === 'integer') return 'number';
    if (['boolean', 'string'].includes(node.type)) return node.type;
    if (node.type === 'object') {
        return '{ ' + Object.entries(node.properties).map(([field, sub]) =>
            JSON.stringify(field) + (node.required?.includes(field) ? '' : '?') +
            ': ' + render(sub, id)).join('; ') + ' }';
    }
    throw new Error('Unsupported schema shape in ' + id);
}

const lines = ['// Generated from SemaTrail 0.5.0. Validate all incoming messages with decode().'];
for (const doc of docs) {
    for (const [key, definition] of Object.entries(doc.$defs)) {
        const name = names.get(doc.$id + '#/$defs/' + key);
        lines.push('export type ' + name + ' = ' + render(definition, doc.$id) + ';');
    }
}
lines.push(
    "export { runGuide, type GuideOptions, type GuideResult } from './bindings/typescript/guide.js';",
    "export const protocolVersion: '0.5.0';",
    "export type Role = 'host' | 'consumer' | 'surface' | 'controller';",
    "export type Message<R extends Role = Role> = R extends 'host' ? Host : R extends 'surface' ? Surface : R extends 'controller' ? Controller : Consumer;",
    "export class FrameError extends globalThis.Error { constructor(code: number); code: number }",
    "export class TranscriptError extends globalThis.Error { constructor(code: string | number, line?: number); code: string | number; line?: number }",
    "export function decode<R extends Role>(role: R, text: string, limit?: number): Message<R>;",
    "export function encode<R extends Role>(role: R, message: Message<NoInfer<R>>, limit?: number): string;",
    "export function validateTranscript(text: string): { messages: number; protocolVersion: typeof protocolVersion };"
);
writeFileSync(process.argv[2], lines.join('\n') + '\n');
