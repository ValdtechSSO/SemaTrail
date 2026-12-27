import { runGuide } from '../../bindings/typescript/guide.ts';

const [, , endpoint, instruction] = process.argv;
const result = endpoint && [undefined, '--cancel-on-wait', '--stop-on-wait'].includes(instruction)
    ? await runGuide({
        endpoint, query: 'Añadir cliente', locale: 'es-ES', token: process.env.SEMATRAIL_TOKEN,
        onWait: instruction === '--cancel-on-wait' ? 'cancel' : instruction === '--stop-on-wait' ? 'stop' : undefined
    })
    : { outcome: 'ARGUMENTS', stopped: false, trace: [] };
console.log(JSON.stringify(result));
if (result.outcome !== 'OBSERVED' || !result.stopped) process.exitCode = 1;
