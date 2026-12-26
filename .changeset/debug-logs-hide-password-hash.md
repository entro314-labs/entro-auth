---
"@entro-auth/core": patch
"@entro-auth/drizzle-adapter": patch
---

The debug logs of a database adapter leave a password's hash out of the conditions they show, and out of everything they show of `incrementOne`. The Drizzle adapter's error about a row count names the fields of the condition without their values. What the debug logs show of other writes and reads still holds hashes and tokens as they are stored.
