---
"entro-auth": patch
---

The OpenAPI document from the `openAPI()` plugin now describes enum fields (`type: ["free", "pro"]`) under `components.schemas` as `{ "type": "string", "enum": [...] }`. They were written with the list of values as their `type`, which is not valid OpenAPI.
