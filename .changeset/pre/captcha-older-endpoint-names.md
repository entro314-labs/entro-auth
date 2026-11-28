---
"@entro314labs/entro-auth": patch
---

Protecting an endpoint with the captcha plugin now protects the older name it still answers under. `/forget-password/email-otp`, the email code plugin's earlier name for `/email-otp/request-password-reset`, mailed password codes without a token when only the current name was listed in `endpoints`.
