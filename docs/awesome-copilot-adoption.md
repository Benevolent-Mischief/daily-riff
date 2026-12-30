# Product Analyst profile adoption record

## Scope and pinned source

This record covers only `.github/agents/product-analyst.agent.md` in Daily
Riff. Its source is
[`Benevolent-Mischief/factory/.github/agents/product-analyst.agent.md`](https://github.com/Benevolent-Mischief/factory/blob/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af/.github/agents/product-analyst.agent.md)
at full Factory revision
`c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af`.
The pinned source file SHA-256 is
`4bd3d61127be909cc87e5e9be401dcc08d41e20d96efff1c3362c64485076551`;
it was verified before adoption. The profile is copied unchanged, ends with a
newline, and retains its explicit `read` and `search` tools and
`disable-model-invocation: true`.

The Factory profile identifies its upstream basis as
[`github/awesome-copilot/agents/se-product-manager-advisor.agent.md`](https://github.com/github/awesome-copilot/blob/72b50b3a8e3730d0d4f715cb8202740894414f74/agents/se-product-manager-advisor.agent.md)
at `72b50b3a8e3730d0d4f715cb8202740894414f74`. The corresponding Factory
MIT notice and upstream MIT notice are retained in
[`LICENSE-FACTORY.txt`](../LICENSE-FACTORY.txt) and
[`LICENSE-AWESOME-COPILOT.txt`](../LICENSE-AWESOME-COPILOT.txt).

## Prerequisites and outstanding blockers

Before this record and profile were added, the pinned Factory profile and the
“Minimum consumer onboarding requirements” in
[`runtime-security.md`](https://github.com/Benevolent-Mischief/factory/blob/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af/docs/runtime-security.md#minimum-consumer-onboarding-requirements)
were reviewed. That guidance says role execution remains blocked pending
verified target controls and recorded residual-risk decisions, and requires
each consumer to authorize and validate its own use.

- This adoption is for manual profile selection only. It does not invoke the
  profile, authorize a run, grant effective runtime permissions, or automate
  an issue handoff. No issue is assigned, edited, or closed by this change;
  Daily Riff issue #6 remains outside this work and is to remain open and
  unassigned.
- Before any run, obtain a fresh owner decision for the specific run and
  record a named owner and necessary authorization, scope, configuration,
  limits/cost approval, and residual-risk decision.
- Verify the actual target runtime and effective tool configuration, including
  filesystem, shell, network, environment/credential, repository/session,
  MCP/delegation, and approval boundaries, with approved synthetic
  positive/negative evidence inside independently verified containment.
  Keep real credentials, sensitive inputs, unapproved network access, and
  paid execution out of scope.
- Profile discoverability and runtime permission enforcement are separate
  questions. Neither has been tested in Daily Riff. Factory issue #10 status
  and evidence were not assessed here; even Factory evidence does not replace
  Daily Riff's own authorization and validation.
- The owner must record any eventual analyst response on Daily Riff issue #6.
  No analysis or implementation of that issue is authorized by this adoption.

These are outstanding blockers to any agent run. Owner review and merge
decision for this adoption PR also remain outstanding.

## Review and updates

The owner reviews the exact diff, verifies profile metadata, both notices,
source revision and file hash, scope, and the outstanding gates before deciding
on merge. After merge, check whether the profile is selectable from Daily
Riff's main-branch Agents UI without submitting a prompt; record that discovery
result separately from runtime-permission evidence. If it is absent, report
blocked. Roll back through a reviewed revert of the adoption PR.

Any future update must be a separately reviewed change: pin a full source
revision, verify and record its file hash, compare the complete profile and
notices against the current copy, and document every proposed adaptation.
Do not fetch mutable upstream content during a run. Stop for owner review if
the source, hash, metadata, notices, or intended scope differ; no deviation is
pre-approved.
