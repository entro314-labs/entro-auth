---
"@entro-auth/agent": patch
---

A URL now always selects the provider at that URL, and a directory lookup asks for the exact host it was given: `www.example.com` no longer returns the `example.com` listing, and a self-declared `provider_name` that looks like a URL no longer answers for that URL. A name selects a stored provider only when exactly one has it; two providers with the same name answer `provider_ambiguous`.
