---
"@entro314labs/entro-auth": minor
"@entro314labs/entro-auth-core": minor
---

`user.imageValidator` decides which addresses a profile picture may have. A signed-in person could set `image` to any address through `/update-user`, which breaks a page that renders it through an image optimizer with an allow-list. It takes a Standard Schema: a request that sets a refused picture is answered 400 `VALIDATION_ERROR`, and a refused picture from a provider is left out while the sign-in goes on. Nothing changes without the option.
