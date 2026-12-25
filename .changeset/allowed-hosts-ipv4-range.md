---
"entro-auth": patch
---

An IPv4 range pattern in `baseURL.allowedHosts`, such as `192.168.*.*`, now accepts IPv4 addresses only. It also accepted host names that start the same way, such as `192.168.other.test`, so a request naming such a host could set the base URL. `trustedOrigins` already applied this rule, and now applies it to a range pattern with a path too.
