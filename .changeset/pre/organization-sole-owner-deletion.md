---
"@entro314labs/entro-auth": minor
---

`organization({ confirmSoleOwnerDeletion: true })` holds the deletion of an account that is an organization's only owner. Leaving, removal and demotion were refused for the last holder of the creator role, and deleting the account went round all three. With the option, `deleteUser` and its emailed link answer 409 `YOU_ARE_THE_ONLY_OWNER_OF_AN_ORGANIZATION` with the organizations, until the person accepts each through `organization.acknowledgeSoleOwnerDeletion`. Off by default.
