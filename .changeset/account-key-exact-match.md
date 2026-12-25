---
"entro-auth": patch
---

An account is now found by its provider and account id only when both match exactly. The lookup trusted the database's comparison, and MySQL and SQL Server compare text without regard to case by default: an account id that differed from someone else's only in case, accents or trailing spaces resolved to their account, so a sign-in through a provider that issues such ids could land in the wrong user. Rows the database returns are now compared again, character for character. Two stored accounts whose ids differ only in case no longer make each other's sign-in fail with "Multiple accounts match".
