---
"entro-auth": patch
---

Generic OAuth discovery and userinfo requests now give up at the provider's `timeout` (10 seconds by default). A provider whose discovery endpoint never answered used to hang startup, and a userinfo endpoint that never answered hung the sign-in callback; now discovery that reaches the deadline skips the provider, which is retried on the next request that names it, and a stalled userinfo request fails the sign-in with `unable_to_get_user_info`. The profile requests of the built-in provider helpers (Gumroad, HubSpot, LINE, Microsoft Entra ID, Patreon, Slack, Yandex) end after 10 seconds too.
