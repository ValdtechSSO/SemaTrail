namespace SemaTrail.Web;

// Exact wire messages from the versioned guided conversation.
internal static class Messages
{
    internal static string Get(int index) => index switch
    {
        0 => """
{
  "type": "requestSession",
  "body": {
    "schemaVersion": "0.3.0",
    "requestId": "r3",
    "mode": "guided"
  }
}
""",
        1 => """
{
  "type": "findFeatures",
  "body": {
    "schemaVersion": "0.3.0",
    "requestId": "r5",
    "sessionId": "s_demo",
    "query": "Añadir cliente"
  }
}
""",
        2 => """
{
  "type": "proposeCommand",
  "body": {
    "schemaVersion": "0.3.0",
    "requestId": "r7",
    "sessionId": "s_demo",
    "mapVersion": "map-007",
    "procedureId": "customers.create.guided",
    "stepId": "open-editor",
    "expectedRevision": 67,
    "target": {
      "scope": "customers.list",
      "id": "customers.create.open"
    },
    "timeoutMs": 15000,
    "action": "highlight",
    "payload": {
      "durationMs": 0
    }
  }
}
""",
        3 => """
{
  "type": "commandResult",
  "body": {
    "schemaVersion": "0.3.0",
    "requestId": "r9",
    "sessionId": "s_demo",
    "commandId": "cmd3",
    "sequence": 3,
    "status": "succeeded",
    "observedRevision": 71,
    "result": {
      "event": "scopeActive"
    }
  }
}
""",
        _ => throw new ArgumentOutOfRangeException(nameof(index))
    };
}
