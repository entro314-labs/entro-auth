---
"@entro-auth/opsisid": patch
---

A person returning from OpsisID and the decision's webhook can now arrive at the same moment. Both used to try to create the verification, and the one that came second failed: the webhook answered 500, or the person saw an error instead of your `callbackURL`. Now one creates the row and the other updates it, and the decision is reported once. A return whose ID token was issued before the decision no longer sets a decided verification back to `review`.
