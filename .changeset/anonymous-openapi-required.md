---
"entro-auth": patch
---

The OpenAPI document for `/delete-anonymous-user` now lists the required `message` inside the schema of its 400 response. It sat beside the schema, where the specification does not allow it, and strict OpenAPI tools refused the document.
