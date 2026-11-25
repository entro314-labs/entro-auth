---
"@entro314labs/entro-auth": patch
---

Stop a password set at an unverified sign-up from being inherited by whoever later verifies the address. With `requireEmailVerification` on, a sign-up for an address that already has an unverified account now compares the two passwords: if they differ, the account's pending password is removed, so the address's owner verifies an account with no password and sets one by resetting it; if they match, nothing changes. That sign-up is also sent the verification email a new sign-up gets, where it used to get none. Before this, someone could sign up with another person's address and their own password, and that password kept working once the owner verified the address. Accounts whose address is verified are not affected, and the response is the same as before.
