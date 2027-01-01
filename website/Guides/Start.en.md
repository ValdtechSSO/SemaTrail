# Run your first session

Use Node.js 24 and Git to run a consumer and a simulated application on your machine. The example asks how to add a customer and checks that the editor opens. No account or API key is required.

[Try the guide in your browser](/flow) to see how to open a contact form. Follow the steps below to run the external assistant example on your computer. Both use SemaTrail 0.7.0.

## 1. Get the public draft

```sh
git clone --branch main --depth 1 https://github.com/ValdtechSSO/SemaTrail.git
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

Start with [Core and a read-only surface](/integration). Follow the [WebSocket handshake](/websocket), validate messages against the [seven local schemas](/schemas), then exercise the [conformance suite](/conformance). Review the [security checklist](/security) before using personal data.

An external consumer offers `sematrail.consumer.v1` during the WebSocket handshake. This token identifies the bootstrap convention. All four senders use `schemaVersion: "0.7.0"` and the consumer negotiates version `0.7.0`.

## 5. Guide someone inside an application

On the [application channel](/runtime), the UI and controller agree on session capabilities. Use the [protocol walkthrough](/flow) to compare a first question with and without UI state.

1. If the controller advertises `stateOnQuestion`, the UI can include a complete, current snapshot in the first `userMessage`. If it is absent or stale and the controller needs an observation, it requests `getUiState`.
2. When the UI offers `sequences` and the controller accepts `executeSequence` in guided mode, one command groups `moveCursor`, `highlight`, `explain` and `waitForUser`. The explanation can appear while the cursor moves. The person decides whether to click.
3. When both agree on `stateAfterWait`, the UI can include fresh state in the result of a successful wait. The controller checks the observed action, revision and permissions before continuing.

Build the [Node.js SDK and .NET contracts](/packages) from source. Packages for this draft are not yet published on npm or NuGet.

To add guidance to your app, start with the [Interactive Assistance SDK](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK) and its [source preview v0.1.0-preview.4](https://github.com/ValdtechSSO/DnetInteractiveAssistance.SDK/releases/tag/v0.1.0-preview.4). The [implementation guide](/implementations) connects the widget, host and task map.
