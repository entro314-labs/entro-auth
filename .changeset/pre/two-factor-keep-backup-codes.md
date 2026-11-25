---
"@entro314labs/entro-auth": patch
---

Leave an account's backup codes as they are when a setup is started while two-factor is already on. `twoFactor.enable` then answers without `backupCodes`: the codes are neither replaced, so a setup that is left unfinished no longer invalidates the ones the person saved, nor shown a second time. Codes that were all used are replaced with `generateBackupCodes`. An account that holds none, such as one with only sent codes, is still given codes.
