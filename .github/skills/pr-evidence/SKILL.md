---
name: pr-evidence
description: Record revision-specific pull request checks, reviews, approvals, and outstanding gaps.
---

# Skill: Pull-request evidence

## Purpose

Make review evidence reproducible and explicit about what is and is not known.

## Steps

1. Record the exact commit SHA being reviewed.
2. List each relevant command or check, its actual result, and whether it ran locally or on GitHub.
3. Link review and interface evidence; for user-facing work, verify Product/UX/Architecture handoffs predate implementation and the running interface was inspected before delivery.
4. State known limitations, failures, unavailable checks, missing approvals, and unresolved risks plainly.
5. Request review separate from implementation. Do not describe local tests as CI, checks as approval, AI review as human review, or a proposed change as merged.
6. Leave the merge decision to the owner and the issue open until acceptance on the deployed site is recorded.

## Output

A revision-specific evidence record for the PR. It supports the owner's review but does not grant approval or merge authority.
