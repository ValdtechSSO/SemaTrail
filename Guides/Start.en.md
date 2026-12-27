# Run your first session

Use Node.js 24 and Git to run a consumer and a simulated application on your machine. The example asks how to add a customer and checks that the editor opens. No account or API key is required.

## 1. Get the public draft

```sh
git clone --branch 0.3.0 --depth 1 https://github.com/ValdtechSSO/SemaTrail.git
cd SemaTrail
npm ci --ignore-scripts --no-audit --no-fund
```

## 2. Start the demo

```sh
npm run demo
```

Two processes communicate over a local WebSocket. The host simulates consent for one surface. Look for these fields in the output.

```json
{ "outcome": "OBSERVED", "stopped": true }
```

The application observed an open editor and the session ended. Creating or saving a customer would need another human decision. [Inspect the messages](/examples).

## 3. Test an interruption

```sh
npm run demo -- timeout
```

The highlight succeeds but the editor stays closed. Expect a timeout and exit code 1. Your integration should report the missing evidence and leave control with the person.

## 4. Connect an application

Start with [Core and a read-only surface](/integration). Follow the [WebSocket handshake](/websocket), validate messages against the [six local schemas](/schemas), then exercise the [conformance suite](/conformance). Review the [security checklist](/security) before using personal data.
