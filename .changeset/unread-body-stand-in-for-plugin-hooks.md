---
"entro-auth": patch
"@entro-auth/scim": patch
---

BREAKING: A plugin's before hook now gets an object with no fields as `ctx.body` on a SCIM User or Group write, where it got `undefined`, and its first read from it logs a warning that names the plugin and the route. In 2.4.0 only `options.hooks.before` was given this stand-in, so a plugin that checked the body of a SCIM write checked nothing and nobody was told. The hooks of the plugin that owns the route are given the request as it is, and a hook's `matcher` still sees `undefined`.

**What to do:** a plugin of yours whose before hook tests `ctx.body === undefined` or `!ctx.body` on SCIM routes now finds an empty object there. Do not look for the body in a before hook on those routes: use the SCIM plugin's callbacks or an after hook.
