# Conformance checks

After the [quickstart](/docs), verify the JavaScript host with TypeScript and C# consumers. Install the .NET 10 SDK and runtime, plus the Native AOT prerequisites for the final command.

```sh
npm test
npm run cross
node conformance/cross.mjs node examples/minimal-consumer-ts/client.ts
bindings/dotnet/verify.sh
```

## Tested scope

The 0.3.0 suite covers 106 Node tests and seven cross-process C# scenarios. The .NET checks cover 29 message types, 120 successful round trips and 62 rejection cases. These synthetic tests do not certify a production deployment.

[Full compatibility matrix](https://github.com/ValdtechSSO/SemaTrail/blob/0.3.0/CONFORMANCE.md)
