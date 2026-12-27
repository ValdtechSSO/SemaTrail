import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const cwd = new URL('../', import.meta.url);
function launch(args) {
    return spawn(process.execPath, args, {
        cwd, env: {}, stdio: ['ignore', 'pipe', 'inherit'], timeout: 15000
    });
}

// The launcher knows both processes. Neither receives the other's implementation,
// session state or test expectations. Only the producer receives the scenario.
export async function withProducer(scenario, action) {
    const server = launch(['examples/minimal-producer/server.mjs', scenario]);
    const closed = once(server, 'close');
    try {
        const lines = createInterface({ input: server.stdout });
        const iterator = lines[Symbol.asyncIterator]();
        const { value: url } = await iterator.next();
        if (!url || !/^ws:\/\/127\.0\.0\.1:[0-9]+\/assistance$/.test(url)) throw new Error('Producer startup failed');
        const verified = iterator.next().then(line => line.value === 'OBSERVED_AND_STOPPED');
        return await action(url, verified);
    } finally {
        server.kill();
        await closed;
    }
}

export function run(scenario, control) {
    return withProducer(scenario, async url => {
        const client = launch(['examples/minimal-consumer-ts/client.ts', url, ...(control ? [control] : [])]);
        let text = '';
        client.stdout.setEncoding('utf8').on('data', chunk => text += chunk);
        const [exitCode] = await once(client, 'close');
        if (exitCode !== 0 && exitCode !== 1 || !text) throw new Error('Consumer failed');
        return { exitCode, ...JSON.parse(text) };
    });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const result = await run(process.argv[2] ?? 'guided', process.argv[3]);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.exitCode;
}
