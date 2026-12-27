import { decode, encode, protocolVersion, type Consumer, type Message } from '@sematrail/core';

const request: Consumer = {
    type: 'describeCapabilities', body: { schemaVersion: protocolVersion, requestId: 'r1' }
};
const wire = encode('consumer', request);
const parsed: Message<'consumer'> = decode('consumer', wire);
if (parsed.type !== 'describeCapabilities' || parsed.body.requestId !== 'r1') throw Error('Round trip');

const pause: Message<'surface'> = {type:'pause', body:{schemaVersion:protocolVersion, sessionId:'demo'}};
encode('surface', pause);
encode('controller', {type:'resyncRequired', body:{schemaVersion:protocolVersion, sessionId:'demo'}});
if (false) {
    // @ts-expect-error a surface control lacks the requestId required for a consumer
    encode('consumer', pause);
    // @ts-expect-error a request cannot be sent by the host
    encode('host', request);
    // @ts-expect-error a request requires requestId
    encode('consumer', { type: 'describeCapabilities', body: { schemaVersion: '0.4.0' } });
    // @ts-expect-error this package only implements 0.4.0
    encode('consumer', { type: 'describeCapabilities', body: { schemaVersion: '0.2.0', requestId: 'r1' } });
}
