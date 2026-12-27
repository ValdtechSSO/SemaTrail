# JSON Schema · 0.7.0

Load all seven Draft 2020-12 schemas into your local validator. Register each document under its exact `$id` and resolve references offline. Use the links below to download the files. The identifiers serve as lookup keys and do not require a published Git tag.

## Schema files

- [message.schema.json](/schemas/0.7.0/message.schema.json) — entry point and direction
- [common.schema.json](/schemas/0.7.0/common.schema.json) — shared data types
- [core.schema.json](/schemas/0.7.0/core.schema.json) — session and permissions
- [observe.schema.json](/schemas/0.7.0/observe.schema.json) — interface state
- [catalog.schema.json](/schemas/0.7.0/catalog.schema.json) — features and procedures
- [guided.schema.json](/schemas/0.7.0/guided.schema.json) — commands and outcomes
- [surface.schema.json](/schemas/0.7.0/surface.schema.json) — messages between the UI and controller

## Validate a message

The authenticated channel determines which definition in `message.schema.json` to use. Check permissions and revision separately. A valid message can still be unauthorized.

| Sender | Recipient | Definition |
|---|---|---|
| UI | Controller | `#/$defs/surface` |
| Controller | UI | `#/$defs/controller` |
| Consumer | Host | `#/$defs/consumer` |
| Host | Consumer | `#/$defs/host` |

After the [quickstart](/docs), run these tests from the repository root.

```sh
node --test conformance/draft.test.mjs conformance/surface.test.mjs
```
