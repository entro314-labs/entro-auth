# Entro Auth Passkey Plugin

## Installation

```bash
# Using npm
npm install @entro314labs/entro-auth @entro314labs/entro-auth-passkey

# Using yarn
yarn add @entro314labs/entro-auth @entro314labs/entro-auth-passkey

# Using pnpm
pnpm add @entro314labs/entro-auth @entro314labs/entro-auth-passkey

# Using bun
bun add @entro314labs/entro-auth @entro314labs/entro-auth-passkey
```

## Usage

### Server

```typescript
import { entroAuth } from '@entro314labs/entro-auth';
import { passkey } from '@entro314labs/entro-auth-passkey';

export const auth = entroAuth({
  plugins: [
    passkey({
      rpID: 'example.com',
      rpName: 'My App',
    }),
  ],
});
```

### Client

```typescript
import { createAuthClient } from '@entro314labs/entro-auth/client';
import { passkeyClient } from '@entro314labs/entro-auth-passkey/client';

export const authClient = createAuthClient({
  plugins: [passkeyClient()],
});
```

## Documentation

For more information, visit the [Entro Auth Passkey documentation](https://auth.entro314.com/docs/plugins/passkey).

## License

MIT
