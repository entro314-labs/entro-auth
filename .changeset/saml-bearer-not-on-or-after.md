---
"@entro-auth/sso": patch
---

SAML sign-in now checks the bearer confirmation deadline (`NotOnOrAfter` on the `SubjectConfirmationData` whose `Recipient` matches) and keeps each used assertion ID reserved for the whole window in which the assertion could be accepted. Configure your IdP to send `NotOnOrAfter` on that element, even when `requireTimestamps` is off.
