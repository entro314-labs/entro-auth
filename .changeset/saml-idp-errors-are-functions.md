---
"@entro-auth/saml-idp": minor
---

BREAKING: `SamlIdpConfigError`, `AssertionExchangeError` and `SpMetadataError` are no longer classes. `e instanceof SamlIdpConfigError` and `new SamlIdpConfigError(...)`, and the same for the other two, stop working: the names are now exported as types only, so an import of one as a value fails when the application is built or started. The errors themselves are unchanged: the same `name` and `message`, and the same `issues` and `code`.

**What to do:** recognize an error with `isSamlIdpConfigError`, `isAssertionExchangeError` or `isSpMetadataError`, and make one with `samlIdpConfigError(issues)`, `assertionExchangeError(code, message)` or `spMetadataError(message)`.

```ts
// before
import { AssertionExchangeError } from "@entro-auth/saml-idp";

if (e instanceof AssertionExchangeError) log(e.code);
throw new AssertionExchangeError("EXPIRED", "too late");

// after
import {
	assertionExchangeError,
	isAssertionExchangeError,
} from "@entro-auth/saml-idp";

if (isAssertionExchangeError(e)) log(e.code);
throw assertionExchangeError("EXPIRED", "too late");
```

The new functions also recognize an error thrown by a second copy of the package in the same process, which `instanceof` did not.
