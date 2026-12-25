---
"entro-auth": patch
---

A crafted `Origin` header, host or path can no longer make a wildcard check slow. Patterns in `trustedOrigins`, `baseURL.allowedHosts`, rate-limit `customRules` and CAPTCHA `endpoints` were turned into regular expressions that backtrack, and two short crafted inputs ran for more than 30 seconds each, so one request could keep the server busy. They now match in time proportional to the length of the input. What a pattern matches has not changed.
