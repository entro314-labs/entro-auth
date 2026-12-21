# Entro Auth SAML identity provider

`@entro-auth/saml-idp` makes an [Entro Auth](https://auth.entro314.com) server a SAML 2.0 identity provider. Your users sign in to Microsoft 365, Google Workspace, Okta, Salesforce, AWS and other SAML service providers with the session they already have.

To accept sign-ins from another company's identity provider instead, use [`@entro-auth/sso`](../sso).

## Installation

```bash
pnpm add @entro-auth/saml-idp
```

## Usage

```ts
import { entroAuth } from "entro-auth";
import { samlIdp } from "@entro-auth/saml-idp";

export const auth = entroAuth({
	// database, emailAndPassword and the rest as you have them
	plugins: [
		samlIdp({
			entityId: "https://auth.example.com/api/auth/saml2/idp",
			baseURL: "https://auth.example.com",
			loginPage: "/sign-in",
			signing: {
				privateKey: process.env.SAML_IDP_PRIVATE_KEY as string,
				certificate: process.env.SAML_IDP_CERT as string,
			},
			serviceProviders: [
				{
					id: "my-app",
					entityId: "<the service provider's entity ID>",
					acsUrls: ["<the service provider's ACS URL>"],
					attributes: { email: "email" },
				},
			],
		}),
	],
});
```

Run `npx @entro-auth/cli@latest migrate` to create the plugin's tables, then give the service provider your metadata URL: `https://auth.example.com/api/auth/saml2/idp/metadata`.

## Requirements

- A database that enforces unique constraints. Replay protection depends on them, and the in-memory adapter does not enforce them.
- With secondary storage, `verification: { storeInDatabase: true }`.
- On Cloudflare Workers, the `nodejs_compat` flag.
- Bundlers must leave this package out of the server bundle (in Next.js, `serverExternalPackages: ["@entro-auth/saml-idp"]`): it reads its schema validator, `wasm/xsd.wasm`, from its own directory.

## The schema validator

Every incoming SAML message is validated against the OASIS schemas by libxml2 compiled to WebAssembly (`wasm/xsd.wasm`). The binary is built from `wasm-validator/` in a pinned container, and a rebuild is byte-identical; `wasm/xsd.wasm.sha256` holds its hash.

## License

MIT. See `NOTICE.md` for the notices of the code and schemas this package includes.
