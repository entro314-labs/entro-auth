---
"@entro314labs/entro-auth-agent": minor
"@entro314labs/entro-auth-agent-cli": minor
---

The Agent Auth SDK's client and storages are created by factory functions instead of classes: the `AgentAuthClient` class is `createAgentAuthClient(options)`, `MemoryStorage` is `createMemoryStorage()`, `KVStorage` is `createKVStorage(kv, options)`, and the CLI's `FileStorage` is `createFileStorage(dir, encryptionKey)`; call them without `new`. `AgentAuthClient` stays as the client's type, the storages return the `Storage` interface, and `AgentAuthSDKError` is still a class. Methods behave as before and can be destructured or passed as callbacks.
