# daily-riff
A mobile prompt board for spontaneous short videos.

## First product trial

[Issue #1](https://github.com/Benevolent-Mischief/daily-riff/issues/1) tracks the first draw and replay. This branch contains a design proposal only. Open [the static study](design/concept.html) locally in a browser and compare the highlighted “Oops” square with the reveal. See [the architecture decision and phone test plan](design/decision.md).

## Review before implementation

- Product — confirm that short hints keep enough surprise and that replay serves a failed recording.
- UX — check the small-screen layout, highlight, recording margins and accessible alternatives. Review the running interface again before release.
- Architecture — assess the single-tab limit, recovery after interrupted draws and capture feasibility. Record decisions against the PR revision.

The product owner (@anothergeorgecoldham) reviews and decides on merges and releases solo. Product, UX, architecture, engineering, QA and security are review responsibilities one person can cover. Record the decision, revision, tests and gaps in the PR. No second reviewer is required for Daily Riff. Factory repository governance remains separate. No automated agents or Factory profiles installed.

## Delivery target

Keep only public static site files in docs/ on main. The first deployment should contain the capture experiment. Verify a real iPhone clip in Edits before accepting the experience. Subsequent releases should record the Pages deployment revision and verify the published URL. To roll back, revert the release through a reviewed PR and verify the redeployment.
