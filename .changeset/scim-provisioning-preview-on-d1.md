---
"@entro-auth/scim-provisioning": patch
---

Previewing a decommission now works on Cloudflare D1 for a target with 50 accounts or more. The preview counts which accounts another target at the same application still uses, and asked for 50 at a time in a query with 101 bound parameters. D1 allows 100, so the preview failed there with "too many SQL variables". Other databases were not affected.
