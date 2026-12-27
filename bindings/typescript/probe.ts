import { decode, encode, protocolVersion, type Consumer, type Message } from '@sematrail/core';

const request: Consumer = {
    type: 'describeCapabilities', body: { schemaVersion: protocolVersion, requestId: 'r1' }
};
const wire = encode('consumer', request);
const parsed: Message<'consumer'> = decode('consumer', wire);
if (parsed.type !== 'describeCapabilities' || parsed.body.requestId !== 'r1') throw Error('Round trip');

if (false) {
    // @ts-expect-error a request cannot be sent by the host
    encode('host', request);
    // @ts-expect-error a request requires requestId
    encode('consumer', { type: 'describeCapabilities', body: { schemaVersion: '0.3.0' } });
    // @ts-expect-error this package only implements 0.3.0
    encode('consumer', { type: 'describeCapabilities', body: { schemaVersion: '0.2.0', requestId: 'r1' } });
}
