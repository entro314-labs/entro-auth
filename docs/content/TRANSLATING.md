# Translating the docs

The docs site is served in English (default, no URL prefix), Greek (`/el/...`) and Polish (`/pl/...`). This file is the
contract every translation follows. English stays the source of truth: change the English page first, then its
translations.

## Files

Translations are sibling files next to the English one, named with the language code before the extension:

| English                         | Greek                              | Polish                             |
| ------------------------------- | ---------------------------------- | ---------------------------------- |
| `content/docs/installation.mdx` | `content/docs/installation.el.mdx` | `content/docs/installation.pl.mdx` |
| `content/docs/plugins/2fa.mdx`  | `content/docs/plugins/2fa.el.mdx`  | `content/docs/plugins/2fa.pl.mdx`  |
| `content/docs/meta.json`        | `content/docs/meta.el.json`        | `content/docs/meta.pl.json`        |

* Never rename or move a file in a translation. The slug, and so the URL, comes from the English file name.
* A `meta.<lang>.json` **replaces** `meta.json` for that language, it does not merge. Copy the whole English file
  (`title`, `icon`, `root`, `pagesIndex`, `pages`) and translate only `title` and the separator labels
  (`"---Social Sign-On---"` becomes `"---Logowanie przez dostawców---"`). Keep every page entry, link entry,
  `"..."` and `"!index"` exactly as in English, in the same order. When the English `pages` list changes,
  update every `meta.<lang>.json` beside it.
* Frontmatter: translate `title` and `description` (and `sidebarTitle` when the page has one). Keep every other key
  as it is.
* A translation keeps the line count and the structure of its English page: each English line is translated on the same
  line number (a paragraph written on one line stays on one line), with the same headings, inline code, link targets,
  components and table cells. Code blocks, `import` and `export` lines are copied unchanged; only the `description`
  strings of the fields in an `export` are translated, because `<DatabaseTable>` shows them. This makes drift visible,
  and `validate-translations` checks it.

## How a missing translation is shown

Every docs page exists in every language. When `page.<lang>.mdx` does not exist, `/<lang>/docs/<page>` shows the
English content with a notice in the reader's language ("This page is not translated yet") and a link to the English
page. The sidebar, breadcrumbs, previous/next links, search and links inside the page still stay in the reader's
language. Such a page is not listed in the sitemap or the language's `llms.txt`, its canonical URL is the English
page and its hreflang alternates name English only.

So a page can be translated on its own, at any time, and nothing has to be done to "enable" it: adding the file is
enough.

## What never gets translated

* Code: code blocks, inline code, file names, paths, imports, shell commands, JSON/YAML keys and values.
  Comments inside code blocks also stay in English, so the code matches the English page and the packages.
* API names: `entroAuth()`, `authClient.signIn.email()`, plugin functions (`twoFactor()`, `organization()`),
  option keys (`emailAndPassword`, `trustedOrigins`), types, endpoint paths (`/api/auth/sign-in/email`), hook names.
* Package names and CLI commands: `entro-auth`, `npx @entro-auth/cli@latest migrate`.
* Error codes (`INVALID_EMAIL_OR_PASSWORD`), HTTP methods and status codes, environment variable names
  (`ENTRO_AUTH_SECRET`).
* Product and brand names: Entro Auth, Entro Auth Infrastructure, Iris UI, OpsisID, CapyDB, Drizzle, Prisma, Next.js,
  Cloudflare Workers, GitHub, and so on.
* MDX component names and their props (`<Tabs items={...}>`, `<Callout type="warn">`, `<Step>`). Translate the
  text a component shows (a `<Tab value="...">` label that is prose, callout bodies), never the attribute names.
* Standards and protocol names: OAuth 2.1, OpenID Connect, SAML, PKCE, JWT, JWKS, WebAuthn, CSRF, SSO, RBAC, SCIM.

## Links and headings

* Write internal links exactly as in English: `[the CLI](/docs/concepts/cli)`. Do not add `/el` or `/pl`; the site
  keeps links in the reader's language when it renders the page, the `.md` copy and the `llms.txt` index.
* Keep every heading's English anchor, so links to `#section` work in every language and from English fallback
  pages. Write the English slug after the translated heading:

  ```mdx
  ## Konfiguracja bazy danych [#configure-database]
  ```

  The slug is the id the English heading has on the site, made by github-slugger: lower case, every character that
  is not a letter, digit, space, `-` or `_` removed, then **each** space replaced by `-` (spaces are not merged).
  So "Email & Password" is `email--password` (the `&` goes, its two spaces stay) and "🎉 That's it!" is `-thats-it`.
  When in doubt, open the English page and copy the heading's `id`. Headings inside `<Step>` blocks follow the
  same rule.

  The Markdown formatter that runs on commit writes the anchor as `\[#configure-database]`. That is expected: the
  page still renders the heading text without it and uses `configure-database` as the id.

## Tone

* **Greek: plural of politeness** (`εσείς`: "Εγκαταστήστε το πακέτο", "Μπορείτε να…"). Greek developer documentation
  and product UI (operating systems, cloud consoles, the large documentation sites) address the reader in the polite
  plural; the singular reads as casual or as a direct translation. Use the imperative for steps and present tense for
  descriptions; keep sentences short.
* **Polish: second person singular, without capitals** ("Zainstaluj pakiet", "możesz", "twoja aplikacja"). Current
  Polish developer documentation and developer tools speak to the reader directly with "ty"; the formal "Pan/Pani" is
  stiff in technical text and impersonal forms ("należy zainstalować") make step lists hard to follow. Do not
  capitalise "Ty/Twój" (that is letter style, not documentation style).
* Both: neutral and factual, no marketing tone. Translate meaning, not word order. Prefer the term developers in that
  language actually use, even when it is the English word (see the table).
* Greek: use Greek quotation marks « » for prose quotes, keep `code` in backticks. Polish: use „ ” for prose quotes.
* Numbers: Greek `10.000` and `0,5`; Polish `10 000` (non-breaking space) and `0,5`. Prices stay in US dollars and
  keep the dollar notation (`$0.001`, `$20`), as they are written on the invoice. Inside code nothing changes.

## Terminology

Use these terms consistently. "(EN)" means keep the English word, written in Latin script; inflect it only where the
language needs to (Polish: `tokenu`, `endpointu`; Greek keeps English words indeclinable with the neuter article:
`το token`, `τα tokens`).

| English                       | Greek (el)                                | Polish (pl)                                     |
| ----------------------------- | ----------------------------------------- | ----------------------------------------------- |
| authentication                | έλεγχος ταυτότητας                        | uwierzytelnianie                                |
| authorization                 | εξουσιοδότηση                             | autoryzacja                                     |
| session                       | συνεδρία                                  | sesja                                           |
| sign in (noun / verb)         | σύνδεση / συνδεθείτε                      | logowanie / zaloguj się                         |
| sign up (noun / verb)         | εγγραφή / εγγραφείτε                      | rejestracja / zarejestruj się                   |
| sign out                      | αποσύνδεση                                | wylogowanie                                     |
| user / account                | χρήστης / λογαριασμός                     | użytkownik / konto                              |
| password                      | κωδικός πρόσβασης                         | hasło                                           |
| passkey                       | κλειδί πρόσβασης (passkey)                | klucz dostępu (passkey)                         |
| two-factor authentication     | έλεγχος ταυτότητας δύο παραγόντων (2FA)   | uwierzytelnianie dwuskładnikowe (2FA)           |
| one-time code / OTP           | κωδικός μίας χρήσης (OTP)                 | kod jednorazowy (OTP)                           |
| magic link                    | magic link (EN)                           | magic link (EN)                                 |
| social sign-in                | σύνδεση μέσω παρόχων (κοινωνικών δικτύων) | logowanie przez dostawców społecznościowych     |
| organization                  | οργανισμός                                | organizacja                                     |
| team / member / role          | ομάδα / μέλος / ρόλος                     | zespół / członek / rola                         |
| permission                    | δικαίωμα                                  | uprawnienie                                     |
| invitation                    | πρόσκληση                                 | zaproszenie                                     |
| provider                      | πάροχος                                   | dostawca                                        |
| identity provider             | πάροχος ταυτότητας                        | dostawca tożsamości                             |
| plugin                        | plugin (EN), πληθ. τα plugins             | wtyczka                                         |
| adapter                       | adapter (EN)                              | adapter                                         |
| database / schema / table     | βάση δεδομένων / σχήμα / πίνακας          | baza danych / schemat / tabela                  |
| migration                     | migration (EN), «εκτελέστε τα migrations» | migracja                                        |
| token / access token          | token (EN) / access token (EN)            | token / token dostępu                           |
| API key                       | κλειδί API                                | klucz API                                       |
| secret                        | μυστικό (secret)                          | sekret                                          |
| endpoint                      | endpoint (EN)                             | endpoint                                        |
| route / route handler         | διαδρομή / route handler (EN)             | trasa / route handler (EN)                      |
| middleware                    | middleware (EN)                           | middleware (EN)                                 |
| client (auth client)          | client (EN)                               | klient                                          |
| server                        | διακομιστής                               | serwer                                          |
| cookie                        | cookie (EN)                               | plik cookie                                     |
| hook                          | hook (EN)                                 | hook                                            |
| callback URL                  | callback URL (EN)                         | adres callback (callback URL)                   |
| redirect                      | ανακατεύθυνση                             | przekierowanie                                  |
| rate limit                    | όριο αιτημάτων (rate limit)               | limit żądań (rate limit)                        |
| environment variable          | μεταβλητή περιβάλλοντος                   | zmienna środowiskowa                            |
| email verification            | επαλήθευση email                          | weryfikacja adresu e-mail                       |
| framework                     | framework (EN)                            | framework                                       |
| documentation / docs          | τεκμηρίωση                                | dokumentacja                                    |
| self-hosted                   | αυτοφιλοξενούμενο (self-hosted)           | self-hosted (we własnej infrastrukturze)        |
| dashboard                     | dashboard (EN)                            | panel                                           |
| audit log                     | audit log (EN)                            | log audytu                                      |
| log drain                     | log drain (EN)                            | przekazywanie logów (log drain)                 |
| security detection            | ανίχνευση απειλών                         | wykrywanie zagrożeń                             |
| directory sync                | συγχρονισμός καταλόγων                    | synchronizacja katalogów                        |
| self-service SSO              | SSO με αυτοεξυπηρέτηση                    | samoobsługowe SSO                               |
| transactional email           | email συναλλαγών                          | e-mail transakcyjny                             |
| plan (pricing)                | πακέτο                                    | plan                                            |
| custom (pricing)              | κατά συμφωνία                             | indywidualnie                                   |
| post-quantum                  | μετα-κβαντικός                            | postkwantowy                                    |
| impersonation                 | ανάληψη ταυτότητας χρήστη                 | podszywanie się pod użytkownika (impersonation) |
| claim (in a token or cookie)  | claim (EN)                                | claim                                           |
| changelog / release           | αρχείο αλλαγών / έκδοση                   | lista zmian / wydanie                           |
| pre-release                   | προέκδοση                                 | wersja przedpremierowa                          |
| guide                         | οδηγός                                    | przewodnik                                      |
| instance, base URL, base path | instance, base URL, base path (EN)        | instancja, base URL, base path (EN)             |

Terms added with the integrations and infrastructure pages:

| English                                                         | Greek (el)                              | Polish (pl)                                   |
| --------------------------------------------------------------- | --------------------------------------- | --------------------------------------------- |
| credential stuffing                                             | επιθέσεις credential stuffing           | ataki credential stuffing                     |
| impossible travel                                               | αδύνατη μετακίνηση (impossible travel)  | niemożliwa podróż (impossible travel)         |
| disposable email                                                | email μίας χρήσης                       | jednorazowy adres e-mail                      |
| abuse protection                                                | προστασία από κατάχρηση                 | ochrona przed nadużyciami                     |
| bot                                                             | bot (EN), πληθ. τα bots                 | bot                                           |
| challenge (bot, proof-of-work)                                  | πρόκληση (challenge)                    | wyzwanie (challenge)                          |
| allowlist / blocklist                                           | λίστα επιτρεπόμενων / λίστα αποκλεισμού | lista dozwolonych / lista blokowanych         |
| fingerprint                                                     | αποτύπωμα (fingerprint)                 | odcisk (fingerprint)                          |
| threshold                                                       | κατώφλι                                 | próg                                          |
| template (email, SMS)                                           | πρότυπο                                 | szablon                                       |
| connected app                                                   | συνδεδεμένη εφαρμογή (connected app)    | połączona aplikacja (connected app)           |
| preview / invite-only                                           | προεπισκόπηση / μόνο με πρόσκληση       | wersja zapoznawcza / tylko na zaproszenie     |
| command (dashboard)                                             | εντολή                                  | polecenie                                     |
| auth handler                                                    | auth handler (EN)                       | auth handler (EN)                             |
| body parser                                                     | body parser (EN)                        | parser treści (body parser)                   |
| sender / recipient                                              | αποστολέας / παραλήπτης                 | nadawca / odbiorca                            |
| activity tracking                                               | παρακολούθηση δραστηριότητας            | śledzenie aktywności                          |
| analytics                                                       | αναλυτικά στοιχεία                      | analityka                                     |
| event (audit, tracking)                                         | συμβάν                                  | zdarzenie                                     |
| provisioning                                                    | provisioning (EN)                       | aprowizacja (provisioning)                    |
| projection (directory sync)                                     | προβολή (projection)                    | projekcja (projection)                        |
| membership                                                      | ιδιότητα μέλους                         | członkostwo                                   |
| credentials                                                     | διαπιστευτήρια                          | poświadczenia; w CORS: dane uwierzytelniające |
| deprecated                                                      | παρωχημένο                              | przestarzały                                  |
| header (HTTP)                                                   | κεφαλίδα                                | nagłówek                                      |
| request / response                                              | αίτημα / απόκριση                       | żądanie / odpowiedź                           |
| origin / trusted origins                                        | origin (EN) / αξιόπιστα origins         | origin / zaufane originy                      |
| runtime                                                         | runtime (EN)                            | środowisko uruchomieniowe                     |
| mount (a handler)                                               | προσάρτηση / προσαρτήστε                | podłącz (handler)                             |
| helper (function)                                               | βοηθητική συνάρτηση                     | funkcja pomocnicza                            |
| Server Components, Server Actions                               | Server Components, Server Actions (EN)  | Server Components, Server Actions (EN)        |
| deep link                                                       | deep link (EN)                          | deep link                                     |
| "X Integration" (page title)                                    | Ενσωμάτωση με X                         | Integracja z X                                |
| Getting Started / Next Steps                                    | Πρώτα βήματα / Επόμενα βήματα           | Pierwsze kroki / Dalsze kroki                 |
| Overview / Quick Start                                          | Επισκόπηση / Γρήγορη εκκίνηση           | Przegląd / Szybki start                       |
| Terms added with the concepts, adapters and AI resources pages: |

| English                     | Greek (el)                                       | Polish (pl)                                  |
| --------------------------- | ------------------------------------------------ | -------------------------------------------- |
| request / response          | αίτημα / απόκριση                                | żądanie / odpowiedź                          |
| header (HTTP)               | κεφαλίδα (header)                                | nagłówek                                     |
| query (database)            | ερώτημα (query)                                  | zapytanie                                    |
| query parameter             | παράμετρος query (query parameter)               | parametr zapytania                           |
| field / column / model      | πεδίο / στήλη / μοντέλο                          | pole / kolumna / model                       |
| primary key / foreign key   | πρωτεύον κλειδί / ξένο κλειδί                    | klucz główny / klucz obcy                    |
| index (database)            | ευρετήριο (index)                                | indeks                                       |
| transaction (database)      | συναλλαγή (transaction)                          | transakcja                                   |
| connection pool             | connection pool (EN)                             | pula połączeń                                |
| dialect                     | διάλεκτος (dialect)                              | dialekt                                      |
| secondary storage           | δευτερεύουσα αποθήκευση (secondary storage)      | pamięć pomocnicza (secondary storage)        |
| cache / cookie cache        | cache (EN) / cookie cache (EN)                   | pamięć podręczna (cache) / cookie cache (EN) |
| refresh token / ID token    | refresh token (EN) / ID token (EN)               | token odświeżania (refresh token) / token ID |
| scope (OAuth)               | scope (EN), πληθ. τα scopes                      | zakres (scope)                               |
| consent                     | συναίνεση                                        | zgoda                                        |
| client ID / client secret   | client ID / client secret (EN)                   | client ID / client secret (EN)               |
| account linking             | σύνδεση λογαριασμών                              | łączenie kont                                |
| revoke (a session or token) | ανάκληση / ανακαλέστε                            | unieważnienie / unieważnij                   |
| expiration / expires        | λήξη / λήγει                                     | wygaśnięcie / wygasa                         |
| stateless                   | χωρίς κατάσταση (stateless)                      | bezstanowy (stateless)                       |
| hash / hashing (passwords)  | hash (EN) / κατακερματισμός                      | hash / hashowanie                            |
| type inference / infer      | συμπερασμός τύπων / συμπεραίνεται                | wnioskowanie typów / jest wnioskowany        |
| type-safe                   | με ασφάλεια τύπων                                | bezpieczny typowo                            |
| callback (function)         | callback (EN)                                    | callback                                     |
| payload                     | payload (EN)                                     | payload                                      |
| IP address / user agent     | διεύθυνση IP / user agent (EN)                   | adres IP / user agent (EN)                   |
| MCP server                  | διακομιστής MCP                                  | serwer MCP                                   |
| skill (AI agent)            | skill (EN), πληθ. τα skills                      | skill (EN), lm. skille                       |
| prompt (AI)                 | prompt (EN)                                      | prompt                                       |
| additional fields           | επιπλέον πεδία                                   | dodatkowe pola                               |
| fresh session / freshness   | πρόσφατη συνεδρία (fresh)                        | świeża sesja / świeżość sesji                |
| flow (OAuth, redirect)      | ροή                                              | przepływ                                     |
| issuer                      | εκδότης (issuer)                                 | wystawca (issuer)                            |
| trusted origins             | αξιόπιστες προελεύσεις (trusted origins)         | zaufane źródła (trusted origins)             |
| unlink (an account)         | κατάργηση σύνδεσης                               | odłączanie / odłącz                          |
| server-owned field          | πεδίο που ελέγχει ο διακομιστής                  | pole należące do serwera                     |
| placeholder email           | placeholder email (EN)                           | zastępczy adres e-mail                       |
| before / after hook         | before / after hook (EN)                         | hook before / hook after, lm. hooki          |
| join (database)             | join (EN), πληθ. τα joins                        | złączenie (join)                             |
| driver (database)           | driver (EN)                                      | sterownik                                    |
| timestamp                   | χρονοσήμανση; timestamp (EN) for the column type | znacznik czasu                               |
| timing attack               | επίθεση χρονισμού (timing attack)                | atak czasowy (timing attack)                 |
| clients (software, plural)  | clients (EN)                                     | klienty (people or peers: klienci)           |
| credential account          | λογαριασμός διαπιστευτηρίων (credential account) | konto z poświadczeniami (credential account) |
| tenant                      | tenant (EN)                                      | dzierżawa (tenant)                           |
| proxy                       | proxy (EN), πληθ. τα proxies                     | proxy                                        |

Greek: `client`, `adapter` and `agent` take the masculine article (`ο client`, `τον adapter`), as the first translated pages
do; other English loanwords take the neuter.

When a term is missing here, look at how the already translated pages say it, then add it to this table in the same
change.

### Terms from the authentication and reference pages

Social sign-in providers, error pages, options and security. Provider console labels (menu items, button names,
permission names) stay in English, because the provider's own UI is in English.

| English                              | Greek (el)                                        | Polish (pl)                                             |
| ------------------------------------ | ------------------------------------------------- | ------------------------------------------------------- |
| client ID / client secret            | client ID / client secret (EN)                    | client ID / client secret (EN)                          |
| credentials                          | διαπιστευτήρια                                    | dane uwierzytelniające                                  |
| scope                                | scope (EN), πληθ. τα scopes                       | zakres (scope)                                          |
| redirect URI / redirect URL          | redirect URI / redirect URL (EN)                  | redirect URI (EN) / adres przekierowania (redirect URL) |
| ID token / refresh token             | ID token / refresh token (EN)                     | ID token / refresh token (EN)                           |
| consent screen                       | οθόνη συγκατάθεσης (consent screen)               | ekran zgody (consent screen)                            |
| account linking                      | διασύνδεση λογαριασμών                            | łączenie kont                                           |
| request / response                   | αίτημα / απόκριση                                 | żądanie / odpowiedź                                     |
| flow (OAuth)                         | ροή                                               | przepływ                                                |
| callback (noun)                      | callback (EN)                                     | callback (EN)                                           |
| query parameters                     | παράμετροι query                                  | parametry zapytania                                     |
| deployment                           | deployment (EN)                                   | wdrożenie                                               |
| origin / trusted origins             | origin (EN) / αξιόπιστα origins (trusted origins) | origin (EN) / zaufane originy (trusted origins)         |
| password reset                       | επαναφορά κωδικού πρόσβασης                       | resetowanie hasła                                       |
| secondary storage                    | δευτερεύουσα αποθήκευση (secondary storage)       | pamięć pomocnicza (secondary storage)                   |
| verification record                  | εγγραφή επαλήθευσης                               | rekord weryfikacji                                      |
| verification storage                 | χώρος αποθήκευσης επαληθεύσεων                    | magazyn weryfikacji                                     |
| email enumeration                    | απαρίθμηση email                                  | enumeracja adresów e-mail                               |
| timing attack                        | επίθεση χρονισμού (timing attack)                 | atak czasowy (timing attack)                            |
| incremental authorization            | σταδιακή εξουσιοδότηση                            | autoryzacja przyrostowa                                 |
| eventual consistency                 | τελική συνέπεια (eventual consistency)            | spójność ostateczna (eventual consistency)              |
| database transaction                 | συναλλαγή (transaction)                           | transakcja                                              |
| issuer / audience (token)            | issuer / audience (EN)                            | wystawca (issuer) / odbiorca (audience)                 |
| workspace                            | workspace (EN)                                    | przestrzeń robocza (workspace)                          |
| clock skew                           | απόκλιση ρολογιού                                 | rozbieżność zegarów                                     |
| bearer confirmation deadline         | προθεσμία της επιβεβαίωσης bearer                 | termin potwierdzenia bearer                             |
| instrumentation / tracing / span     | instrumentation / tracing / span (EN)             | instrumentacja / śledzenie (tracing) / span             |
| logging (writing logs)               | καταγραφή (logging)                               | zapisywanie logów (not "logowanie", which is sign-in)   |
| issue / pull request                 | issue / pull request (EN)                         | zgłoszenie (issue) / pull request                       |
| optional / default (in option lists) | προαιρετικό / προεπιλογή                          | opcjonalne / domyślnie                                  |
| Configure the provider (heading)     | Ρύθμιση του παρόχου                               | Skonfiguruj dostawcę                                    |
| Sign In with X (heading)             | Σύνδεση μέσω X                                    | Logowanie przez X                                       |
| What is it? (error pages)            | Τι είναι;                                         | Co to jest?                                             |
| Common causes / How to resolve       | Συνήθεις αιτίες / Επίλυση                         | Najczęstsze przyczyny / Jak rozwiązać                   |
| How to fix / Debug locally           | Διόρθωση / Τοπικός εντοπισμός σφαλμάτων           | Jak naprawić / Debugowanie lokalne                      |

Error-code pages keep the error code as their title (`state_mismatch`); the error messages quoted on them
("verification not found") stay in English, since they are the strings readers search for in their logs.

### Terms from the plugin pages (A to L)

Plugins from account events to last login method, the API key pages and the plugins index. Third-party billing pages
keep the vendor's product and plan names in English.

| English                          | Greek (el)                                  | Polish (pl)                         |
| -------------------------------- | ------------------------------------------- | ----------------------------------- |
| subscription                     | συνδρομή                                    | subskrypcja                         |
| trial / free trial               | δοκιμαστική περίοδος                        | okres próbny                        |
| customer (billing)               | πελάτης                                     | klient                              |
| customer portal / billing portal | πύλη πελατών / πύλη χρέωσης                 | portal klienta                      |
| checkout                         | checkout (EN)                               | checkout                            |
| invoice                          | τιμολόγιο                                   | faktura                             |
| billing / billing period         | χρέωση / περίοδος χρέωσης                   | rozliczenia / okres rozliczeniowy   |
| seats                            | θέσεις (seats)                              | miejsca (seats)                     |
| grace period                     | περίοδος χάριτος                            | okres karencji                      |
| Merchant of Record               | Merchant of Record (EN)                     | Merchant of Record (EN)             |
| device code / user code          | κωδικός συσκευής / κωδικός χρήστη           | kod urządzenia / kod użytkownika    |
| poll / polling                   | polling (EN)                                | odpytywanie / odpytuj               |
| delivery mode (CIBA)             | τρόπος παράδοσης (delivery mode)            | tryb dostarczania                   |
| actor (token exchange)           | ο actor (EN)                                | aktor                               |
| redeem (a code or request)       | εξαργύρωση                                  | wymienić (na tokeny)                |
| discovery / discovery document   | discovery (EN) / έγγραφο discovery          | discovery / dokument discovery      |
| metadata / metadata document     | μεταδεδομένα / έγγραφο μεταδεδομένων        | metadane / dokument metadanych      |
| capability (Agent Auth)          | δυνατότητα (capability)                     | uprawnienie (capability)            |
| ban / unban                      | αποκλεισμός / άρση αποκλεισμού              | blokowanie / odblokowywanie         |
| pagination                       | σελιδοποίηση                                | paginacja                           |
| key pair                         | ζεύγος κλειδιών                             | para kluczy                         |
| prefix                           | πρόθεμα (prefix)                            | prefiks                             |
| fallback (to the database)       | εφεδρεία                                    | zachowanie awaryjne                 |
| rolling / sliding window         | κυλιόμενο παράθυρο                          | okno kroczące                       |
| storage mode                     | τρόπος αποθήκευσης                          | tryb przechowywania                 |
| breaking change                  | αλλαγή που σπάει τη συμβατότητα             | zmiana niezgodna wstecz             |
| bound (session, cookie, key)     | δεμένη / δεμένο                             | powiązana / powiązany               |
| replay protection                | προστασία από επιθέσεις επανάληψης (replay) | ochrona przed powtórzeniem (replay) |
| session token                    | session token (EN)                          | token sesji                         |

The `<Tabs items>` and `<Tab value>` strings stay in English on these pages, as on the pages translated before them;
`<Card title>`, `<Accordion title>`, `<Step title>` and APIMethod `note` texts are translated.

### Terms from the plugin pages (magic link to waitlist, OAuth provider, SSO)

OAuth provider, SSO, two-factor, passkey, organization and the smaller plugins. Where the blocks above give two
variants, these pages use the one the translated pages already use most: Greek `αξιόπιστα origins`,
`σύνδεση λογαριασμών`, `συγκατάθεση`, `κεφαλίδα`; Polish `zaufane originy`, `refresh token` / `ID token` (EN),
`dane uwierzytelniające`.

| English                            | Greek (el)                                             | Polish (pl)                                                   |
| ---------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------- |
| authorization server               | διακομιστής εξουσιοδότησης                             | serwer autoryzacji                                            |
| resource server                    | διακομιστής πόρων (resource server)                    | serwer zasobów (resource server)                              |
| authorization code                 | authorization code (EN)                                | kod autoryzacji (authorization code)                          |
| grant type                         | grant type (EN), ο grant type                          | typ grantu (grant type)                                       |
| consent / consent page             | συγκατάθεση / σελίδα συγκατάθεσης                      | zgoda / strona zgody                                          |
| public / confidential client       | δημόσιος / εμπιστευτικός client                        | klient publiczny / poufny                                     |
| dynamic client registration        | δυναμική εγγραφή clients (dynamic client registration) | dynamiczna rejestracja klientów (dynamic client registration) |
| opaque token                       | αδιαφανές token (opaque)                               | token nieprzezroczysty (opaque)                               |
| token introspection                | token introspection (EN)                               | introspekcja tokenu (introspection)                           |
| discovery / metadata               | discovery (EN) / μεταδεδομένα                          | discovery (EN) / metadane                                     |
| signing key / key rotation         | κλειδί υπογραφής / εναλλαγή κλειδιών                   | klucz podpisujący / rotacja kluczy                            |
| signature / certificate            | υπογραφή / πιστοποιητικό                               | podpis / certyfikat                                           |
| nonce / state (OAuth)              | nonce / state (EN)                                     | nonce / state (EN)                                            |
| assertion (SAML, client assertion) | assertion (EN)                                         | asercja (assertion)                                           |
| service provider (SAML)            | πάροχος υπηρεσιών (SP)                                 | dostawca usług (SP)                                           |
| IdP-initiated / SP-initiated       | IdP-initiated / SP-initiated (EN)                      | IdP-initiated / SP-initiated (EN)                             |
| attribute mapping                  | αντιστοίχιση attributes (attribute mapping)            | mapowanie atrybutów                                           |
| domain / domain verification       | domain (EN), το domain / επαλήθευση domain             | domena / weryfikacja domeny                                   |
| DNS record                         | εγγραφή DNS                                            | rekord DNS                                                    |
| relying party (WebAuthn)           | relying party (EN)                                     | strona ufająca (relying party)                                |
| attestation                        | attestation (EN)                                       | atestacja (attestation)                                       |
| authenticator / authenticator app  | authenticator (EN) / εφαρμογή authenticator            | uwierzytelniacz (authenticator) / aplikacja uwierzytelniająca |
| backup codes                       | εφεδρικοί κωδικοί (backup codes)                       | kody zapasowe (backup codes)                                  |
| trusted device                     | αξιόπιστη συσκευή                                      | zaufane urządzenie                                            |
| active organization / active team  | ενεργός οργανισμός / ενεργή ομάδα                      | aktywna organizacja / aktywny zespół                          |
| owner / admin (roles)              | κάτοχος / διαχειριστής                                 | właściciel / administrator                                    |
| access control                     | έλεγχος πρόσβασης                                      | kontrola dostępu                                              |
| wallet (crypto)                    | πορτοφόλι (wallet)                                     | portfel (wallet)                                              |
| webhook                            | webhook (EN), πληθ. τα webhooks                        | webhook, lm. webhooki                                         |
| checkout / customer portal         | checkout (EN) / πύλη πελάτη (customer portal)          | checkout / portal klienta                                     |
| subscription / usage-based billing | συνδρομή / χρέωση βάσει χρήσης                         | subskrypcja / rozliczanie na podstawie użycia                 |
| waitlist                           | λίστα αναμονής                                         | lista oczekujących                                            |
| phone number                       | αριθμός τηλεφώνου                                      | numer telefonu                                                |
| one-time token                     | token μίας χρήσης                                      | jednorazowy token                                             |
| tool (MCP)                         | εργαλείο                                               | narzędzie                                                     |
| AI agent                           | AI agent (EN), ο agent                                 | agent AI                                                      |
| retry / delivery (events)          | επανάληψη / παράδοση                                   | ponowienie / dostarczenie                                     |
| test utilities / fixture           | βοηθητικά εργαλεία δοκιμών / fixture (EN)              | narzędzia testowe / fixture                                   |
| sign-in flow                       | ροή σύνδεσης                                           | przepływ logowania                                            |
| peer dependency                    | peer dependency (EN)                                   | zależność peer                                                |
| Install the plugin (heading)       | Εγκατάσταση του plugin                                 | Zainstaluj wtyczkę                                            |
| Add the plugin to your auth config | Προσθήκη του plugin στη ρύθμιση ελέγχου ταυτότητας     | Dodaj wtyczkę do konfiguracji auth                            |
| Add the client plugin              | Προσθήκη του plugin στον client                        | Dodaj wtyczkę klienta                                         |
| Migrate the database               | Εκτέλεση των migrations                                | Przeprowadź migrację bazy danych                              |
| Configuration Options / Endpoints  | Επιλογές ρύθμισης / Endpoints                          | Opcje konfiguracji / Endpointy                                |
| Reference (page title)             | Αναφορά                                                | Dokumentacja referencyjna                                     |

### Terms from the guides

Upgrade and migration guides, the production patterns and the platform guides. Section labels such as "What to do:"
recur on every upgrade note, so they are fixed here too.

| English                                   | Greek (el)                                         | Polish (pl)                                   |
| ----------------------------------------- | -------------------------------------------------- | --------------------------------------------- |
| upgrade (noun / verb)                     | αναβάθμιση / αναβαθμίστε                           | aktualizacja / zaktualizuj                    |
| migrate from a service / migration guide  | μετάβαση από το X / οδηγός μετάβασης               | migracja z X / przewodnik migracji            |
| migration script                          | script μετάβασης (migration script)                | skrypt migracji                               |
| breaking change                           | αλλαγή που σπάει τη συμβατότητα (breaking change)  | zmiana niezgodna wstecz (breaking change)     |
| What to do: (upgrade notes)               | Τι πρέπει να κάνετε:                               | Co zrobić:                                    |
| production patterns                       | Μοτίβα για την παραγωγή                            | Wzorce produkcyjne                            |
| The problem / When to use it / Pitfalls   | Το πρόβλημα / Πότε να το χρησιμοποιήσετε / Παγίδες | Problem / Kiedy tego użyć / Pułapki           |
| Reference (closing heading)               | Αναφορά                                            | Dokumentacja referencyjna                     |
| Wrapping Up / Additional Resources        | Ολοκλήρωση / Επιπλέον πόροι                        | Podsumowanie / Dodatkowe materiały            |
| cutover                                   | αλλαγή συστήματος (cutover)                        | przełączenie (cutover)                        |
| seed (users, rows)                        | εισαγωγή (seed)                                    | seedowanie / seeduj                           |
| preview deployment                        | preview deployment (EN)                            | wdrożenie preview                             |
| subdomain                                 | υποτομέας (subdomain)                              | subdomena                                     |
| rewrite (proxy)                           | rewrite (EN)                                       | rewrite                                       |
| prerendered                               | προαποδοσμένη (prerendered)                        | prerenderowana                                |
| key set (JWKS)                            | σύνολο κλειδιών (key set)                          | zestaw kluczy (key set)                       |
| round trip                                | επιπλέον αίτημα (round trip)                       | dodatkowe żądanie (round trip)                |
| service provider (SP)                     | πάροχος υπηρεσιών (SP)                             | dostawca usług (SP)                           |
| assertion (SAML)                          | assertion (EN)                                     | asercja (assertion)                           |
| device authorization                      | εξουσιοδότηση συσκευής (device authorization)      | autoryzacja urządzenia (device authorization) |
| resource server                           | διακομιστής πόρων (resource server)                | serwer zasobów (resource server)              |
| grant (OAuth) / introspection             | grant / introspection (EN)                         | grant (EN) / introspekcja (introspection)     |
| opaque token                              | αδιαφανές (opaque) token                           | nieprzezroczysty token                        |
| confidential / public client              | εμπιστευτικός / δημόσιος client                    | klient poufny / publiczny                     |
| verifier (token)                          | επαληθευτής (verifier)                             | weryfikator                                   |
| replay (a token)                          | επανάληψη (replay)                                 | ponowne użycie (replay)                       |
| discovery / discovery document            | discovery (EN) / έγγραφο discovery                 | discovery / dokument discovery                |
| array                                     | array (EN), πληθ. τα arrays                        | tablica                                       |
| encrypted at rest                         | κρυπτογραφημένα κατά την αποθήκευση                | szyfrowane w spoczynku                        |
| fallback                                  | fallback (EN)                                      | fallback / rozwiązanie zastępcze              |
| pagination                                | σελιδοποίηση (pagination)                          | paginacja                                     |
| bulk user export                          | μαζική εξαγωγή χρηστών                             | hurtowy eksport użytkowników                  |
| backup codes                              | εφεδρικοί κωδικοί                                  | kody zapasowe                                 |
| maintenance window                        | παράθυρο συντήρησης                                | okno serwisowe                                |
| browser extension                         | επέκταση προγράμματος περιήγησης                   | rozszerzenie przeglądarki                     |
| checklist                                 | λίστα ελέγχου                                      | lista kontrolna                               |
| auth server                               | διακομιστής auth                                   | serwer uwierzytelniania                       |
| bundle                                    | bundle (EN)                                        | bundle                                        |
| Tab labels that are prose ("Client-side") | Πλευρά client / Πλευρά διακομιστή                  | Po stronie klienta / Po stronie serwera       |

A `<Tab value>` label that is prose is translated the same way in the `items` list of its `<Tabs>`; labels that are
names (Auth.js, Postgres, TanStack Query) stay as they are.

### Terms from the SCIM, outbound provisioning, SAML identity provider and audit log pages

These pages were translated by several hands in one pass; the rows record where they were made to agree. Where a
word here also has a row above ("tenant", "provisioning", "assertion", "impersonation"), the row above holds.

| English                                       | Greek (el)                                    | Polish (pl)                                     |
| --------------------------------------------- | --------------------------------------------- | ----------------------------------------------- |
| connection (SCIM)                             | connection (EN), το connection                | połączenie                                      |
| directory (the customer's identity directory) | κατάλογος                                     | katalog (directory)                             |
| connection catalog / role catalog             | κατάλογος connections / κατάλογος ρόλων       | katalog połączeń / katalog ról                  |
| registry (of targets, service providers)      | μητρώο                                        | rejestr                                         |
| target (outbound provisioning)                | προορισμός (target)                           | cel (target)                                    |
| deprovisioning                                | deprovisioning (EN)                           | deaprowizacja (deprovisioning)                  |
| reconcile / reconciliation                    | εναρμόνιση (reconcile)                        | uzgadnianie (reconcile)                         |
| drift                                         | αποκλίσεις (drift)                            | rozbieżności (drift)                            |
| decommission (a target, a connection)         | παροπλισμός (decommission)                    | wycofanie z użytku (decommission)               |
| retire (a key, a credential)                  | απόσυρση / αποσύρω                            | wycofanie / wycofać                             |
| purge                                         | εκκαθάριση (purge)                            | trwałe usunięcie (purge)                        |
| adopt, take over (an account)                 | ανάληψη / αναλαμβάνω                          | przejęcie / przejąć (adopt)                     |
| fence                                         | φραγή (fence)                                 | bariera (fence)                                 |
| tombstone                                     | tombstone (EN)                                | znacznik usunięcia (tombstone)                  |
| grant (of a role)                             | εκχώρηση (grant)                              | przyznanie (roli)                               |
| job / queue                                   | εργασία / ουρά                                | zadanie / kolejka                               |
| delivery / attempt                            | παράδοση / απόπειρα                           | dostarczenie / próba                            |
| backoff                                       | καθυστέρηση (backoff)                         | odstęp (backoff)                                |
| scheduled run                                 | προγραμματισμένη εκτέλεση                     | zaplanowane uruchomienie                        |
| host administrator, host manager              | κεντρικός διαχειριστής (host administrator)   | administrator hosta                             |
| stored target                                 | αποθηκευμένος προορισμός                      | zapisany cel                                    |
| audit history                                 | ιστορικό ελέγχου                              | historia audytu                                 |
| service account                               | λογαριασμός υπηρεσίας (service account)       | konto usługi (service account)                  |
| root IdP                                      | ριζικός (root) IdP                            | główny IdP                                      |
| managed (signing) key                         | διαχειριζόμενο κλειδί (υπογραφής)             | zarządzany klucz (podpisujący)                  |
| per-tenant keys                               | κλειδιά ανά tenant                            | osobne klucze dla dzierżaw                      |
| identifier secret                             | μυστικό αναγνωριστικών                        | sekret identyfikatorów                          |
| persistent NameID                             | μόνιμο (persistent) NameID                    | NameID typu persistent                          |
| self-signed certificate                       | αυτοϋπογεγραμμένο πιστοποιητικό               | certyfikat samopodpisany (self-signed)          |
| pin (a certificate, an entity ID)             | δεσμεύω (pin)                                 | przypiąć                                        |
| Single Logout                                 | Single Logout (EN)                            | Single Logout (EN)                              |
| logout participant                            | συμμετέχων                                    | uczestnik (wylogowania)                         |
| step-up authentication                        | έλεγχος ταυτότητας step-up                    | uwierzytelnianie step-up                        |
| requested authentication context              | ζητούμενο πλαίσιο ελέγχου ταυτότητας          | żądany kontekst uwierzytelnienia                |
| unsolicited response                          | αυτόκλητη (unsolicited) απόκριση              | niezamówiona (unsolicited) odpowiedź            |
| resume link                                   | σύνδεσμος συνέχισης                           | link wznowienia                                 |
| delegated administration                      | ανάθεση διαχείρισης                           | administracja delegowana                        |
| account policy                                | πολιτική λογαριασμών                          | zasady dotyczące konta                          |
| best effort                                   | κατά το δυνατόν (best effort)                 | w miarę możliwości (best effort)                |
| fail closed                                   | αποτυγχάνει με κλειστή πρόσβαση (fail closed) | odmawia (fail closed)                           |
| digest                                        | σύνοψη (digest)                               | skrót (digest)                                  |
| unique constraint                             | περιορισμός μοναδικότητας                     | ograniczenie unikalności                        |
| collation                                     | collation (EN)                                | sortowanie (collation)                          |
| commit / roll back (a transaction)            | commit / rollback (EN)                        | zatwierdzić / wycofać                           |
| proof of possession / proof of presence       | απόδειξη κατοχής / απόδειξη παρουσίας         | dowód posiadania / potwierdzenie obecności      |
| retention / prune (audit log)                 | διατήρηση / εκκαθάριση                        | okres przechowywania / usuwanie starych wierszy |

## Checks before committing

From `docs/`:

```bash
pnpm sync-versions   # validate-links reads the synced copy in content/_generated; without this it checks stale files
node scripts/validate-meta.ts content/docs
node scripts/validate-translations.ts
node scripts/validate-links.ts
pnpm vitest run
```

`validate-meta` checks that every `meta.<lang>.json` lists the same pages as `meta.json`; `validate-links` checks the
links and `[#anchor]` headings of translated pages as well as English ones.

`validate-translations` compares every translation with its English page and reports, with line numbers, a different
number of lines or a line whose structure differs: headings and their `[#anchor]`, inline code, link targets, component
tags, table cells, frontmatter keys, and any change in code. It does not read the wording, so a changed English sentence
with the same structure is still yours to translate. When the English page changes, change its translations on the same
lines.
