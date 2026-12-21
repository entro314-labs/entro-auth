# Entro Auth Infrastructure

The client of Entro Auth Infrastructure, the hosted add-on for apps that keep [Entro Auth](../../README.md) embedded. The service is in preview and invite-only; a key is made in the dashboard at https://dash.entroauth.com under "Connected apps".

- `dash()` records what happens in the instance (sign-ups, sign-ins, failed sign-ins, sign-outs, account changes, password resets, revoked sessions, organization membership) as audit events. They are sent after the response, one call a request, and a service that is slow or down never delays or fails a request. `getAuditLogs` reads them back. It also serves `POST /dash/command`, through which the dashboard lists users, bans them or lifts their bans, deletes them and ends their sessions; each command must carry the service's Ed25519 signature for this app's address and id (`commands: false` turns it off).
- `sentinel()` asks the service before a sign-up or sign-in (for a provider sign-in, once the provider has named the address) and refuses the ones it blocks (disposable addresses, credential stuffing, impossible travel, bots, as set per connected app).
- `sendEmail`, `sendSMS` and `infraEmail()` send the service's own templates: verification, sign-in and reset codes, links, magic links and invitations.

```bash
pnpm add @entro-auth/infra
```

```ts
import { entroAuth } from "entro-auth";
import { dash, infraEmail, sentinel } from "@entro-auth/infra";

const email = infraEmail();

export const auth = entroAuth({
  emailAndPassword: { enabled: true, sendResetPassword: email.sendResetPassword },
  emailVerification: { sendVerificationEmail: email.sendVerificationEmail },
  plugins: [dash(), sentinel()],
});
```

The key is read from `ENTRO_AUTH_API_KEY` unless `apiKey` is given. It runs on Node.js, Bun, Deno and Cloudflare Workers. The guide is in `docs/content/docs/infrastructure`.

## License

MIT
