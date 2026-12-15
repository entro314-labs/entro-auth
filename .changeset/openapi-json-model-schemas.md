---
"entro-auth": patch
---

The OpenAPI document from the `openAPI()` plugin now describes `json` fields under `components.schemas` with an empty schema, which accepts any JSON value. They were written as `"type": "json"`, which is not an OpenAPI type, so schema validators and client generators refused the document.
