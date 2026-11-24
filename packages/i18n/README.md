# Entro Auth i18n Plugin

Internationalization plugin for [Entro Auth](https://www.better-auth.com) — translate error messages based on the detected locale.

## Installation

```bash
npm install @entro314labs/entro-auth-i18n
```

## Built-in translations

The package ships with ready-to-use translations for 23 languages:

| Code | Language  |
|------|-----------|
| `ar` | Arabic |
| `bn` | Bengali |
| `de` | German |
| `el` | Greek |
| `en` | English |
| `es` | Spanish |
| `fa` | Persian (Farsi) |
| `fr` | French |
| `hi` | Hindi |
| `id` | Indonesian |
| `it` | Italian |
| `ja` | Japanese |
| `ko` | Korean |
| `nl` | Dutch |
| `pl` | Polish |
| `pt` | Portuguese |
| `ru` | Russian |
| `sv` | Swedish |
| `th` | Thai |
| `tr` | Turkish |
| `uk` | Ukrainian |
| `vi` | Vietnamese |
| `zh` | Chinese (Simplified) |

### Use all built-in locales

```ts
import { entroAuth } from "@entro314labs/entro-auth";
import { i18n, locales } from "@entro314labs/entro-auth-i18n";

export const auth = entroAuth({
  plugins: [
    i18n({ translations: locales }),
  ],
});
```

### Use a subset of locales

```ts
import { i18n, locales } from "@entro314labs/entro-auth-i18n";

export const auth = entroAuth({
  plugins: [
    i18n({
      translations: {
        en: locales.en,
        fr: locales.fr,
      },
    }),
  ],
});
```

### Override specific messages

```ts
import { i18n, locales } from "@entro314labs/entro-auth-i18n";

export const auth = entroAuth({
  plugins: [
    i18n({
      translations: {
        ...locales,
        fr: {
          ...locales.fr,
          USER_NOT_FOUND: "Membre introuvable",
        },
      },
    }),
  ],
});
```

### Add a custom locale

```ts
import { i18n, locales } from "@entro314labs/entro-auth-i18n";
import type { TranslationDictionary } from "@entro314labs/entro-auth-i18n";

const myLocale: TranslationDictionary = {
  USER_NOT_FOUND: "...",
  INVALID_EMAIL_OR_PASSWORD: "...",
  // ... other error codes
};

export const auth = entroAuth({
  plugins: [
    i18n({
      translations: {
        ...locales,
        xx: myLocale,
      },
    }),
  ],
});
```

## Documentation

For full documentation, visit [better-auth.com/docs/plugins/i18n](https://www.better-auth.com/docs/plugins/i18n).

## License

MIT
