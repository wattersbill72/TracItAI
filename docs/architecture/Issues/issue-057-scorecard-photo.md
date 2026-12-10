# Issue 057 — Scorecard Photo Extraction

**Phase:** 4 — Course Library
**Labels:** `ai`, `golf`, `feature`
**Depends on:** Issue 056
**Branch:** `feature/issue-057-scorecard-photo`

---

## Objective

Photograph a scorecard; Bedrock Nova Lite (image input) extracts tees, par, yardage, handicap, rating and slope; the user reviews and corrects in the manual-entry grid before saving. Replaces the paid scorecard pull.

## Acceptance Criteria

- [ ] `POST /api/courses/scorecard-scan` (withAuth, rate limited): JPEG/PNG/WebP, max 4 MB; returns draft course JSON; never saves.
- [ ] Prompt returns strict JSON; parsed with Zod; invalid or partial output returns what parsed plus warnings.
- [ ] Manual entry page prefilled from the draft; every field editable; low-confidence cells highlighted.
- [ ] Handles front/back 9 splits and OUT/IN/TOTAL columns (ignored as holes).
- [ ] Image is not stored.
- [ ] Tests for output parsing and validation (no live model call).
