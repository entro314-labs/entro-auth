---
"entro-auth": patch
---

Two `/organization/invite-member` requests for the same address and organization at the same moment no longer both create a pending invitation and send two emails. The request that stored its invitation second removes it and answers `USER_IS_ALREADY_INVITED_TO_THIS_ORGANIZATION` before any email is sent.
