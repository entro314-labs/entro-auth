---
"@entro-auth/sso": patch
---

A person who signs in through an organization's identity provider is now added to the organization the way the organization plugin adds any member. The automatic assignment wrote the member row itself, so it went past `membershipLimit`, ran neither `beforeAddMember` nor `afterAddMember`, and left the member's additional fields empty.

When the organization is full, or a hook refuses the member, the person is still signed in, without the membership, and a warning is logged. A role from `organizationProvisioning.getRole` is trimmed and its repeats dropped, as for any member.
