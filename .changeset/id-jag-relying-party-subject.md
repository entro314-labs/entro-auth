---
"@entro-auth/oauth-provider": minor
---

An ID-JAG can now name the user by the subject the target authorization server knows them by. Set `relyingPartyClientId` on an `idJag.audiences` entry to the client ID that server has at yours, and the ID-JAG's `sub` is the one its ID tokens carry; before, a target registered with pairwise subjects could not match the user. `allowIssuance` receives the value as `sub`. Without the option, `sub` stays the user's ID.
