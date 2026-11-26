---
"@entro314labs/entro-auth-passkey": minor
---

`androidPasskeyOrigin` and `androidAssetLinks` turn the SHA-256 fingerprint of an Android app's signing certificate into the two things passkeys in that app need: the `android:apk-key-hash:` origin for the plugin's `origin` list, and the statement to serve at `/.well-known/assetlinks.json`.
