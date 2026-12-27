import { on, once } from 'node:events';
import { isDeepStrictEqual as equal } from 'node:util';
import WebSocket from 'ws';
import { decode, FrameError } from '../../transport-bindings/validate.mjs';

// Only the fields used by this Guided consumer. The schemas validate the whole envelope.
type Target = { scope: string; id: string; instance?: string };
type Control = { target: Target; visible: boolean; enabled: boolean; availableOperations: string[] };
type Feature = { featureId: string; procedureId?: string; evidence: string };
type Step = { stepId: string; target: Target; evidence: string; completion: { scopeActive?: string; activated?: Target } };
type Page = { nextCursor?: string };
type Snapshot = Page & { revision: number; eventSeq: number; activeScopes: string[]; elements: Control[] };
type Selection = { profiles: string[]; locale: string };
type Ack = { commandId: string; sequence: number };
type Limits = { maxMessageBytes: number; maxTimeoutMs: number; maxPageSize: number };
type Replies = {
    capabilities: { supportedProtocolVersions: string[]; profiles: string[]; modes: string[]; locales: string[]; limits: Limits };
    negotiated: Selection & { version: string };
    sessionPending: { expiresInMs: number };
    sessionReady: Selection & { sessionId: string; mode: string; mapVersion: string; leaseMs: number };
    features: Page & { features: Feature[] };
    procedure: Page & { featureId: string; procedureId: string; steps: Step[] };
    uiSnapshot: Snapshot;
    commandAcknowledged: Ack;
    commandResult: Ack & { status: string; error?: string; observedRevision: number;
        result?: { event?: string; targetVisible?: boolean; explained?: boolean } };
    cancelAccepted: { commandId: string };
    sessionEnd: { reason: string };
};
type Envelope = { type: string; body: { requestId?: string; sessionId?: string; mapVersion?: string;
    eventSeq?: number; observedRevision?: number; reason?: string; error?: string } };
class Halt extends Error {}
function requireThat(condition: unknown, code = 'INVALID_RESPONSE'): asserts condition {
    if (!condition) throw new Halt(code);
}

const profiles = ['core', 'observe', 'catalog', 'guided'];
const version = '0.6.0', protocol = 'sematrail.consumer.v1';

export interface GuideOptions {
    endpoint: string;
    query: string;
    locale: string;
    token?: string;
    /** Stop the session or cancel the pending command immediately after wait acknowledgement. */
    onWait?: 'stop' | 'cancel';
}

export interface GuideResult {
    outcome: string;
    stopped: boolean;
    trace: string[];
}

/** Run a single Guided session. Each call owns its socket and all correlation state. */
export async function runGuide(options: GuideOptions): Promise<GuideResult> {
    const trace: string[] = [];
    try {
        return await connect(options, trace);
    } catch (error) {
        const outcome = error instanceof Halt ? error.message :
            error instanceof FrameError ? 'INVALID_FRAME' : 'TRANSPORT_ERROR';
        return { outcome, stopped: false, trace };
    }
}

async function guide(ws: WebSocket, options: GuideOptions, trace: string[]) {
    const { query, locale, onWait } = options;
    const incoming = on(ws, 'message', { close: ['close'], highWaterMark: 4, lowWaterMark: 1 });
    let count = 0, sequence = 0, eventSeq = 0, revision = 0;
    let sessionId: string | undefined, mapVersion: string | undefined;
    let limits: Limits = { maxMessageBytes: 262144, maxTimeoutMs: 15000, maxPageSize: 100 };
    let minimumEvent = 0, minimumRevision = 0;
    let deadline = Infinity, ended = false, invalidated = false;
    const commands = new Set<string>();

    function send(type: string, fields: object = {}) {
        requireThat(!ended && performance.now() < deadline, 'SESSION_EXPIRED');
        const requestId = 'r' + ++count;
        const text = JSON.stringify({ type, body: { schemaVersion: version, requestId, sessionId, ...fields } });
        decode('consumer', text, limits.maxMessageBytes);
        ws.send(text);
        trace.push('> ' + type + ('action' in fields ? ' ' + fields.action : ''));
        return requestId;
    }

    async function receive<K extends keyof Replies>(type: K, id: string, timeout = 5000): Promise<Replies[K]> {
        const until = Math.min(deadline, performance.now() + timeout);
        for (let i = 0; i < 128; i++) {
            requireThat(performance.now() < until, 'RESPONSE_TIMEOUT');
            const timer = setTimeout(() => ws.terminate(), until - performance.now());
            const next = await incoming.next().finally(() => clearTimeout(timer));
            requireThat(!next.done, 'CONNECTION_LOST');
            const [bytes, binary] = next.value;
            if (binary) throw new FrameError(1003);
            const message: Envelope = decode('host', bytes.toString(), limits.maxMessageBytes);
            const b = message.body;
            trace.push('< ' + message.type + (b.error ? ' ' + b.error : ''));
            if (message.type === 'sessionReady') requireThat(type === 'sessionReady' && !sessionId);
            else requireThat(b.sessionId === sessionId);
            if (b.mapVersion && mapVersion) requireThat(b.mapVersion === mapVersion);
            if (message.type === 'sessionEnd') {
                ended = true;
                if (b.reason !== 'stopped' || !b.requestId) throw new Halt('END_' + b.reason);
                requireThat(type === 'sessionEnd' && b.requestId === id);
            }
            // Stop supersedes in-flight replies. A late result must never advance the guide.
            if (type === 'sessionEnd' && message.type !== type && b.requestId !== id) continue;
            if (sessionId && b.eventSeq !== undefined && message.type !== 'uiSnapshot') {
                // A terminal notification can cross unseen events during local Stop.
                if (message.type === 'sessionEnd') requireThat(b.eventSeq > eventSeq);
                else if (b.eventSeq !== eventSeq + 1 || message.type === 'resyncRequired') {
                    minimumEvent = Math.max(eventSeq, b.eventSeq);
                    minimumRevision = Math.max(revision, b.observedRevision ?? 0);
                    eventSeq = minimumEvent;
                    revision = minimumRevision;
                    throw new Halt(message.type === 'resyncRequired' ? 'RESYNC_REQUIRED' : 'EVENT_GAP');
                }
                eventSeq = b.eventSeq;
                requireThat(b.observedRevision !== undefined && b.observedRevision >= revision);
                revision = b.observedRevision;
                if (message.type === 'stateChanged') { invalidated = true; continue; }
                if (message.type !== 'sessionEnd') throw new Halt('INTERRUPTED');
            }
            // A discarded command may complete before the recovery snapshot arrives.
            if (minimumEvent && message.type === 'commandResult' && b.requestId !== id) continue;
            requireThat(b.requestId === id);
            if (message.type === 'protocolError') throw new Halt(b.error);
            requireThat(message.type === type);
            return b as Replies[K];
        }
        throw new Halt('EVENT_LIMIT');
    }

    async function pages<K extends 'features' | 'procedure' | 'uiSnapshot', T>(
        request: string, fields: object, reply: K, items: (page: Replies[K]) => T[]
    ) {
        const all: T[] = [], cursors = new Set<string>();
        let cursor: string | undefined;
        do {
            const page = await receive(reply, send(request, { ...fields, cursor }));
            const chunk = items(page);
            requireThat(chunk.length <= limits.maxPageSize);
            all.push(...chunk);
            cursor = page.nextCursor;
            if (cursor) {
                requireThat(!cursors.has(cursor) && cursors.size < 32, 'PAGE_LIMIT');
                cursors.add(cursor);
            }
        } while (cursor);
        return all;
    }

    async function observe() {
        let first: Snapshot | undefined;
        const elements = await pages('getUiState', {}, 'uiSnapshot', page => {
            first ??= page;
            requireThat(page.revision >= Math.max(minimumRevision, revision) && page.eventSeq >= Math.max(minimumEvent, eventSeq) &&
                page.revision === first.revision && page.eventSeq === first.eventSeq &&
                equal(page.activeScopes, first.activeScopes), 'STALE_SNAPSHOT');
            return page.elements;
        });
        requireThat(first);
        const keys = elements.map(({ target: t }) => JSON.stringify([t.scope, t.id, t.instance]));
        requireThat(new Set(keys).size === elements.length, 'TARGET_AMBIGUOUS');
        revision = first.revision;
        eventSeq = first.eventSeq;
        invalidated = false;
        return { elements, activeScopes: first.activeScopes };
    }

    // A render can invalidate the read after a confirmed user event. Restart only
    // this observation, once, discarding any partial pages. Never replay a command.
    async function observeAfterEvent() {
        try { return await observe(); }
        catch (error) {
            if (!(error instanceof Halt) || error.message !== 'STALE_STATE') throw error;
        }
        try { return await observe(); }
        catch (error) {
            if (error instanceof Halt && error.message === 'STALE_STATE') throw new Halt('STALE_SNAPSHOT');
            throw error;
        }
    }

    async function run() {
        const caps = await receive('capabilities', send('describeCapabilities'));
        requireThat(caps.supportedProtocolVersions.includes(version), 'VERSION_MISMATCH');
        requireThat(profiles.every(p => caps.profiles.includes(p)) && caps.modes.includes('guided')
            && caps.locales.includes(locale), 'UNSUPPORTED_PROFILE');
        limits = caps.limits;
        const negotiated = await receive('negotiated', send('negotiate', { version, profiles, locale }));
        requireThat(negotiated.version === version && equal(negotiated.profiles, profiles) && negotiated.locale === locale);
        const grant = send('requestSession', { mode: 'guided' });
        const pending = await receive('sessionPending', grant);
        const ready = await receive('sessionReady', grant, pending.expiresInMs);
        requireThat(ready.mode === 'guided' && equal(ready.profiles, profiles) && ready.locale === locale);
        ({ sessionId, mapVersion } = ready);
        deadline = performance.now() + ready.leaseMs;

        let state = await observe();
        const matches = await pages('findFeatures', { query }, 'features', p => p.features);
        const feature = matches[0];
        requireThat(matches.length === 1 && feature?.procedureId && feature.evidence !== 'unresolved', 'NO_UNIQUE_PROCEDURE');
        const { featureId, procedureId } = feature;
        const steps = await pages('getProcedure', { featureId, procedureId, mapVersion }, 'procedure', p => {
            requireThat(p.featureId === featureId && p.procedureId === procedureId);
            return p.steps;
        });
        requireThat(new Set(steps.map(s => s.stepId)).size === steps.length);
        requireThat(steps.length > 0, 'UNSUPPORTED_STEP');
        for (const step of steps) {
            const { stepId, target, completion } = step;
            const scope = completion.scopeActive;
            requireThat(step.evidence !== 'unresolved' && (scope || equal(completion.activated, target)), 'UNSUPPORTED_STEP');
            if (scope) requireThat(!state.activeScopes.includes(scope), 'ALREADY_ACTIVE');
            const control = state.elements.find(item => equal(item.target, target));
            requireThat(state.activeScopes.includes(target.scope) && control?.visible && control.enabled && ['highlight', 'waitForUser'].every(
                op => control.availableOperations.includes(op)), 'UNAVAILABLE');
            const timeoutMs = Math.min(15000, limits.maxTimeoutMs);
            const expectedRevision = revision;
            async function command(action: 'highlight' | 'explain' | 'waitForUser' | 'executeSequence', payload?: object) {
                requireThat(!invalidated && revision === expectedRevision, 'STALE_STATE');
                const id = send('proposeCommand', { mapVersion, procedureId, stepId, target, expectedRevision, timeoutMs, action, payload });
                const ack = await receive('commandAcknowledged', id);
                requireThat(ack.sequence === ++sequence && !commands.has(ack.commandId));
                commands.add(ack.commandId);
                if ((action === 'waitForUser' || action === 'executeSequence') && onWait === 'stop') throw new Halt('STOP_REQUESTED');
                if ((action === 'waitForUser' || action === 'executeSequence') && onWait === 'cancel') {
                    const cancel = await receive('cancelAccepted', send('cancel', { commandId: ack.commandId }));
                    requireThat(cancel.commandId === ack.commandId);
                }
                const result = await receive('commandResult', id, timeoutMs + 1000);
                requireThat(result.sequence === ack.sequence && result.commandId === ack.commandId && result.observedRevision >= revision);
                revision = result.observedRevision;
                requireThat(result.status === 'succeeded', result.error);
                const proof = result.result;
                requireThat(action === 'highlight' ? proof?.targetVisible : action === 'explain' ? proof?.explained :
                    proof?.event === (scope ? 'scopeActive' : 'activated'), 'WRONG_EVIDENCE');
            }
            // The grant selects the procedure. Never supply arbitrary text or code to execute.
            if (control.availableOperations.includes('executeSequence')) {
                await command('executeSequence');
            } else {
                await command('highlight', { durationMs: 0 });
                if (control.availableOperations.includes('explain')) await command('explain');
                await command('waitForUser', completion);
            }
            // Activation attests a user event, never a successful business write.
            state = await observeAfterEvent();
            if (scope) requireThat(revision > expectedRevision && state.activeScopes.includes(scope), 'UNVERIFIED');
        }
        return 'OBSERVED';
    }

    let outcome: string;
    try {
        outcome = await run();
    } catch (error) {
        if (!(error instanceof Halt)) throw error;
        outcome = error.message;
        if (sessionId && !ended && ['STALE_STATE', 'EVENT_GAP', 'RESYNC_REQUIRED'].includes(outcome)) {
            try { await observe(); }
            catch (refreshError) {
                if (!(refreshError instanceof Halt)) throw refreshError;
                outcome = refreshError.message;
            }
        }
    }
    if (sessionId && !ended && ws.readyState === WebSocket.OPEN) {
        await receive('sessionEnd', send('stop'));
        return { outcome, stopped: true, trace };
    }
    return { outcome, stopped: false, trace };
}

async function connect(options: GuideOptions, trace: string[]) {
    const { endpoint, token, query, locale, onWait } = options;
    requireThat(endpoint && typeof query === 'string' && query.trim() &&
        typeof locale === 'string' && locale && [undefined, 'stop', 'cancel'].includes(onWait), 'ARGUMENTS');
    const url = new URL(endpoint);
    const local = ['127.0.0.1', '[::1]', 'localhost'].includes(url.hostname);
    requireThat(!url.username && !url.password && !url.search && !url.hash &&
        (url.protocol === 'wss:' || (local && url.protocol === 'ws:')), 'UNTRUSTED_ENDPOINT');
    requireThat(!token || url.protocol === 'wss:', 'TLS_REQUIRED');
    const ws = new WebSocket(url, protocol, {
        handshakeTimeout: 5000, followRedirects: false, perMessageDeflate: false, maxPayload: 262144,
        headers: token ? { Authorization: 'Bearer ' + token } : {}
    });
    try {
        await once(ws, 'open');
        requireThat(ws.protocol === protocol, 'NO_SUBPROTOCOL');
        return await guide(ws, options, trace);
    } catch (error) {
        if (error instanceof FrameError) ws.close(error.code);
        throw error;
    } finally {
        ws.on('error', () => {});
        ws.close();
        setTimeout(() => ws.terminate(), 1000).unref();
    }
}
