# Entro Auth Passkey Plugin

## Installation

```bash
# Using npm
npm install entro-auth @entro-auth/passkey

# Using yarn
yarn add entro-auth @entro-auth/passkey

# Using pnpm
pnpm add entro-auth @entro-auth/passkey

# Using bun
bun add entro-auth @entro-auth/passkey
```

## Usage

### Server

```typescript
import { entroAuth } from 'entro-auth';
import { passkey } from '@entro-auth/passkey';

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
import { createAuthClient } from 'entro-auth/client';
import { passkeyClient } from '@entro-auth/passkey/client';

export const authClient = createAuthClient({
  plugins: [passkeyClient()],
});
```

## Documentation

For more information, visit the [Entro Auth Passkey documentation](https://auth.entro314.com/docs/plugins/passkey).

## License

MIT
