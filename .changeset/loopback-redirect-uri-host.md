---
"@entro-auth/oauth-provider": patch
---

Client registration now refuses an `http:` redirect URI such as `http://other.example\@localhost/callback`. Its text names an exact loopback host, so it was accepted for a native client, but a browser sends it to `other.example`: a self-registered client could have authorization codes delivered over plain HTTP to a host of its choice. A loopback redirect URI is now accepted only when the address it resolves to is that loopback host.
