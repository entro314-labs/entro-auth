---
"entro-auth": patch
---

A verification value that is used up is handed back with its creation and update times as dates when verification values are kept in secondary storage alone and the storage client parses the JSON itself. They came back as text, so a comparison with a date, such as the one that ties a reset link to the password it was issued for, could not be made.
