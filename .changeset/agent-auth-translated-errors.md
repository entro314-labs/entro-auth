---
"@entro-auth/agent-auth": minor
"@entro-auth/i18n": minor
---

The i18n plugin now translates the agent auth plugin's errors, in all 23 languages. An agent auth error body keeps the protocol's `error` and `message` and gains `code`, its key in `AGENT_AUTH_ERROR_CODES`, which the translations are looked up by. An error with a message more specific than the declared one has no `code` and stays in English. The packs also gain `UNAUTHORIZED`, which the core answers some requests with.
