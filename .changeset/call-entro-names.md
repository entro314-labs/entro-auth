---
"@entro314labs/entro-auth-call": minor
---

`BetterCallError` is `EntroCallError`, the symbol that carries an `APIError`'s response headers is `Symbol.for("entro-call:api-error-headers")` (read it through the exported `kAPIErrorHeaderSymbol`), and the generated OpenAPI document's default description is "Entro Auth Open API".
