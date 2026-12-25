# @entro-auth/scim

## 2.3.0

No changes in this release.

## 2.2.0

### Minor Changes

- a19f0be: New package for SCIM 2.0 provisioning. With the `scim()` plugin, an organization's directory (Okta, Microsoft Entra ID, Google Workspace and others) creates, updates, deactivates and removes its users and groups in your app over `/scim/v2`. A connection authenticates with a bearer credential, either one you configure or one the plugin issues and rotates per organization, and sees only the resources it provisioned. Groups carry directory-owned membership, which you can map to application roles.
