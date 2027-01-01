# daily-riff
A mobile prompt board for spontaneous short videos.

New draws save their ordered board and used tiles for replay. Older histories and
backups without a board snapshot remain usable: replay reconstructs the board
from currently enabled prompts and restores the drawn prompt, so removed or
edited non-winning tiles and their original order may differ.

## First product trial

[Issue #1](https://github.com/Benevolent-Mischief/daily-riff/issues/1) tracks the first draw and replay. This branch contains a design proposal only. Open [the static study](design/concept.html) locally in a browser and compare the highlighted “Oops” square with the reveal. See [the architecture decision and phone test plan](design/decision.md).

## Design decisions for PR #2

| Area | Owner | Reference revision | Decision and status |
| --- | --- | --- | --- |
| Product | @anothergeorgecoldham | d7ab415 | Initial scope accepted. Use short hints and replay a missed recording without spending another draw. Verify surprise and usefulness during acceptance testing. |
| UX | @anothergeorgecoldham | d7ab415 | Direction accepted with requested neon palette and board credit incorporated. Final visual sign-off pending. Check small screens, recording margins, focus and accessible alternatives on the working build. |
| Architecture | @anothergeorgecoldham | d7ab415 | Static site, Pages and single-tab local storage accepted. Target iPhone Safari first, then Android Chrome. Recovery rules below are under review in [ADR 001](design/decision.md). Device capture and Edits import remain unverified. |

These decisions refer to the reviewed design baseline. Record final approval against the updated PR head after review.

The product owner (@anothergeorgecoldham) reviews and decides on merges and releases solo. Product, UX, architecture, engineering, QA and security are review responsibilities one person can cover. Record the decision, revision, tests and gaps in the PR. No second reviewer is required for Daily Riff. Factory repository governance remains separate. Seven manually selected Factory role profiles are in `.github/agents/`; adding them authorizes no agent run. Start with the [owner handoff guide](handoff/README.md).

## Delivery target

Keep only public static site files in docs/ on main. The first deployment should contain the capture experiment. Verify a real iPhone clip in Edits before accepting the experience. Subsequent releases should record the Pages deployment revision and verify the published URL. To roll back, revert the release through a reviewed PR and verify the redeployment.
