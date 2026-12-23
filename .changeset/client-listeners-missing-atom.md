---
"entro-auth": patch
---

The client keeps notifying its other listeners after a successful call when one listener names a store that is not there. One missing store stopped every listener after it, so a session could stay stale after sign-in or sign-out when plugins were only partly set up.
