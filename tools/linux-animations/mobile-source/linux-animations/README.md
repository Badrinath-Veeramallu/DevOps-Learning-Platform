# Linux Essentials animations — desktop + phone

Same player, JSON schema and look as the Git & GitHub and Docker sets.

| File | What it is |
|---|---|
| `linux-animations.json` | Desktop layout: 6 lessons, 40 subtopics, 143 steps (1000x400 stage) |
| `linux-animations.mobile.json` | Phone layout: same steps, captions and terminal lines, 360 x h portrait canvas per subtopic |
| `LinuxAnimation.jsx` | Drop-in wrapper, picks desktop/phone by width: `<LinuxAnimation id="02.4" />` |
| `StepAnimation.css` | **Use this copy.** Original stylesheet + a "PHONE HARDENING" block at the end (phone only) |
| `StepAnimation.jsx`, `stepEngine.js` | Unchanged copies of the shared player |
| `preview.html` | Git / Docker / Linux demo with Auto-width / Phone-frame switch (needs internet for React/Babel) |
| `generators/` | `m1-m6.js` = desktop content, `mobile/m1-m6.js` = phone layouts. `node build-linux.js` then `node build-mobile.js` |
| `tools/` | Layout checks (headless Chromium): `check.py` (desktop), `checkm.py` (phone), `edges.mjs`/`edgesm.mjs` (arrows) |

## Phone rules these layouts follow (learned from the Git/Docker screenshots)
- Pills are short, single line. Long text lives in the caption, not in a shape.
- No labels under/next to commit circles; permission bits and PIDs use small tiles/boxes with the label inside.
- Edge labels are short (<= 14 chars), and are dropped wherever the gap between shapes is too small.
- Trees and flows run top-to-bottom; shapes never straddle a zone border; nothing sits on a zone's title.
- Code lines are kept short enough to fit a 320 px screen.

## The CSS block (why it matters)
In the original stylesheet a phone pill may wrap (`white-space: normal`) but keeps `border-radius: 999px`, so any
long pill turns into a tall oval. Pills also have no width, so a pill anchored at x=50% can only grow into the right-hand
half of the stage and one anchored further right wraps even earlier. The block gives phone pills `width: max-content`
and a normal rounded corner, and lifts the tiny sub-labels in tiles/boxes from ~7.8px to >= 9px. It does not touch desktop.
Your Git and Docker phone views benefit from the same block.

## Checks run on every step (all pass)
Widths 320, 360, 390, 430, 520, 620 px (phone) and 1100 px (desktop): shapes overlapping, anything outside the stage,
clipped text, words broken mid-word, wrapped pills, edge labels on a shape or on a zone border, arrows through other shapes
or too short to draw, zone titles hit by a shape, text under 8.4px, wrapped code lines.
