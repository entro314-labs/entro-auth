---
"@entro-auth/agent": patch
---

A host or URL given as a provider now always selects the provider at that origin, never one whose self-declared name matches: `github.com` is discovered from `https://github.com` even when a stored provider calls itself "github.com", and a directory lookup asks for the exact host it was given (`www.example.com` no longer returns the `example.com` listing). A name that looks like a host or URL never selects a provider; other names are compared after Unicode normalization and case-folding and select a stored provider only when exactly one has that name, otherwise `provider_ambiguous`.
