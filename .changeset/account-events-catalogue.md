---
"entro-auth": minor
---

`accountEvents` can now report sign-ups, account changes, verified addresses, password changes, bans, two-factor changes, new sessions and organization membership, besides ended sessions and deleted accounts. Choose them with the new `events` option; the default is still `session.ended` and `user.deleted`, so an upgrade sends nothing new. Each event is observed where the library writes, so changes made through `auth.api`, the admin plugin or other plugins are reported like those made over HTTP. `user.updated` names the fields that changed; apart from the account's current email and name, which every user event carries, their values are not sent, and no event carries a password, token or two-factor secret. `AccountEvent` takes the subscribed event names as a type argument and defaults to the two original events.
