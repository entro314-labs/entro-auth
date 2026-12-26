---
"@entro-auth/oauth-provider": patch
"entro-auth": patch
---

An OAuth sign-in that waits in the browser is no longer used up by something else the signed-in person does. After a sign-in with a provider was called off, or held to a second step, the next `updateUser`, `changePassword` or `organization.setActive` in that browser answered with the consent page's address instead of its own result. The waiting request now stays until somebody signs in. A request that carries `oauth_query` itself continues the authorization as before.
