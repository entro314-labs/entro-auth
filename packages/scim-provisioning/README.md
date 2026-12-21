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

## Accounts and groups that already exist at an application

An account is this server's own only when a link records it, or when an earlier create of its own may have made it and the account carries the `externalId` it sent. A create "may have made it" when it got no answer, timed out or met a server error; one the application refused (a 3xx or 4xx answer, such as a 403 before the app has its permissions) leaves nothing pending. A group is this server's own when it carries the group's `externalId`, or a link records it. Anything else was made elsewhere (by hand, or by another tool), and a target takes it over only with `adopt: true`:

- An account without an `externalId`, found by userName: only if no other user is linked to it, it is active, the user's email is verified, and its userName is that email.
- An account that already carries the user's `externalId` (at Entra ID, their `onPremisesImmutableId`, the value an administrator sets by hand to federate an account with a SAML identity provider): only if no other user is linked to it, it is active (an account in Entra's recycle bin is never restored), and the user's email is verified.
- A group without this server's `externalId`, at an application that drops it, found after a create of the group that failed without a final refusal: only if it has members and every one is someone the group should have.

An account with another `externalId`, and any other group with the same name, is never taken over. Without `adopt`, a create that meets an account or group made elsewhere fails with an error naming the option, and it is left as it was: not changed, switched back on, restored or linked, so nothing the plugin does later, a delete included, reaches it.

What is taken over is recorded as adopted. An adopted account is only ever deactivated by this plugin, never deleted, even with `deprovision: "delete"` or a decommission's purge. An adopted group is never deleted either: when its organization, team or role goes, in a purge, or when a rename with `compat.groupRename: "recreate"` replaces it, it is emptied.

At Entra ID with `deprovision: "delete"`, the link of a user who left stays (inactive) once their account is in the recycle bin: it shows the account is theirs, so a user back within 30 days has it restored. It is removed when the user is deleted, and by a purge.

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
