# Factory adoption record and source inventory

This is the single source inventory for material Daily Riff takes from Factory.
It stays in `docs/`, which Pages publishes, because the unchanged role profiles
link to this path. Other operating material is outside `docs/`.

- **Source:** [`Benevolent-Mischief/factory` at `c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af`](https://github.com/Benevolent-Mischief/factory/tree/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af)
- **Upstream basis of the profiles:** [`github/awesome-copilot` at `72b50b3a8e3730d0d4f715cb8202740894414f74`](https://github.com/github/awesome-copilot/tree/72b50b3a8e3730d0d4f715cb8202740894414f74), as stated by Factory. It was not re-fetched or compared for this record.
- **Owner:** @anothergeorgecoldham (permissions, incidents, cost, delivery, updates and rollback)
- **Notices:** Factory MIT in [`LICENSE-FACTORY.txt`](../LICENSE-FACTORY.txt); upstream MIT in [`LICENSE-AWESOME-COPILOT.txt`](../LICENSE-AWESOME-COPILOT.txt)
- **Start here:** [owner handoff guide](../handoff/README.md)

## Inventory

Hashes are SHA-256 of file content. Update them in the same PR as any change.

| Source path | Source SHA-256 | Daily Riff path | Daily Riff SHA-256 |
| --- | --- | --- | --- |
| `.github/agents/product-analyst.agent.md` | `4bd3d61127be909cc87e5e9be401dcc08d41e20d96efff1c3362c64485076551` | `.github/agents/product-analyst.agent.md` | same |
| `.github/agents/ux-designer.agent.md` | `624742d3cd259feda58dc0890acc10cd117c43ff06f614ee1f8b35d2aaa3e9c9` | `.github/agents/ux-designer.agent.md` | same |
| `.github/agents/software-architect.agent.md` | `8917ac2af02f56607d0e663bb26f05eebda061051b9457d9c31d09390107b040` | `.github/agents/software-architect.agent.md` | same |
| `.github/agents/engineering-agent.agent.md` | `c342c0b471e340fc37ff64068a5b748de040a4255f311218be6ca4e5891687f7` | `.github/agents/engineering-agent.agent.md` | same |
| `.github/agents/quality-engineer.agent.md` | `0a8fbf10006eed781a354a9a360aa0e9a9e639c85d9ab428353ee7607244e243` | `.github/agents/quality-engineer.agent.md` | same |
| `.github/agents/security-engineer.agent.md` | `706e04df0cdaf0155192a64c8d7a1abb413b57938e7728d3d019fe20b2d3cdf3` | `.github/agents/security-engineer.agent.md` | same |
| `.github/agents/code-reviewer.agent.md` | `c6b2d3388124bb37f13d4b250b1701c5d7a50ce01f38e491691fe1a611d09319` | `.github/agents/code-reviewer.agent.md` | same |
| `LICENSE` | `4c76e9ed175f249521f1c7a2a5ff7f19980a211b7e63b88aeb20474dc4f44455` | `LICENSE-FACTORY.txt` | same |
| `proposals/LICENSE-AWESOME-COPILOT.txt` | `2510b446bc1f0cf9702453075d20cd88631e20e5642658edb7325d9c1eb534f7` | `LICENSE-AWESOME-COPILOT.txt` | same |
| `AGENTS.md` | `da03a2fc326b10a0cd02bc9264a4943c69ea9677f4de65953c6e42c73585be31` | `AGENTS.md` | `2a14c5f7416e28cd9a79c5309088b1cadfcd0d6e66173dd19799f02e3df55fab` |
| `docs/operating-model.md` | `7474d46fcb78abc8cf33a7da96a10db60cce1396a8ad8922bb65dbd9f93d8e49` | `handoff/operating-model.md` | `38fcfe6fedfb8f7132ee8a0d3675e4b45fa1be02e17e1ecb693797b1a68ba5be` |
| `.github/ISSUE_TEMPLATE/foundation-change.yml` | `a4951b69dfc534fb5ef0ede7257384b7b3454b1f99e4be362151f0044bfcfcaf` | `.github/ISSUE_TEMPLATE/product-request.yml` | `4817b4c1d22f85bc6e4764d4736f40b7b78ac951357ac98f93e9d77cfc855835` |
| `.github/PULL_REQUEST_TEMPLATE.md` | `5b0af3861996f553918b734081107ed3fd35617ee3c26db544b49af4cd7d21eb` | `.github/PULL_REQUEST_TEMPLATE.md` | `f9806aae0ddd9669126c1569d707b45222b71c369a6c22657b39333944d28beb` |
| `.github/PULL_REQUEST_TEMPLATE/evidence.md` | `3769f435b680868e19871e877ac6c343f770d2d82087b9faa3baa5fc4f5144b0` | `.github/PULL_REQUEST_TEMPLATE/evidence.md` | `9ae5060c65abe6f4f1a4301bfd7f1c64a9b49930e1211e4abae128f6ec006c0f` |
| `.github/skills/issue-refinement/SKILL.md` | `22c489168071963c410180473e84fe23d72845fc49d954dfcfedbd7eb4b9e77b` | `.github/skills/issue-refinement/SKILL.md` | `d91e9c70e77975e446d6549507c149087b9a70f65a4a06b1ec8ac00f4d6c2f92` |
| `.github/skills/pr-evidence/SKILL.md` | `ea67c2cce219684a1cbbf686355860bbc40371c710b71f9c9078b5f8cf96f612` | `.github/skills/pr-evidence/SKILL.md` | `8f10b88c27df02120f6366add1d0de69bf45814162ac19b6b6b00ddb3767599f` |

`handoff/README.md` is written for Daily Riff and has no single source file.

## Adaptations

| Target | Changes from source |
| --- | --- |
| Seven profiles, two notices | None. Byte-for-byte copies. |
| `AGENTS.md` | Owner is the solo decision maker with manual merge; manual role selection and no delegation; `docs/` publication boundary; independent human review recorded as a gap. Factory scope, both-maintainer and SpeakerOps rules removed. |
| `handoff/operating-model.md` | Named owner; merge publishes Pages; post-deployment acceptance; running-UI inspection; review independence gap. |
| `product-request.yml` | Renamed from the foundation form. Product wording, bug guidance, interface impact and deployed checks. |
| PR template | Owner decision replaces both-maintainer agreement. `Refs` replaces `Closes` so acceptance can precede closure. |
| Evidence template | Adds device, both review types, independent human review and post-deployment acceptance. |
| `issue-refinement` | "Maintainer" replaced by owner; output is proposed text for the owner to record. |
| `pr-evidence` | Both-maintainer step replaced by the owner's decision and post-deployment closure. |

### Profile text that reads differently here

The profiles are unchanged, so these differences remain for owner review:

- "Factory contract", "factory-control concerns" and "maintainer" come from Factory. Here the owner receives these escalations, and Factory governance is unchanged.
- Links to "adoption record" resolve to this file, not Factory's record.
- Factory's adoption record also names `agents/se-responsible-ai-code.agent.md` for UX Designer and `agents/se-technical-writer.agent.md` for Engineering Agent. Neither profile's own provenance section lists them.

## Skills and other resources

| Resource | Decision | Rationale |
| --- | --- | --- |
| `issue-refinement` | Adopt, adapted | Supports intake and the design handoff. Instructions only. |
| `pr-evidence` | Adopt, adapted | Supports revision-specific evidence and the owner's decision. Instructions only. |
| `harness-engineering` | Defer | No recurring agent failure is evidenced in Daily Riff. Revisit when one is. |
| `github-actions-hardening` | Defer | The repository has no workflow files. Revisit before the first one is added. |
| Factory `bug-report.yml` | Defer | The product request form covers bugs. |
| Factory `config.yml` | Do not adopt | It would disable blank issues. |
| Factory `CONTRIBUTING.md`, `docs/governance.md` | Do not adopt | Factory maintainer rules and checks. |

Skills differ from profiles: Copilot may load an adopted skill without being
asked. See [loading behaviour](../handoff/README.md#what-github-loads-and-what-you-supply).

## Tool access review

A `tools` list and `disable-model-invocation: true` are declarations. Neither
shows what the runtime enforces. All access below is **not verified and not
approved for use**. The profiles stay unchanged; the recommendations are
conditions on running them.

| Access | What it allows | Main risk | Recommendation to owner |
| --- | --- | --- | --- |
| Engineering `edit` | Change workspace files | Out-of-scope changes, including agent instructions, profiles or workflows | Approve per run, with an explicit path scope. Review the whole diff, especially `.github/`, `AGENTS.md` and `docs/`. |
| Engineering `execute` | General shell | Writes files without `edit`; may run untrusted code and reach network or environment values | Decide separately from `edit`. Do not run until containment is verified. Fallback: the owner runs commands. |
| Quality `execute` | The same general shell | Not read-only despite lacking `edit` | Do not run until containment is verified. Fallback: the owner runs checks and supplies results. There is no automated test suite here today. |

Observations from the session that prepared this change (the default Copilot
cloud agent, not an adopted profile):

- Its shell fetched public Factory files from `raw.githubusercontent.com`. Shell access in this repository's environment was therefore not confined to local files.
- Its delegation tool listed `product-analyst` as a callable agent although that profile sets `disable-model-invocation: true`. It was not invoked. A listing does not show that a call would succeed, but explicit manual selection should not be assumed to be enforced.

## Prerequisites and blockers

Checked against Factory's
[minimum consumer onboarding requirements](https://github.com/Benevolent-Mischief/factory/blob/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af/docs/runtime-security.md#minimum-consumer-onboarding-requirements).

| Requirement | Status in Daily Riff |
| --- | --- |
| 1. Local authorization and named owner | The original preparation session started from the owner's assignment of #9. The [owner decision](https://github.com/Benevolent-Mischief/daily-riff/issues/9#issuecomment-8208671603) retrospectively records that assignment as authorization for the preparation, and separately authorizes one bounded follow-up on draft PR #10. It does not approve role execution or merge. |
| 2. Pinned source, adaptations, platform support | Source and adaptations recorded. Platform behaviour is from documentation only. |
| 3. Disposable least-privilege workspace; denial canaries | **Not done.** |
| 4. Disable unneeded tools, MCP, delegation, network, auto-approval | **Not verified.** See observations above. Repository settings were not inspected. |
| 5. Plan, allowance, cost approval | **Not recorded** for any role run. The follow-up is limited to existing Microsoft-supplied credits and included organisation compute under the existing $0 stop, with no additional spend; cost verification remains outstanding. |
| 6. Design handoffs and independent reviews | Process documented. **No independent human reviewer**: the owner works solo. `main` is marked protected; its rules were not inspected. |
| 7. Configuration, evidence and residual-risk record | **Outstanding.** |
| 8. Private vulnerability reporting | **No `SECURITY.md`; private reporting not verified.** |

Before merge: the owner needs a new decision covering six more selectable
profiles, including `edit` and `execute`. The
[#8 discovery-only exception](https://github.com/Benevolent-Mischief/daily-riff/pull/8#issuecomment-8208075966)
covers only that PR. The branch picker may already expose profiles from this PR
branch (not verified); do not submit a prompt.

Before any role run: Factory states that ordinary agent execution remains
blocked pending its issue #10. Daily Riff also needs requirements 3 to 8 met and
a decision for that run.

## Comparison and checks

To repeat the source comparison from the repository root:

```sh
B=https://raw.githubusercontent.com/Benevolent-Mischief/factory/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af
for n in product-analyst ux-designer software-architect engineering-agent quality-engineer security-engineer code-reviewer; do
  curl -fsS "$B/.github/agents/$n.agent.md" | cmp - ".github/agents/$n.agent.md" && echo "same $n"
done
curl -fsS "$B/LICENSE" | cmp - LICENSE-FACTORY.txt && echo "same Factory notice"
curl -fsS "$B/proposals/LICENSE-AWESOME-COPILOT.txt" | cmp - LICENSE-AWESOME-COPILOT.txt && echo "same upstream notice"
```

Result during preparation on 2026-12-30: the commands above printed all nine
`same` lines, and both hashes in all 16 inventory rows matched the files.
Limitations: these checks compare content only. They say nothing about
discovery, loading, role quality or runtime enforcement. The GitHub contents API
tool could not read Factory's files, so they were read from the pinned raw URLs.
No role was run and no independent review is recorded.

[Copilot PR review](https://github.com/Benevolent-Mischief/daily-riff/pull/10#pullrequestreview-6554849684)
applies to `577ac31f06a5f7b79cc791fe68cd6902e5e973e4`, not later revisions.
It is not independent human review.

Product Analyst discovery
[passed after #8](https://github.com/Benevolent-Mischief/daily-riff/issues/7#issuecomment-8208128225)
at `1c1731e4f4f485b3168b39e5c88457b5906643cb`. Discovery of all seven is **not
yet run**.

## Review, updates and rollback

The owner reviews the exact diff, hashes, notices, adaptations and blockers,
then decides on a manual merge. No approval is recorded yet.

After merge, open Daily Riff → Agents → Agent: Copilot on `main` without
submitting a prompt. On #9, record the SHA, which of the seven names are
selectable (Product Analyst, UX Designer, Software Architect, Engineering Agent,
Quality Engineer, Security Engineer, Code Reviewer), any missing, and how far the
walkthrough could be followed unaided. Keep #9 open until then. If discovery
fails, record the blocker.

Updates need a separate reviewed PR: pin a full source revision, compare files
and notices, record new hashes and adaptations, and stop on unexplained
differences. Do not fetch mutable upstream content during a run.

Roll back through a reviewed revert of the adoption PR and recheck the picker.
This leaves the Product Analyst from #8 in place. A revert does not stop sessions
already running; stop those separately.
