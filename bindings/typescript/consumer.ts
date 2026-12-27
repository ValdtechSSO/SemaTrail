import { runGuide, type GuideOptions } from '@sematrail/core';

const options: GuideOptions = {
    endpoint: process.argv[2] ?? '',
    locale: 'es-ES',
    query: 'Añadir cliente'
};
const { outcome, stopped } = await runGuide(options);
console.log(JSON.stringify({ outcome, stopped }));
if (outcome !== 'OBSERVED' || !stopped) process.exitCode = 1;
