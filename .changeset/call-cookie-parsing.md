---
"@entro-auth/call": patch
---

Cookie headers are parsed more strictly. A value that starts with a double quote but does not end with one keeps all its characters (`a="abc` used to read as `ab`), pairs whose name is not a token or whose value contains a control character are skipped, and only spaces and tabs are trimmed. A repeated name still keeps its first valid value.
