import { spawn } from 'node:child_process';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { withProducer } from './run.mjs';

// A third-party consumer can be supplied as a command with fixed arguments.
// Append the loopback URL and check its wire behavior at the producer.
const external = process.argv.slice(2);
if (external.length) {
    await withProducer('guided', async (url, verified) => {
        await execute([...external, url]);
        assert.equal(await verified, true, 'Expected observed scope and Stop');
    });
} else {
    for (const [fixture, test] of [
        ['guided', 'core'], ['guided', 'observe'], ['guided', 'catalog'], ['guided', 'both'],
        ['fragmented', 'guided'], ['changed', 'guided'], ['lost-result', 'lost-result']
    ]) {
        await withProducer(fixture, async url => {
            const output = await execute(['dotnet', 'conformance/Runner/bin/Release/net10.0/Runner.dll', url, test]);
            const result = JSON.parse(output);
            assert.equal(result.test, test);
            assert.equal(result.stopped, true);
            console.log(JSON.stringify({ fixture, ...result }));
        });
    }
}

async function execute([command, ...args]) {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'inherit'], timeout: 12000 });
    let text = '';
    child.stdout.setEncoding('utf8').on('data', chunk => text += chunk);
    const [exit] = await once(child, 'close');
    assert.equal(exit, 0, 'Client failed');
    return text;
}
