# Contributing to Entro Auth

Hi, we really appreciate your interest in contributing to Entro Auth. This guide will help you get started. Your contributions make Entro Auth even better for everyone. Before you begin, please take a moment to review the following guidelines.

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md).

## Repository Setup

1. Fork the repository and clone it locally:

   ```bash
   git clone https://github.com/your-username/entro-auth.git
   cd entro-auth
   ```

2. Install Node.js (LTS version recommended)

   > **Note**: This project is configured to use
   > [nvm](https://github.com/nvm-sh/nvm) to manage the local Node.js version,
   > as such this is the simplest way to get you up and running.

   Once installed, use:

   ```bash
   nvm install
   nvm use
   ```

   Alternatively, see
   [Node.js installation](https://nodejs.org/en/download) for other supported
   methods.

3. Install [pnpm](https://pnpm.io/)

   ```bash
   npm install -g pnpm
   ```

   pnpm switches to the version pinned in `packageManager` automatically.

4. Install project dependencies:

   ```bash
   pnpm install
   ```

5. Build the project:

   ```bash
   pnpm build
   ```

## Testing

Bug fixes and new features must include tests.

Run the full test suite:

```bash
pnpm test
```

Or filter by file or directory:

```bash
pnpm vitest packages/entro-auth/src/plugins/organization --run
```

### Unit Tests

Use `getTestInstance()` from `entro-auth/test` to set up test instances:

```typescript
import { getTestInstance } from "entro-auth/test";

const { client, auth } = await getTestInstance({
  plugins: [organization()],
});
```

### Database Adapter Tests

Adapter tests require Docker containers. Start them before running adapter tests:

> **Note:** On macOS, the MSSQL container requires Rosetta emulation and at
> least 2 GB of allocated memory.

```bash
docker compose up -d
```

### Regression Tests

When writing a test for a specific GitHub issue, add a `@see` comment:

```typescript
/**
 * @see https://github.com/better-auth/better-auth/issues/1234
 */
it("should handle the previously broken behavior", async () => {
  // ...
});
```

## Documentation

The documentation site lives in `docs/` and content is organized under `docs/content/docs/` by topic.

To run the docs locally:

```bash
pnpm -F docs dev
```

When making changes to public APIs, please update the relevant documentation.

## Issue Guidelines

Before opening an issue, search existing issues to avoid duplicates.
We provide templates to help you get started.

### Bug Reports

Use the [bug report template](https://github.com/entro314-labs/entro-auth/issues/new?template=bug_report.yml).
Provide a clear description of the bug with steps to reproduce and a minimal
reproduction.

### Feature Requests

New features start with discussion. Open a [feature request](https://github.com/entro314-labs/entro-auth/issues/new?template=feature_request.yml) describing the problem, your proposed solution, and how it would benefit the project. This gives us room to align on scope and API shape before anyone writes code.

### Social Provider Integrations

New social providers that can be supported by the
[Generic OAuth plugin](https://entroauth.com/docs/plugins/generic-oauth)
default to a community-maintained helper. Entro Auth prioritizes extensibility
over maintaining the details of every provider integration.
Adding a provider to this repository is an ongoing maintenance commitment and
requires Entro Auth to commit to maintaining it.

| Integration | Criteria | Maintainer |
| --- | --- | --- |
| Built-in social provider | Broad use or provider-specific behavior beyond Generic OAuth | Entro Auth |
| Built-in provider helper | Broad demand and supported by Generic OAuth | Entro Auth |
| Community provider helper | Supported by Generic OAuth | Provider or community |

When a missing capability is provider-agnostic, prefer improving Generic OAuth
over adding provider-specific code.

Open a feature request before implementing a built-in social provider or
built-in provider helper. A vendor contribution or support in another auth
library may demonstrate demand, but does not by itself determine whether Entro
Auth will maintain the integration.

Community helpers can be developed and published independently. They may be
submitted for listing in the
[Other Social Providers](https://entroauth.com/docs/authentication/other-social-providers#community-provider-helpers)
documentation. A listing must identify the package, repository, documentation,
maintainer, supported Entro Auth versions, and relevant tests. Helpers must use
Entro Auth's public APIs and document their callback URL, scopes, and token
endpoint authentication.

### Security Reports

Do not open a public issue for security vulnerabilities.
Report them via [GitHub Security Advisories](https://github.com/entro314-labs/entro-auth/security/advisories/new) instead.
See [SECURITY.md](/SECURITY.md) for details.

## Pull Request Guidelines

> [!NOTE]
> Discuss new features and other large changes in an issue before implementation.
> Pull requests that introduce features before this discussion, or whose scope is
> too broad for effective review, may be closed without detailed review.
> In turn, the Entro Auth team aims to participate in these community discussions
> promptly and provide clear direction, so contributors can avoid investing in
> work that may not align with the project.

### Code Formatting and Linting

[Lefthook](https://lefthook.dev/) runs linting, formatting, and spell checking
in parallel on every commit. Additional checks like dependency linting (knip),
type checking, and tests run in CI.

To skip a specific hook by command name, use `LEFTHOOK_EXCLUDE`:

```bash
LEFTHOOK_EXCLUDE=spell git commit -m "your message"
```

Run `pnpm typecheck` and make sure it passes before opening your PR.

### Checks on a Pull Request

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull
request and every push to `main`. Each job can be run locally from the
repository root:

| Job | Locally |
| --- | --- |
| Lint and format | `pnpm lint` and `pnpm format:check` |
| Typecheck | `pnpm typecheck` |
| Build and package checks | `pnpm build`, then `pnpm check:declarations`, `pnpm typecheck:packed`, `pnpm -r --filter "./packages/*" --filter "!@entro-auth/agent-cli" run lint:package` and `pnpm -r --filter "./packages/*" run lint:types` |
| Dependencies | `pnpm lint:dependencies` (knip, then knip in production mode) |
| Test | `docker compose up -d postgres postgres-kysely mysql mysql-kysely`, `pnpm build`, then `pnpm test --concurrency=2` |
| Docs | `pnpm build`, then `pnpm -F docs build`, `pnpm -F docs validate:docs` and `pnpm vitest run --project docs` |

Without those containers some database tests fail and others skip themselves,
so a local run is comparable with CI only when they are up.

### Branch Targeting

- **`main` is the stable track.** It ships bug fixes, security work, additive
  improvements, and behavior changes that do not require user action. New
  capabilities can land here too as long as they are well-tested, non-breaking,
  and safe to adopt immediately.
- **`next` is the beta track.** It ships new features, refactors, and breaking
  changes, after a beta cycle that gives users a window to adapt. Target
  `next` directly when fixing behavior that exists only on that branch. Such
  a fix can carry a patch changeset.

Automation moves PRs with `minor` or `major` changesets from `main` to `next`
for you.

### Changesets

PRs that touch `packages/**` need a changeset before they can be merged. Run
`pnpm changeset` when you're ready to submit, or update it during review if
your changes evolve. The CLI walks you through picking the affected packages,
a bump type, and a short user-facing description for the changelog. Commit
the generated file with your PR.

Pick the bump type based on user impact:

- **`patch`** for bug fixes and additive changes existing users don't need to know about.
- **`minor`** or **`major`** for anything existing users need to be aware of (see [Branch Targeting](#branch-targeting)).

A good description:

- Write for end users reading the changelog, not for the PR reviewer.
- Be clear and concise.
- Explain what changed, not a commit-style prefix (e.g. `fix:`, `feat:`).
- Describe the symptom users see, not the internal cause.
- Cover one user-visible change. If your PR fixes several things, add one
  changeset for each.

A change that can stop something that worked on the release before is a
breaking change, whatever its bump type: a request or a setting that is now
refused, a new limit, a hook that runs where it did not, a value an
application was given that it no longer gets. Start its changeset's text with
`BREAKING: `, then say what stops working and what to do about it:

```md
---
"@entro-auth/scim": minor
---

BREAKING: SCIM PATCH requests are limited to 2,000 operations. A larger
request answers `400`.

**What to do:** raise `patch.maxOperations` if your directory sends more.
```

The release puts these entries in a **Breaking Changes** section of their
own, above the others, in each package's `CHANGELOG.md` and in `RELEASES.md`,
without the mark. Give a breaking change a changeset of its own, so the
section lists it once and nothing else rides along.

If you're not sure whether your change needs one, a maintainer will handle
it before merge.

### Releasing

All packages share one version and are released together. The steps:

1. Each user-visible change carries a changeset (above).
2. `pnpm ci:version` writes the versions and each package's `CHANGELOG.md` (changesets), and the version's section of `RELEASES.md`, which collects every package's entries once and moves those marked `BREAKING: ` into a Breaking Changes section (`scripts/release-notes.mjs`). What someone must know before upgrading goes in `scripts/release-notes/<version>.md`, written before this step: its text opens the section. Review it and commit it as `chore: version packages <version>`.
3. `pnpm release` runs [release-kit](https://github.com/entro314-labs/release-kit) with `release.config.json`: preflight (clean tree on an up-to-date `main`, tag free, `gh` and `npm` logged in, signing key known to GitHub) and `verify` (build, `check:declarations`, typecheck, lint, `typecheck:packed`) before anything changes; then a signed tag `v<version>` carrying the `RELEASES.md` section, one push of branch and tag, and the GitHub release, marked as a prerelease for a prerelease version.
4. The pushed tag starts `.github/workflows/publish.yml`, which builds, copies the license into each package and runs `scripts/entro-publish.mjs` (new packages first; `latest`). npm trusts that workflow as each package's publisher, so it needs no token and each version carries provenance. Watch it with `gh run watch --repo entro314-labs/entro-auth`.
5. Check that the published packages report the new version: `npx @entro-auth/cli@<version> --version` and `npx @entro-auth/agent-cli@<version> --version` must both print it.

A package npm has never seen cannot trust the workflow yet, so the workflow refuses it. Publish such a release from a terminal instead (`node scripts/entro-license.mjs && node scripts/entro-publish.mjs`: staged for one approval on npmjs.com when npm asks for a second factor), then run `node scripts/entro-trust.mjs` in a terminal of your own to make the workflow the publisher of every package (one second factor per package it changes).

Never hard-code a version a package reports at runtime (a CLI's `--version`, an MCP server's info, a plugin's `version`). Read it from the package's `package.json` through its `src/version.ts`, so the version bump in step 2 updates it with every release.

`pnpm build` runs `tsc --build` before the packages' own builds: tsdown's declaration build reads the referenced packages' `tsc --build` output, and without it, in a fresh tree, every plugin is typed as the bare `EntroAuthPlugin` (1.10.1 and 1.10.3 were published that way). `pnpm check:declarations` fails such a build, in `verify` and in the publish workflow.

`pnpm release --dry-run` prints every step and changes nothing. A run that stopped can be run again: the tag, the published versions and the GitHub release are each skipped when they exist.

The `upstream` remote should not fetch tags (`git config remote.upstream.tagOpt --no-tags`): Better Auth tags the same version numbers, and its tags would collide with this repository's.

### Submitting a PR

1. Open a pull request against the branch selected under [Branch Targeting](#branch-targeting).

2. PR titles must follow the [Conventional Commits](https://www.conventionalcommits.org/)
   format, with an optional scope for the affected package or feature:

   ```
   `feat(scope): description` or
   `fix(scope): description` or
   `perf: description` or
   `docs: description` or
   `chore: description` etc.
   ```

   - The subject must start with a lowercase letter.
   - Use `docs` when changes are confined to `docs/`.
   - Append `!` for breaking changes (e.g. `feat(scope)!: description`). A breaking change may ship in a minor release, in the Breaking Changes section of its notes; a maintainer decides for each release.
   - A commit that makes a breaking change also ends with a section of its own, after a blank line: `BREAKING CHANGE:` followed by what stops working and what to do. `git log --grep='^BREAKING CHANGE:'` then lists every breaking commit.

     ```
     feat(scim)!: limit a PATCH request to 2,000 operations

     A request of any size was read and applied in one transaction.

     BREAKING CHANGE: a SCIM PATCH with more than 2,000 operations answers
     400. Raise patch.maxOperations if your directory sends more.
     ```

3. In your PR description:
   - Clearly describe what you changed and why
   - Reference related issues (e.g. "Closes #1234")
   - List any potential breaking changes
   - Add screenshots for UI changes

## Maintenance Guidelines

The following rules apply to issues and PRs:

- **Core schema:** We do not currently accept core schema changes due to their
  broad impact on existing systems.

### Issue Triage

These labels communicate current maintainer intent and the next step to
contributors. Straightforward issues may be resolved directly without entering
this flow.

An issue is untriaged until it has a `needs:*` or `target:*` label. Once
triaged, it has exactly one label from either group:

| Label | Meaning |
| --- | --- |
| `needs: info` | More information is required from the reporter. |
| `needs: repro` | A minimal reproduction is required. |
| `needs: discussion` | Further discussion is required to align on scope or direction. |
| `target: patch` | Accepted and can ship in a patch release. |
| `target: minor` | Accepted and requires a minor release. |
| `target: major` | Accepted and requires a major release. |

```text
Untriaged
    │
    ▼
Triaged
    ├─ needs: info / repro / discussion
    └─ target: patch / minor / major
    │
    ▼
Completed
```

On a triaged issue, the absence of a `needs:*` label means maintainers are not
currently requesting additional information, a reproduction, or further
discussion. Labels may be added, changed, or removed as the issue evolves.

A `target:*` label identifies the smallest release category that can contain the
change. It does not indicate priority or commit the issue to the next matching
release after the label is applied or work begins. The change may ship in any
later matching release. A milestone identifies the version currently planned;
an assignee or linked pull request indicates active work.

## Following Up on Closed Issues and PRs

Closed issues and PRs are automatically locked after 7 days of inactivity
and tagged with the `locked` label. This keeps follow-ups from piling up
on stale threads, so any new context can be triaged on its own.

If you're hitting a similar problem or have new information, open a new
issue or PR and reference the locked one.

## AI Policy

We welcome AI-assisted contributions, whether code or issue reports, as long
as they solve a real problem. Code must follow our coding standards and
include appropriate tests and documentation. You should also review and
understand what you're submitting well enough to discuss it. PRs and issues
that do not meet these guidelines will be closed. AI can reduce implementation
effort, but it does not reduce the cost of review, long-term maintenance,
compatibility, or support. We prioritize changes that align with the project's
direction over the volume of code submitted.
