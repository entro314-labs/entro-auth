---
"entro-auth": patch
---

Write `twoFactorEnabled` from the admin plugin's `updateUser` under the account's two-factor claim. Turning it off now deletes the account's two-factor row, as `twoFactor.disable` does, and a request that arrives while the account is being changed answers `SECOND_FACTOR_CHANGE_IN_PROGRESS` (409). `twoFactorEnabled` has to be `true` or `false` there. The claim itself, `twoFactorClaim`, cannot be set through the admin plugin's `updateUser` or `createUser`.
