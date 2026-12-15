---
"entro-auth": patch
---

`/device/approve` and `/device/deny` now have the same rate limit as `/device`: each allows 5 requests per IP address over the device code lifetime, so a signed-in attacker can no longer try user codes against them without limit.
