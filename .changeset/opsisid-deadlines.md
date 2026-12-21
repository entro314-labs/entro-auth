---
"@entro-auth/opsisid": patch
---

OpsisID requests now give up after 10 seconds and the ID token is checked against the algorithms OpsisID advertises. A discovery or session read that never answered used to hang identity verification and webhook deliveries, and a discovery that stalled once kept every later verification waiting; now each request fails at its deadline (set with the new `timeout` option), the webhook answers 502 so OpsisID retries, and the next verification runs discovery again. ID tokens signed with an asymmetric algorithm other than ES256, such as EdDSA or ML-DSA, were refused; they are now accepted when OpsisID's discovery document advertises them, while `none` and `HS*` are never accepted, and the new `algorithms` option pins the list.
