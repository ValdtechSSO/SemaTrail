# JSON Schema · 0.3.0

Load all six Draft 2020-12 files locally using each document’s exact `$id`. The identifiers refer to the public tag. A validator must resolve references offline. Use the role established by the authenticated channel.

## Schema files

- [message.schema.json](/schemas/0.3.0/message.schema.json) — entry point and direction
- [common.schema.json](/schemas/0.3.0/common.schema.json) — shared data types
- [core.schema.json](/schemas/0.3.0/core.schema.json) — session and permissions
- [observe.schema.json](/schemas/0.3.0/observe.schema.json) — interface state
- [catalog.schema.json](/schemas/0.3.0/catalog.schema.json) — features and procedures
- [guided.schema.json](/schemas/0.3.0/guided.schema.json) — commands and outcomes

## Validate a message

From the protocol checkout after [installation](/docs), run the schema tests. Use `#/$defs/consumer` or `#/$defs/host` on message.schema.json. Session policy and current permissions require additional checks.

```sh
node --test conformance/draft.test.mjs
```
