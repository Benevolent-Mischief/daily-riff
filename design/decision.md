# The Daily Riff · run 01

Design proposal for #1. Target GitHub Pages from main, under docs. Reference [Factory operating model](https://github.com/Benevolent-Mischief/factory/blob/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af/docs/operating-model.md). The draft follows the four foundation issue fields, adapted for product delivery. No Factory profiles installed.

## ADR 001 · proposed

A static HTML, CSS and JavaScript application needs only a host serving static files over HTTPS. Use relative URLs so a project subdirectory works. No backend or runtime dependencies. First load requires connectivity. Keep a stable origin because moving it or clearing browser data loses access to history. No cross-device guarantee.

Bundle immutable ID, category, hint and text records. Store one versioned localStorage snapshot with ordered draw IDs, cycle start index and pending reveal ID. Validate the schema, membership, cycle uniqueness and pending result on load. Derive eligible IDs by subtracting this cycle's draws. Lock immediately, select one uniform random index, save once before animating and finish on that cell after 1.5 seconds. Reload restores a pending result. Dismissal clears only the pending ID. Exhaustion offers replay or confirmed new cycle. Warn before replacing invalid data. If saving fails, show a session-only warning and keep the current deck in memory.

Use midnight (#0A0A12), violet (#7C3AED), pink (#EC4899) and cyan (#22D3EE). Tilt the cyan selection. Place the supplied Made by Benevolent Mischief badge below the draw action on the board. Hide it for capture and replay to keep clips watermark-free. Pair colour with shape and a spoken result. Use native buttons, Enter/Space, visible focus and a live region. Hold the reveal until dismissal. In capture mode hide controls inside the crop, tap to restore them and support Escape. Replay reconstructs the prior board and lands on the saved ID without sampling again.

## Capture experiment · untested

1. On an iPhone open the test build in portrait Safari. Start screen recording before the first draw. Return to the board, draw once, hold for three seconds and stop. Record speech separately.
2. Trim the start and end, crop to the inner 9:16 frame and import into Edits ahead of the talking clip. Inspect playback for browser bars, notifications, cut-off words and platform overlays.
3. Repeat with replay and verify the same topic and count. Test “Someone who changed my perspective” and “A completely irrational enthusiasm” using fixed test fixtures. Log phone, OS, browser, Edits version, commit, elapsed time and sample location. If this fails, investigate direct export before release.

## Factory evaluation · intake only

The live [readiness record](https://github.com/Benevolent-Mischief/factory/blob/main/docs/factory-v1-readiness.md) and [onboarding guide](https://github.com/Benevolent-Mischief/factory/blob/main/docs/onboarding.md) separate human coordination from consumer agent approval. Closed Factory issues do not grant product permissions.

Product evidence so far covers 25 hints and the matching 13th reveal in the static study. Implementation, CI, product owner review, phone QA and deployment remain untested. Record each handoff with owner, issue or revision, requested output, result, delays, defects caught and interventions. Track measured time and cost only where observable. Compare time to first usable clip with recording unaided.

Factory follow-up candidate only — add a worked consumer intake example covering repository selection, ownership and execution eligibility. Keep that discussion separate from product defects. Revisit after the first PR.
