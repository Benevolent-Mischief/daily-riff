# Daily Riff operating model

## Human-coordinated handoffs

The owner, @anothergeorgecoldham, is the coordinator and decision owner. Work
moves through GitHub issues and pull requests. Nothing passes work from one role
to the next automatically. Each handoff names the issue or revision, the
requested output, decisions already made, open questions and expected evidence.

## Delivery stages

1. **Intake.** The owner opens a product request. Product Analyst frames the problem, outcome and acceptance criteria.
2. **Design before code.** For user-facing work, Product Analyst, UX Designer and Software Architect outputs are recorded on the issue. The owner approves the design before implementation.
3. **Implementation.** Engineering Agent, or the owner by hand, changes only the authorized scope.
4. **Assurance.** Quality Engineer checks acceptance criteria, Security Engineer assesses risk and Code Reviewer reviews the actual diff.
5. **Interface inspection.** UX inspects the running interface from the pull request revision.
6. **Merge.** The owner records evidence and merges manually. Merging to `main` publishes `docs/` through GitHub Pages.
7. **Acceptance.** The owner checks the deployed site, records the deployed revision and then closes the issue.

## Review independence

Daily Riff requires no second human reviewer. Use a new session for Code
Reviewer, never the implementation session. This separates AI review from
implementation but is not independent human review. The Factory consumer
requirements ask for independent human review, so this remains an open gap
(see the [adoption record](../docs/awesome-copilot-adoption.md)).

## Evidence

Evidence is specific to a revision. Say "not run", "not available", "failed" or
"passed". A local check is not a GitHub result, and a finished session is not an
approval.

## Stop and escalate

Stop when scope or authority is unclear, a decision or required review is
missing, the work needs new spending, services or permissions, a security risk
is unresolved, or an integration cannot be verified.
