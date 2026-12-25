---
"@entro-auth/sso": patch
---

The SAML `saml.algorithms` policy now covers the XML signatures of an HTTP-POST response, including those of an assertion that arrives encrypted. `onDeprecated`, `allowedSignatureAlgorithms` and `allowedDigestAlgorithms` were only held against a `SigAlg` parameter, which a POST response does not carry, so a response signed with RSA-SHA1 or digested with SHA-1 was accepted whatever the policy said.

The default `onDeprecated: "warn"` still accepts RSA-SHA1 and SHA-1 with a warning: a response is refused only where you set `onDeprecated: "reject"` or an allow-list, and with no allow-list a signature or digest algorithm the plugin does not know is refused. An allow-list may hold short names such as `rsa-sha256`. RSA-PSS with SHA-256 (`SignatureAlgorithm.RSA_SHA256_MGF1`) is now among the accepted signature algorithms.
