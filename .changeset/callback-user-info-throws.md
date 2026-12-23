---
"entro-auth": patch
---

A provider sign-in whose profile lookup throws now sends the person back to the application with `error=unable_to_get_user_info`. A `getUserInfo` that rejected, such as a custom one whose request timed out, went through the callback as a 500, so the person was left on an error page of the auth server. A lookup that returned nothing was already handled this way.
