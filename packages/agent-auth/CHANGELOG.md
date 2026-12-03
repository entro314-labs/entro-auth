# @entro-auth/agent-auth

## 1.8.0-rc.12

No changes in this release.

## 1.8.0-rc.11

No changes in this release.

## 1.8.0-rc.10

### Patch Changes

- cb6e12c: A package that exports its auth instance builds with `declaration: true`. Under TypeScript 7 and a strict install (pnpm), `export const auth = entroAuth(...)` failed with TS2883 or TS4023 as soon as a plugin was configured, because the type of the instance named types of `zod`, `better-call` and `@simplewebauthn/server` that our packages did not export; the way out was to add `zod` to the application or to keep the instance private. The main package now exports the `zod` types an instance names, the core package exports `SchemaCheck`, the passkey package exports the three WebAuthn JSON types its endpoints answer with, the agent-auth package exports `BatchResponseItem`, and the device authorization endpoint no longer carries a `better-call` type that cannot be named. `@entro314labs/entro-auth-opsisid` now lists `better-call` as a peer dependency, as the other plugin packages do, where it used to carry a private copy of its types.

## 1.8.0-rc.9

No changes in this release.

## 1.8.0-rc.8

No changes in this release.

## 1.8.0-rc.7

No changes in this release.

## 1.8.0-rc.6

No changes in this release.

## 1.8.0-rc.5

No changes in this release.

## 1.8.0-rc.4

No changes in this release.

## 1.8.0-rc.3

No changes in this release.

## 1.8.0-rc.2

No changes in this release.

## 1.8.0-rc.1

No changes in this release.

## 1.8.0-beta.15

No changes in this release.

## 1.8.0-beta.14

No changes in this release.

## 1.8.0-beta.13

No changes in this release.

## 1.8.0-beta.12

### Minor Changes

- 4723bd1: Add `@entro314labs/entro-auth-agent-auth`, the Agent Auth Protocol server plugin (agent identity, registration, and capability-based authorization), vendored from better-auth/agent-auth 0.6.2 and ported to this version.

## Unreleased

Vendored from better-auth/agent-auth at `e89bd03` (`@better-auth/agent-auth` 0.6.2). For the history before that, see the upstream repository.
