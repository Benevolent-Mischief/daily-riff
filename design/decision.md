# The Daily Riff · run 01

Design proposal for #1. Target GitHub Pages from main, under docs. Reference [Factory operating model](https://github.com/Benevolent-Mischief/factory/blob/c52db0b5752af9cafe63b795ec7204497842d43405d4f89f1f5a9fbcc5bbe7af/docs/operating-model.md). The draft follows the four foundation issue fields, adapted for product delivery. No Factory profiles installed.

## ADR 001 · architecture accepted, recovery details under review

A static HTML, CSS and JavaScript application needs only a host serving static files over HTTPS. Use relative URLs so a project subdirectory works. No backend or runtime dependencies. First load requires connectivity. Keep a stable origin because moving it or clearing browser data loses access to history. No cross-device guarantee.

### Draw history and recovery

Keep the 25 prompts and their board positions fixed. Store one versioned, product-specific localStorage snapshot for a single active tab. Start with an empty history, current cycle 0 and no pending reveal.

- Append one immutable record per committed draw with its prompt ID and cycle number. The zero-based history index uniquely identifies the draw. Never truncate or reorder history on reset.
- Store the current cycle number separately. A confirmed reset increments it even when the previous cycle was empty. Eligible prompts exclude only draws in the current cycle.
- Cycle numbers must be non-negative safe integers. At `Number.MAX_SAFE_INTEGER`, reset is refused without changing pending state, history or storage; export remains available. Invalid managed data or legacy migration stays untouched in storage for recovery.
- Store either null or a pending reference containing the history index and mode (draw or replay). The referenced record supplies the original cycle. For entry i, mark only entries before i in that cycle as used. Show 25 minus that number during the highlight, then reveal entry i. The live board after dismissal always reflects the current cycle.

| Event | Persisted outcome |
| --- | --- |
| Draw | Lock input, sample uniformly from eligible prompts and commit the new record and pending draw together before animation. Settle on that prompt after 1.5 seconds or immediately with reduced motion. Block another draw until dismissal. |
| Cancel draw | Before commit, abandon the selection without changing the snapshot. After commit, cancellation is dismissal. Clear pending and keep the consumed draw. Stop stale animation callbacks. |
| Replay | Default to the newest history entry across all cycles, even immediately after reset. Disable when history is empty. An explicit history selection overrides the default. Save that index as pending replay before animating. Never append, resample or alter eligibility. |
| Reload | Restore the exact pending entry and mode directly at the reveal. With no pending entry, open the live board. |
| Dismiss or cancel replay | Clear pending only. Return to the live board. |
| Cancel reset | Preserve the entire snapshot, including any pending reveal. |
| Confirm reset | Stop any animation and atomically clear pending and advance the cycle. Retain history. Reload opens a fresh board. |
| Exhaustion | Disable draw until confirmed reset. Keep replay available. |

Validate version, schema, known prompt IDs, nondecreasing nonnegative integer cycles bounded by the current cycle, and uniqueness within each cycle. Require a valid pending mode and in-range integer index when present. A pending draw must point to the newest record in the current cycle. Warn before replacing invalid data. On storage failure, continue in memory and warn that reload may lose changes.

**Regression scenario for implementation.** Draw A then B in cycle 0. Reset early and draw B again in cycle 1. Replay index 1 and reload. Expect B with A previously used and 24 available before selection. Dismiss and replay index 2. Expect B with 25 originally available. Neither replay changes the live count of 24. Cancel a reset during replay and reload to verify the same entry. Confirm reset and reload to verify no reveal, 25 available and default replay targeting index 2.

### Presentation

Pre-snapshot deck backups remain usable: replay reconstructs tiles from current enabled prompts and the saved winner, with prior same-cycle draws marked used. Original order and removed non-winning tiles cannot be recovered without a snapshot. Starter `remainingBefore` must equal 25 minus preceding same-cycle draws. For edited custom decks, enforce 1–25 and no more than all allocated custom prompt IDs minus preceding same-cycle draws. Current prompt counts and later draws cannot establish an exact historical count: prompts may have been added, disabled or removed. This allocation bound is conservative because IDs are shared across custom decks; stored boards still require exact available counts and consistent used flags.

Use midnight (#0A0A12), violet (#7C3AED), pink (#EC4899) and cyan (#22D3EE). Tilt the cyan selection. Place the supplied Made by Benevolent Mischief badge below the draw action on the board. Hide it for capture and replay to keep clips watermark-free. Pair colour with shape and a spoken result. Use native buttons, Enter/Space, visible focus and a live region. Hold the reveal until dismissal. In capture mode hide controls inside the crop, tap to restore them and support Escape. Replay reconstructs the prior board and lands on the saved ID without sampling again.

## Capture experiment · untested

1. On an iPhone open the test build in portrait Safari. Start screen recording before the first draw. Return to the board, draw once, hold for three seconds and stop. Record speech separately.
2. Trim the start and end, crop to the inner 9:16 frame and import into Edits ahead of the talking clip. Inspect playback for browser bars, notifications, cut-off words and platform overlays.
3. Repeat with replay and verify the same topic and count. Test “Someone who changed my perspective” and “A completely irrational enthusiasm” using fixed test fixtures. Log phone, OS, browser, Edits version, commit, elapsed time and sample location. If this fails, investigate direct export before release.

## Factory evaluation · intake only

The live [readiness record](https://github.com/Benevolent-Mischief/factory/blob/main/docs/factory-v1-readiness.md) and [onboarding guide](https://github.com/Benevolent-Mischief/factory/blob/main/docs/onboarding.md) separate human coordination from consumer agent approval. Closed Factory issues do not grant product permissions.

Product evidence so far covers 25 hints and the matching 13th reveal in the static study. Implementation, CI, final acceptance, phone QA and deployment remain outstanding. Record each handoff with owner, issue or revision, requested output, result, delays, defects caught and interventions. Track measured time and cost only where observable. Compare time to first usable clip with recording unaided.

Factory follow-up candidate only — add a worked consumer intake example covering repository selection, ownership and execution eligibility. Keep that discussion separate from product defects. Revisit after the first PR.
