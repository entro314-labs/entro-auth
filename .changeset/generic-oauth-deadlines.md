---
"entro-auth": patch
---

Generic OAuth discovery and userinfo requests now give up at the provider's `timeout` (10 seconds by default). A provider whose discovery endpoint never answered used to hang startup, and a userinfo endpoint that never answered hung the sign-in callback; now discovery that reaches the deadline skips the provider, which is retried on the next request that names it, and a stalled userinfo request fails the sign-in with `unable_to_get_user_info`. The profile requests of the built-in provider helpers (Gumroad, HubSpot, LINE, Microsoft Entra ID, Patreon, Slack, Yandex) end after 10 seconds too. An existing `timeout` now covers discovery and userinfo as well as the code exchange, refresh and pushed authorization request: a short value set for the token endpoint also bounds discovery, `0` now leaves discovery retries during a request without a deadline (they used to stop at 10 seconds), and with `discoveryHeaders` set each followed redirect gets its own deadline.
