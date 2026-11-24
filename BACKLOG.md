# Backlog

Known limits that were looked at and left, with what would have to change to lift them.

## A passkey whose delete the database does not confirm stays marked

If the database refuses or never answers a passkey delete, for example because a row elsewhere still points at it, that passkey stays marked. It still signs in, and no other passkey of the account can be removed until its removal goes through. An error cannot tell a delete that was refused from one that is still on its way, so the mark is only cleared when a delete comes back without an error.

- Where: the announcement in the account's claim (`packages/entro-auth/src/plugins/two-factor/claim.ts`, `removing` / `removingPasskey` / `removedPasskey`) and the delete guard (`packages/passkey/src/second-factor-guard.ts`, `PASSKEY_REMOVAL_PENDING`).
- What it would take: a way to tell the two cases apart, such as a delete the database can be asked about afterwards, or adapters that run the claim and the delete in one transaction. Short of that, the options are a second announcement slot, so other passkeys can still be removed, and refusing sign-in with a marked passkey.
- Added 2026-11-24.
