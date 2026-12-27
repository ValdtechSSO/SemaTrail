// One synthetic surface. All consent and interaction decisions originate here.
import { randomBytes } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { WebSocket, WebSocketServer } from 'ws';
import { decode, FrameError } from '../../transport-bindings/validate.mjs';

const scenario = process.argv[2] ?? 'guided';
const scenarios = ['guided', 'denied', 'stale', 'render', 'unstable', 'timeout', 'pending', 'revoked', 'changed',
    'hidden', 'disabled', 'missing', 'ambiguous', 'scope', 'gone', 'map-drift', 'duplicate-event',
    'resync', 'unknown', 'lost-result', 'foreign-event', 'wrong-proof', 'wrong-command', 'wrong-session', 'false-success', 'no-permission',
    'mismatch', 'no-echo', 'gap', 'fragmented', 'disconnected', 'late-result', 'paged', 'page-drift'];
if (!scenarios.includes(scenario)) throw new Error('Unknown fixture');
const token = 'sematrail.consumer.v1';
const server = new WebSocketServer({
    host: '127.0.0.1', port: 0, path: '/assistance', maxPayload: 262144, perMessageDeflate: false,
    verifyClient: ({ req }, done) => done(req.headers['sec-websocket-protocol'] === token, 400),
    handleProtocols: () => scenario === 'no-echo' ? false : token
});
server.on('listening', () => console.log('ws://127.0.0.1:' + server.address().port + '/assistance'));
server.on('connection', simulate);
let controller;

function simulate(ws, request) {
    const version = '0.3.0', profiles = ['core', 'observe', 'catalog', 'guided'], locale = 'es-ES';
    let selected, mode, observed = false;
    const limits = { maxMessageBytes: 262144, maxPageSize: 10, maxTimeoutMs: scenario === 'timeout' ? 100 : 3000,
        dedupeSeconds: 60, maxPendingEvents: 8 };
    // Vary opaque identifiers to detect clients replaying the published transcript.
    const variant = scenario === 'changed';
    const mapVersion = variant ? 'map-012' : 'map-007';
    const feature = { featureId: variant ? 'people.add' : 'customers.create', title: 'Crear cliente',
        aliases: ['Añadir cliente'], procedureId: variant ? 'new-person' : 'customers.create.guided', evidence: 'declared' };
    const target = variant ? { scope: 'people', id: 'add', instance: 'i1' }
        : { scope: 'customers.list', id: 'customers.create.open' };
    const dialog = variant ? 'people.editor' : 'customers.create.dialog';
    const step = { stepId: variant ? 'show' : 'open-editor', target, explanation: 'Pulsa «Nuevo cliente».',
        completion: { scopeActive: dialog }, evidence: 'declared' };
    const operations = scenario === 'no-permission' ? ['highlight'] : ['highlight', 'explain', 'waitForUser'];
    let phase = 'connected', sessionId, sequence = 0, eventSeq = 0, revision = variant ? 35 : 67;
    let opened = false, removed = false, pending, consentTimer, leaseTimer, actionTimer, page;
    const history = new Map();
    const attempts = new Map();

    function send(type, requestId, fields = {}) {
        const text = JSON.stringify({ type, body: { schemaVersion: version, requestId, sessionId, ...fields } });
        decode('host', text);
        if (ws.readyState !== WebSocket.OPEN) return;
        if (scenario === 'fragmented' && type === 'features') {
            const bytes = Buffer.from(text);
            const split = bytes.indexOf('ñ') + 1;
            ws.send(bytes.subarray(0, split), { binary: false, fin: false });
            ws.send(bytes.subarray(split), { binary: false, fin: true });
        } else ws.send(text);
    }
    function reject(id, error) {
        send('protocolError', id, { error, retryable: error === 'STALE_STATE', outcomeKnown: true });
    }
    function release() {
        phase = 'ended';
        clearTimeout(consentTimer);
        clearTimeout(leaseTimer);
        clearTimeout(actionTimer);
        pending = undefined;
        attempts.clear();
        if (controller === ws) controller = undefined;
    }
    function end(reason, requestId) {
        release();
        send('sessionEnd', requestId, { reason, observedRevision: watermark(), eventSeq: ++eventSeq });
        ws.close(1000);
    }
    function watermark() { return selected.includes('observe') ? revision : 0; }
    function consent(id) {
        if (phase !== 'pending' || ws.readyState !== WebSocket.OPEN) return;
        if (scenario === 'denied' || (mode === 'guided' && controller)) {
            reject(id, controller ? 'BUSY' : 'NOT_AUTHORIZED');
            release();
            ws.close(1000);
            return;
        }
        if (mode === 'guided') controller = ws;
        phase = 'ready';
        sessionId = randomBytes(16).toString('hex');
        send('sessionReady', id, { appId: 'fictional-saas', buildId: 'demo-2', mapVersion, profiles: selected,
            locale, mode, eventSeq, leaseMs: 30000 });
        leaseTimer = setTimeout(() => end('expired'), 30000);
    }
    let invalidatedRead = false, highlighted = false, confirmed = false;
    function snapshot(id, cursor) {
        if (opened && (scenario === 'unstable' || (scenario === 'render' && !invalidatedRead))) {
            invalidatedRead = true;
            send('stateChanged', undefined, { eventSeq: ++eventSeq, observedRevision: ++revision });
            return reject(id, 'STALE_STATE');
        }
        const activeScopes = opened ? [target.scope, dialog] : [target.scope];
        if (cursor) {
            if (page?.cursor !== cursor || page.revision !== revision) return reject(id, 'STALE_STATE');
            page = undefined;
            if (scenario === 'page-drift') revision++;
        } else if (['paged', 'page-drift'].includes(scenario)) {
            page = { cursor: randomBytes(12).toString('hex'), revision };
            return send('uiSnapshot', id, { revision, eventSeq, elements: [], activeScopes,
                partial: true, nextCursor: page.cursor });
        }
        const visible = scenario !== 'hidden', enabled = scenario !== 'disabled';
        const allowed = mode === 'guided' && visible && enabled;
        const elements = removed || scenario === 'missing' ? [] : opened ? [
            { target: { scope: dialog, id: 'name' }, role: 'textbox', visible: true, enabled: true, availableOperations: [] }
        ] : [{ target, role: 'button', visible, enabled, availableOperations: allowed ? operations : [] }];
        if (scenario === 'ambiguous') elements.push({ ...elements[0], label: 'Duplicate' });
        if (scenario === 'scope') activeScopes.length = 0;
        observed = true;
        if (opened && highlighted) confirmed = true;
        send('uiSnapshot', id, { revision, eventSeq, elements, partial: false,
            activeScopes,
            sessionId: scenario === 'wrong-session' ? 'different' : sessionId });
    }

    function finish(fields) {
        clearTimeout(actionTimer);
        const { id, ack } = pending;
        pending = undefined;
        const result = { ...ack, observedRevision: revision, ...fields };
        attempts.get(id).result = result;
        if (scenario !== 'lost-result') send('commandResult', id, result);
    }
    function interact() {
        if (scenario === 'revoked') return end('revoked');
        if (scenario === 'disconnected') return ws.terminate();
        // The only simulated user action. A visual command never mutates UI state.
        opened = scenario !== 'false-success';
        revision += 4;
        if (scenario === 'gap') eventSeq++;
        if (scenario === 'foreign-event')
            return send('stateChanged', undefined, { sessionId: 'foreign', eventSeq: ++eventSeq, observedRevision: revision });
        if (scenario === 'duplicate-event') {
            send('stateChanged', undefined, { eventSeq: ++eventSeq, observedRevision: revision });
            eventSeq--;
        }
        if (scenario === 'resync')
            send('resyncRequired', undefined, { eventSeq: ++eventSeq, observedRevision: revision });
        send('stateChanged', undefined, { eventSeq: ++eventSeq, observedRevision: revision });
        finish({ status: 'succeeded', result: { event: scenario === 'wrong-proof' ? 'activated' : 'scopeActive' } });
    }
    function propose(b) {
        const id = b.requestId;
        if (pending) return reject(id, 'BUSY');
        if (!observed) return reject(id, 'RESYNC_REQUIRED');
        if (scenario === 'gone') removed = true;
        if (scenario === 'stale' && !removed) { revision++; removed = true; }
        if (b.expectedRevision !== revision) return reject(id, 'STALE_STATE');
        if (removed || opened || !equal(b.target, target)) return reject(id, 'TARGET_NOT_FOUND');
        if (scenario === 'hidden') return reject(id, 'TARGET_NOT_VISIBLE');
        if (scenario === 'disabled') return reject(id, 'TARGET_DISABLED');
        if (b.mapVersion !== mapVersion || b.procedureId !== feature.procedureId || b.stepId !== step.stepId ||
            !operations.includes(b.action) || b.timeoutMs > limits.maxTimeoutMs ||
            (b.action === 'waitForUser' && !equal(b.payload, step.completion))) return reject(id, 'INVALID_MESSAGE');
        const ack = { commandId: 'cmd' + (++sequence), sequence };
        pending = { id, ack };
        attempts.set(id, pending);
        send('commandAcknowledged', id, ack);
        if (scenario === 'unknown') return finish({ status: 'outcomeUnknown', error: 'OUTCOME_UNKNOWN' });
        if (b.action === 'highlight') highlighted = true;
        if (b.action !== 'waitForUser') {
            return finish({ status: 'succeeded', result: b.action === 'explain' ? { explained: true } : { targetVisible: true },
                ...(scenario === 'wrong-command' ? { commandId: 'unrelated' } : {}) });
        }
        // Keep processing frames while the simulated surface is waiting.
        const wait = ['timeout', 'pending', 'late-result'].includes(scenario) || b.timeoutMs <= 25;
        actionTimer = wait
            ? setTimeout(() => finish({ status: 'timedOut', error: 'TIMEOUT' }), b.timeoutMs)
            : setTimeout(interact, 25);
    }

    function handle({ type, body: b }) {
        const id = b.requestId;
        if (phase === 'ended') return;
        if (b.sessionId !== sessionId || (sessionId && mode === 'guided' && controller !== ws)) return ws.close(1008);
        if (['ready', 'paused'].includes(phase) && type === 'stop') {
            if (scenario === 'late-result' && pending) finish({ status: 'succeeded', result: { event: 'scopeActive' } });
            if (confirmed) console.log('OBSERVED_AND_STOPPED');
            return end('stopped', id);
        }
        if (history.has(id)) {
            if (phase === 'paused') return reject(id, 'INVALID_MESSAGE');
            const attempt = attempts.get(id);
            if (!attempt || !equal(history.get(id), b) || type !== 'proposeCommand') return reject(id, 'COMMAND_CONFLICT');
            return attempt.result ? send('commandResult', id, attempt.result) : send('commandAcknowledged', id, attempt.ack);
        }
        if (history.size >= 128) return ws.close(1008);
        history.set(id, b);
        if (phase === 'connected' && type === 'describeCapabilities') {
            phase = 'described';
            return send('capabilities', id, { supportedProtocolVersions: [version], profiles, modes: ['readOnly', 'guided'], locales: [locale], limits });
        }
        if (phase === 'described' && type === 'negotiate') {
            if (b.version !== version) { reject(id, 'VERSION_MISMATCH'); return ws.close(1002); }
            if (!b.profiles.includes('core') || (b.profiles.includes('guided') && !profiles.every(p => b.profiles.includes(p)))) return reject(id, 'UNSUPPORTED_PROFILE');
            if (b.locale !== locale) return reject(id, 'INVALID_MESSAGE');
            selected = b.profiles;
            phase = 'negotiated';
            return send('negotiated', id, { version, profiles: selected, locale: scenario === 'mismatch' ? 'fr-FR' : locale });
        }
        if (phase === 'negotiated' && type === 'requestSession') {
            mode = selected.includes('guided') ? 'guided' : 'readOnly';
            if (b.mode !== mode) return reject(id, 'UNSUPPORTED_MODE');
            phase = 'pending';
            send('sessionPending', id, { expiresInMs: 3000 });
            consentTimer = setTimeout(() => consent(id), 10);
            return;
        }
        if (phase === 'ready' && type === 'pause') {
            phase = 'paused';
            observed = false;
            page = undefined;
            if (pending) finish({ status: 'cancelled', error: 'USER_INTERRUPTED' });
            return send('sessionPaused', id, { eventSeq: ++eventSeq, observedRevision: watermark() });
        }
        if (phase === 'paused' && type === 'resume') {
            phase = 'ready';
            return send('sessionResumed', id, { eventSeq: ++eventSeq, observedRevision: watermark() });
        }
        if (phase !== 'ready' && !(phase === 'paused' && type === 'getCommandResult'))
            return reject(id, 'INVALID_MESSAGE');
        if ((type === 'getUiState' && !selected.includes('observe')) ||
            (['findFeatures', 'getProcedure'].includes(type) && !selected.includes('catalog')) ||
            (['proposeCommand', 'getCommandResult', 'cancel'].includes(type) && mode !== 'guided'))
            return reject(id, 'NOT_AUTHORIZED');
        if (b.cursor && type !== 'getUiState') return reject(id, 'NOT_FOUND');
        switch (type) {
            case 'getUiState': return snapshot(id, b.cursor);
            case 'findFeatures':
                return send('features', id, { mapVersion: scenario === 'map-drift' ? 'other' : mapVersion, partial: false,
                    features: !b.query || [feature.title, ...feature.aliases].includes(b.query) ? [feature] : [] });
            case 'getProcedure':
                if (b.mapVersion !== mapVersion || b.featureId !== feature.featureId || b.procedureId !== feature.procedureId)
                    return reject(id, 'NOT_FOUND');
                return send('procedure', id, { featureId: feature.featureId, procedureId: feature.procedureId,
                    mapVersion, partial: false, steps: [step] });
            case 'proposeCommand': return propose(b);
            case 'getCommandResult': {
                const attempt = [...attempts.values()].find(a => a.ack.commandId === b.commandId);
                if (!attempt) return reject(id, 'NOT_FOUND');
                return attempt.result ? send('commandResult', id, attempt.result) : send('commandAcknowledged', id, attempt.ack);
            }
            case 'cancel':
                if (pending?.ack.commandId !== b.commandId) return reject(id, 'NOT_FOUND');
                send('cancelAccepted', id, { commandId: b.commandId });
                return finish({ status: 'cancelled', error: 'USER_INTERRUPTED' });
            default: return reject(id, 'INVALID_MESSAGE');
        }
    }

    ws.on('message', (bytes, binary) => {
        if (binary) return ws.close(1003);
        let message;
        try { message = decode('consumer', bytes.toString()); }
        catch (error) {
            if (error instanceof FrameError) return ws.close(error.code);
            throw error;
        }
        handle(message);
    });
    ws.on('error', release);
    ws.on('close', release);
    request.socket.setTimeout(35000, () => ws.terminate());
}
