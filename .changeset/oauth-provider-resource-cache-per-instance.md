---
"@entro-auth/oauth-provider": patch
---

The cache of resources listed in `cachedResources` is now kept per provider instance instead of per process, so two auth instances in one process no longer share resource policies. A database read that started before a resource was updated or deleted can no longer write the old row back into the cache.
