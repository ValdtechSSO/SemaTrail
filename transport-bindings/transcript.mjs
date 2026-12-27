import assert from 'node:assert/strict';

// These invariants check the authored examples. They do not authenticate a peer or implement a host.
const replies = {
    describeCapabilities: ['capabilities'], negotiate: ['negotiated'],
    requestSession: ['sessionPending', 'sessionReady'], getUiState: ['uiSnapshot'],
    findFeatures: ['features'], getProcedure: ['procedure'], pause: ['sessionPaused'],
    resume: ['sessionResumed'], cancel: ['cancelAccepted'], stop: ['sessionEnd'],
    proposeCommand: ['commandAcknowledged', 'commandResult'],
    getCommandResult: ['commandAcknowledged', 'commandResult']
};

export function checkTranscript(records, at = () => {}) {
    if (records[0]?.from === 'surface') return checkSurface(records, at);
    assert.ok(records.every(r => r.from === 'consumer' || r.from === 'host'));
    const messages = records.map(r => r.message);
    assert.deepEqual(messages.slice(0, 6).map(m => m.type), [
        'describeCapabilities', 'capabilities', 'negotiate', 'negotiated', 'requestSession', 'sessionPending'
    ]);
    const offer = messages[1].body;
    const selection = messages[2].body;
    at(3);
    assert.ok(offer.supportedProtocolVersions.includes(selection.version));
    assert.ok(selection.profiles.every(profile => offer.profiles.includes(profile)));
    assert.ok(offer.locales.includes(selection.locale));
    at(4);
    assert.deepEqual(messages[3].body, selection);
    at(5);
    assert.ok(offer.modes.includes(messages[4].body.mode));
    assert.equal(messages[4].body.mode, selection.profiles.includes('guided') ? 'guided' : 'readOnly');
    const requests = new Map();
    const commands = new Map();
    let session, snapshot, procedure, active, paused = false, ended = false;
    let lastEvent = 0, lastCommand = 0;
    for (const [index, { from, message: { type, body: b } }] of records.entries()) {
        at(index + 1);
        if (index === 6) assert.ok(type === 'sessionReady' || type === 'protocolError');
        if (index > 6) assert.ok(!['describeCapabilities', 'negotiate', 'requestSession'].includes(type));
        assert.ok(!ended, 'message after end');
        if (from === 'consumer') {
            if (paused) assert.ok(['resume', 'stop', 'getCommandResult'].includes(type));
            if (type === 'resume') assert.ok(paused);
            if (type === 'cancel') assert.equal(active?.commandId, b.commandId);
            if (type === 'getUiState') assert.ok(session?.profiles.includes('observe'));
            if (['findFeatures', 'getProcedure'].includes(type)) assert.ok(session?.profiles.includes('catalog'));
            assert.ok(!requests.has(b.requestId), 'duplicate example request');
            requests.set(b.requestId, { type, body: b });
        } else if (b.requestId) {
            const request = requests.get(b.requestId);
            assert.ok(request && !request.done, 'unknown or completed request');
            assert.ok(type === 'protocolError' || replies[request.type].includes(type), 'wrong response type');
            if (type === 'sessionPending') assert.equal(index, 5);
            if (type === 'commandAcknowledged') assert.ok(!request.acknowledged);
            request.acknowledged = type === 'commandAcknowledged';
            request.done = !(type === 'sessionPending' ||
                (type === 'commandAcknowledged' && request.type === 'proposeCommand'));
            if (type === 'cancelAccepted') assert.equal(b.commandId, request.body.commandId);
        }
        if (type === 'sessionReady') {
            assert.equal(index, 6);
            assert.ok(!session);
            assert.equal(requests.get(b.requestId).type, 'requestSession');
            assert.equal(b.mode, requests.get(b.requestId).body.mode);
            assert.deepEqual(b.profiles, selection.profiles);
            assert.equal(b.locale, selection.locale);
            session = b;
        }
        if (b.sessionId) {
            assert.equal(b.sessionId, session?.sessionId, 'unbound session');
            if (b.mapVersion) assert.equal(b.mapVersion, session.mapVersion, 'map drift');
        }
        if (type === 'uiSnapshot') {
            assert.ok(session.profiles.includes('observe'));
            const keys = b.elements.map(({ target: t }) => JSON.stringify([t.scope, t.id, t.instance]));
            assert.equal(new Set(keys).size, keys.length, 'duplicate target');
        }
        if (type === 'features' || type === 'procedure') assert.ok(session.profiles.includes('catalog'));
        if (type === 'procedure') {
            assert.equal(new Set(b.steps.map(s => s.stepId)).size, b.steps.length, 'duplicate step');
            const query = requests.get(b.requestId).body;
            assert.equal(b.procedureId, query.procedureId);
            assert.equal(b.featureId, query.featureId);
        }
        if (type === 'sessionEnd') {
            if (b.reason === 'stopped') assert.equal(requests.get(b.requestId)?.type, 'stop');
            ended = true;
            active = undefined; // Session termination supersedes any missing command result.
        }
        if (type === 'sessionPaused') paused = true;
        if (type === 'sessionResumed') paused = false;
        if (type === 'uiSnapshot') {
            assert.equal(b.eventSeq, lastEvent);
            snapshot = b;
        } else if (b.eventSeq !== undefined && type !== 'sessionReady') {
            if (type === 'sessionEnd') assert.ok(b.eventSeq > lastEvent);
            else assert.equal(b.eventSeq, ++lastEvent, 'event gap');
            snapshot = undefined;
        }
        if (type === 'procedure') procedure = b;
        if (type === 'proposeCommand') {
            assert.ok(!paused && !active && session.mode === 'guided' && session.profiles.includes('guided'), 'controller unavailable');
            assert.equal(b.expectedRevision, snapshot?.revision, 'stale revision');
            assert.equal(b.procedureId, procedure.procedureId);
            const step = procedure.steps.find(s => s.stepId === b.stepId);
            assert.deepEqual(b.target, step.target, 'target outside step');
            const element = snapshot.elements.find(e => e.target.scope === b.target.scope &&
                e.target.id === b.target.id && e.target.instance === b.target.instance);
            assert.ok(element?.availableOperations.includes(b.action), 'action unavailable');
            if (b.action === 'waitForUser') assert.deepEqual(b.payload, step.completion);
            active = b;
        }
        if (type === 'protocolError') {
            if (!session) ended = true;
            if (b.requestId === active?.requestId) active = undefined;
        }
        if (type === 'commandAcknowledged' || type === 'commandResult') {
            const request = requests.get(b.requestId);
            if (request.type === 'getCommandResult') {
                assert.equal(request.body.commandId, b.commandId);
                assert.equal(commands.get(b.commandId), b.sequence);
                continue;
            }
            assert.equal(active?.requestId, b.requestId, 'wrong request');
            if (type === 'commandAcknowledged') {
                assert.ok(!commands.has(b.commandId));
                assert.equal(b.sequence, ++lastCommand);
                commands.set(b.commandId, b.sequence);
                active = { ...active, commandId: b.commandId };
            } else {
                assert.equal(active.commandId, b.commandId, 'wrong command');
                assert.equal(commands.get(b.commandId), b.sequence);
                if (b.status === 'succeeded') {
                    if (active.action === 'waitForUser' || active.action === 'executeSequence') {
                        const predicate = active.payload ?? procedure.steps.find(s => s.stepId === active.stepId).completion;
                        assert.equal(b.result.event, predicate.anyActivated ? 'activated' : Object.keys(predicate)[0]);
                    }
                    else if (active.action === 'explain') assert.ok(b.result.explained);
                    else assert.ok(b.result.targetVisible);
                }
                active = undefined;
            }
        }
    }
    assert.ok(ended && !active, 'incomplete example');
}

// Complete UI examples, including cancellation races. A receipt is never an outcome.
function checkSurface(records, at) {
    const [start, ready] = records;
    assert.equal(start.message.type, 'sessionStart');
    assert.equal(ready.message.type, 'sessionReady');
    if (ready.message.body.stateAfterWait) {
        assert.equal(start.message.body.stateAfterWait, true);
        assert.equal(ready.message.body.mode, 'guided');
    }
    const pending = new Map(), seen = new Set();
    let sequence = 0, paused = false, asked = false;
    for (const [i, {from, message: {type, body}}] of records.entries()) {
        at(i + 1);
        assert.ok(from === 'controller' || from === 'surface');
        assert.equal(body.sessionId, start.message.body.sessionId);
        if (i > 1) assert.ok(type !== 'sessionStart' && type !== 'sessionReady');
        if (type === 'userMessage') {
            if (body.state) {
                assert.ok(!asked && !paused && !sequence && ready.message.body.stateOnQuestion === true);
                assert.equal(ready.message.body.mode, 'guided');
                assert.equal(body.state.locale, start.message.body.locale);
                assert.equal(body.state.appVersion, start.message.body.appVersion);
            }
            asked = true;
        }
        if (type === 'pause' || type === 'resume') {
            assert.equal(paused, type === 'resume');
            paused = !paused;
        }
        if (type === 'agentCommand') {
            assert.ok(!paused && ready.message.body.commands.includes(body.action));
            assert.ok(!seen.has(body.commandId) && body.sequence > sequence);
            sequence = body.sequence;
            seen.add(body.commandId);
            if (body.action === 'executeSequence') {
                assert.equal(start.message.body.sequences, true);
                assert.equal(ready.message.body.mode, 'guided');
            }
            pending.set(body.commandId, {sequence, acknowledged: false, body});
        }
        if (type === 'commandAcknowledged' || type === 'commandResult') {
            const command = pending.get(body.commandId);
            assert.equal(command?.sequence, body.sequence);
            assert.equal(command.acknowledged, type === 'commandResult');
            if (type === 'commandResult') {
                if (body.state) {
                    assert.equal(ready.message.body.stateAfterWait, true);
                    assert.ok(['waitForUser', 'executeSequence'].includes(command.body.action));
                    assert.equal(body.state.appVersion, start.message.body.appVersion);
                    assert.equal(body.state.locale, start.message.body.locale);
                    assert.ok(body.state.revision >= command.body.expectedRevision);
                    const condition = command.body.payload.condition ?? command.body.payload;
                    if (condition.anyActivated) assert.ok(['activated', 'gone'].includes(body.result.event));
                    else assert.equal(body.result.event, Object.keys(condition)[0]);
                }
                if (command.body.action !== 'executeSequence') assert.equal(body.result?.steps, undefined);
                else if (body.status === 'succeeded') {
                    assert.ok(body.result?.steps && body.observedRevision >= command.body.expectedRevision);
                    const condition = command.body.payload.condition;
                    if (condition.anyActivated) assert.ok(['activated','gone'].includes(body.result.event));
                    else assert.equal(body.result.event, Object.keys(condition)[0]);
                }
                pending.delete(body.commandId);
            }
            else command.acknowledged = true;
        }
        if (type === 'cancel' && body.commandId) assert.ok(seen.has(body.commandId));
        if (type === 'sessionEnd') assert.equal(i, records.length - 1);
    }
    assert.equal(records.at(-1).message.type, 'sessionEnd');
}
