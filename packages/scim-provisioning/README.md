# Entro Auth outbound provisioning

`@entro-auth/scim-provisioning` keeps your users' accounts in step at the applications they use, straight from your [Entro Auth](https://entroauth.com) server: created before their first sign-in, updated when they change, deactivated when they are banned, removed or deleted. It delivers over SCIM 2.0, Google Workspace's Directory API, Microsoft Entra ID through Microsoft Graph, and signed webhooks.

This is the outbound direction. To let an organization's directory create users in your app, use [`@entro-auth/scim`](../scim). To sign your users in to those applications, use [`@entro-auth/saml-idp`](../saml-idp).

## Installation

```bash
pnpm add @entro-auth/scim-provisioning
```

## Usage

```ts
import { entroAuth } from "entro-auth";
import { scimProvisioning } from "@entro-auth/scim-provisioning";

export const auth = entroAuth({
	// database, emailAndPassword and the rest as you have them
	plugins: [
		scimProvisioning({
			targets: [
				{
					id: "cloudflare-access",
					url: process.env.CLOUDFLARE_SCIM_URL as string, // the SCIM base URL, without /Users
					token: process.env.CLOUDFLARE_SCIM_TOKEN as string,
				},
			],
		}),
	],
});
```

Run `npx @entro-auth/cli@latest migrate` to create the plugin's tables. Changes are delivered in the background as they happen; run the queue on a schedule (every minute, say) so failed deliveries are retried:

```ts
await auth.api.scimProvisioningRun({ body: {} });
```

After adding or changing a target, queue everyone once, a page at a time:

```ts
let next: string | null = null;
do {
	({ next } = await auth.api.scimProvisioningReconcile({
		body: { limit: 200, after: next ?? undefined },
	}));
} while (next);
```

## What it covers

- Targets in code and, with `registry`, targets each organization connects at runtime, their credentials encrypted with a key derived from Entro Auth's secret.
- Organizations, teams and roles as groups at the application; Enterprise User attributes; profiles for AWS IAM Identity Center, Slack, Atlassian, GitHub Enterprise and Cloudflare Access.
- A database queue with leases, retries with backoff, `Retry-After`, `maxRequestsPerMinute`, status, drift detection, an audit history, and decommissioning a target.

## Accounts that already exist at an application

A target takes over an account made elsewhere (by hand, or by another tool) only with `adopt: true`, and then only if nobody owns it, it is active, and its userName is the user's verified email. Without `adopt`, a create that meets such an account fails with an error naming the option, and the account is left as it was. An account taken over is only ever deactivated by this plugin, never deleted.

## SAML NameIDs

`mapUser` may be async and receives `{ context }`, Entro Auth's auth context. To send the persistent NameID that `@entro-auth/saml-idp` gives the same service provider:

```ts
import { identifierSecret, persistentNameId } from "@entro-auth/saml-idp";
import { defaultScimUser } from "@entro-auth/scim-provisioning";

const mapUser = (user, ctx) => ({
	...defaultScimUser(user),
	externalId: persistentNameId(
		identifierSecret(ctx, undefined), // or samlIdp's `identifierSecret` option, if you set it
		"https://sp.example.com/metadata",
		undefined,
		user.id,
	),
});
```

## Requirements

- Node.js 24.7 or later. The code uses only `fetch` and Web APIs, but the tests run on Node.js only.
- Stored targets' host names are resolved and refused when they point at a private address, where the runtime can resolve names. On Cloudflare Workers only the URL is checked. A name that resolves differently a moment later (DNS rebinding) is not ruled out: use `registry.fetch` with an egress proxy for that.
- A response body from a target is read up to 1 MiB (16 MiB for a list); a larger one fails the delivery, which is retried with backoff.

## License

MIT. See `NOTICE.md`.
