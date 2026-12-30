# Start here: from issue to acceptance

Owner and coordinator: @anothergeorgecoldham. Read with the
[operating model](operating-model.md) and the
[adoption record](../docs/awesome-copilot-adoption.md).

> **Do not run a role yet.** Profiles being selectable does not authorize a
> session. Clear the
> [open blockers](../docs/awesome-copilot-adoption.md#prerequisites-and-blockers)
> and record a decision for each run first. The walkthrough below is synthetic:
> read it without creating the issue or submitting a prompt.

## What GitHub loads and what you supply

Based on GitHub documentation checked while preparing this guide. It has not
been tested in Daily Riff.

| Resource | Loading |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | Automatic for Copilot cloud agent and Copilot code review. |
| [Skills](../.github/skills/) | Cloud agent and code review may load one when they judge it relevant. Loading is not guaranteed, so name the skill if you need it. |
| [Role profiles](../.github/agents/) | Manual selection is required by policy; runtime enforcement is unverified. The preparation session listed Product Analyst as callable but never invoked it. See the [observation](../docs/awesome-copilot-adoption.md#tool-access-review). |
| [Issue form](../.github/ISSUE_TEMPLATE/product-request.yml) and [PR template](../.github/PULL_REQUEST_TEMPLATE.md) | Offered by GitHub once on `main`. An agent-written PR description may not follow the template. |
| [Evidence template](../.github/PULL_REQUEST_TEMPLATE/evidence.md) | Not automatic. Copy it into a PR comment. |
| This guide, operating model, adoption record, earlier handoff outputs | Not automatic. Link or paste what the role needs. |

`read` and `search` work on repository files. Do not assume a role can fetch an
issue, a diff, a check result or a web page: paste it into the prompt.

To select a role: repository **Agents** tab, check the repository and branch,
pick the role in the agent picker, then write the prompt. Submitting starts a
session, which uses allowance and may open a branch and draft PR.

## Synthetic walkthrough

Example request, **not approved for delivery**: "Let the creator choose larger
text on the reveal screen."

The named human for every handoff is George (@anothergeorgecoldham). He copies
each role's output from the session to the stated place, records a decision and
starts the next step. "Issue" means the synthetic request's issue.

| Step and role | Inputs you supply | Output location | George decides | Stop if | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1. Intake (George) | [Product request form](../.github/ISSUE_TEMPLATE/product-request.yml) | New issue | Whether analysis is authorized | Outcome or authority is unclear | Issue link |
| 2. **Product Analyst** | Issue text, user evidence, constraints | Issue comment | Problem and acceptance criteria | Evidence is missing and would change the design | Session link, accepted comment |
| 3. **UX Designer** (design) | Accepted framing, current screenshots | Issue comment | Flow and accessibility expectations | A mock-up is presented as tested | Session link, decision comment |
| 4. **Software Architect** | Framing, UX flow, [design decision](../design/decision.md) | Issue comment | Approve the design for implementation | Steps 2 to 4 disagree or are unapproved | Approval comment naming all three outputs |
| 5. **Engineering Agent** | Approval comment, scope, exclusions, checks to run | Draft PR | Whether the diff is ready for review | Edit or shell use is not approved for this run, or scope grows | Head SHA, commands and results |
| 6. **Quality Engineer** | Criteria, diff, head SHA, [checks](../docs/checks.html) | PR comment | Which failures and gaps to fix | Required check fails or cannot run | Commands, results, untested cases |
| 7. **Security Engineer** | Diff, head SHA, data handled (here, browser storage) | PR comment, or a private route if sensitive | Fix or escalate risks | Sensitive finding with no private route | Findings and residual risk |
| 8. **Code Reviewer**, new session | Issue text, full diff, head SHA, results from 6 and 7 | PR comment | Disposition of each finding | Diff is missing or does not match the SHA | Review comment with SHA |
| 9. Copilot PR review | PR itself | PR review | Disposition of each comment | Cost is not approved | Review link and SHA |
| 10. **UX Designer** (inspection) | Screenshots or recording of the running UI, approved flow | PR comment | Whether the interface is acceptable | Running UI was not inspected | Device, browser, SHA, observations |
| 11. Merge (George) | [Evidence template](../.github/PULL_REQUEST_TEMPLATE/evidence.md) | PR comment | Merge manually or not | Evidence is stale or a blocker is open | Completed evidence, merged SHA |
| 12. Acceptance (George) | Published Pages site on a real phone | Issue comment | Accept and close, or roll back | Wrong revision deployed or criteria fail | Deployed SHA, device, result |

Any push after a review makes that review stale for the new SHA. Repeat what the
change affects.

### Inspecting the running UI (step 10)

Pages publishes only `main`, so inspect before merge by checking out the PR head
and running `python3 -m http.server --directory docs 8000`, then opening
`http://localhost:8000`. Recording behaviour still needs a real phone, which may
not be possible before deployment; record that gap. The UX Designer profile has
no browser or shell, so it can comment only on what you supply. You inspect the
running UI yourself; its comments on screenshots do not replace that.

### Code Reviewer and Copilot PR review are different

- **Code Reviewer** is this repository's custom profile. You select it in a new agent session, supply the diff and copy its findings to the PR.
- **Copilot PR review** is GitHub's built-in reviewer, requested under the PR's **Reviewers**. You do not select a role profile for it. By default it leaves a comment review, not an approval.

Neither is human approval.

### Closing and rolling back

Use `Refs #N` in pull requests, not `Closes` or `Fixes`, and check the PR's
linked issues before merge. The issue stays open until step 12. To roll back,
revert through a reviewed PR, merge manually, then verify the redeployed site.
