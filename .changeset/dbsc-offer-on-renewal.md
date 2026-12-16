---
"@entro-auth/dbsc": minor
---

A session that is not device-bound yet is offered registration again when it is renewed: turning two-factor on or off, `/renew-session`, `/email-otp/renew-session`, or a two-factor code check for a signed-in session. Before, a session renewed before its browser registered stayed unbound until it ended. This also binds sessions created before the plugin was added, the next time their user steps up. An offer made before the renewal still stops working, so a copy of it cannot bind the renewed session.
