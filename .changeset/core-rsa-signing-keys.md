---
"@entro314labs/entro-auth-core": minor
---

`rsa` from `@entro314labs/entro-auth-core/utils/rsa` can sign: `rsa.generateSigningKeyPair` creates the RSA-PSS keys that `rsa.sign` and `rsa.verify` take, `rsa.importKey` imports a JWK for `"sign"` or `"verify"`, and both key pair generators accept a 3072-bit modulus.

Before, `rsa.generateKeyPair` made only RSA-OAEP keys, which `rsa.sign` rejected. The modulus and hash parameters are typed `RSAModulusLength` and `RSAHash`, exported from `utils/type`.
