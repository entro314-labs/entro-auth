---
"@entro-auth/tanstack-start": patch
---

`authHandlers` now forwards `PUT`, `PATCH` and `DELETE` to the auth server as well as `GET` and `POST`. Behind a route built from it, a directory's SCIM changes, deactivations and removals never reached the auth server: TanStack Start answered them itself, with the app's page or a 404, so people a directory removed kept their access and the directory was not told why.
