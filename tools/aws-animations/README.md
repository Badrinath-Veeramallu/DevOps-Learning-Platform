# AWS Essentials for Docker animations: desktop + phone

Same player, JSON schema and look as the Git, Docker, Linux and CI/CD sets.

| File | What it is |
|---|---|
| `aws-animations.json` | Desktop layout: 7 modules, 45 subtopics, 148 steps (1000x400 stage) |
| `aws-animations.mobile.json` | Phone layout: same steps, captions and terminal lines, 360 x h portrait canvas per subtopic |
| `AwsAnimation.jsx` | Drop-in wrapper, picks desktop/phone by width: `<AwsAnimation id="04.3" />` |
| `StepAnimation.css` | **Use this copy** (same as the Linux / CI-CD sets): original stylesheet + "PHONE HARDENING" block (phone only) |
| `StepAnimation.jsx`, `stepEngine.js` | Unchanged copies of the shared player |
| `preview.html` | Git / Docker / Linux / CI-CD / AWS demo with Auto-width / Phone-frame switch (needs internet for React/Babel) |
| `generators/` | `l1-l7.js` = one file per module, desktop steps AND phone layout (`m:`) side by side; `node build.js` writes both JSON files |
| `tools/` | Layout checks (headless Chromium): `check.py` desktop, `checkm.py` phone, `edges.mjs` / `edgesm.mjs` arrows |

## Subtopic ids
01 AWS Fundamentals (01.1-01.4) · 02 IAM (02.1-02.6) · 03 EC2 (03.1-03.8) · 04 Networking (04.1-04.7)
05 ECR (05.1-05.7) · 06 ECS and Fargate (06.1-06.6) · 07 Monitoring and Production (07.1-07.7)

## Phone rules (same as the Linux and CI/CD sets)
Short single-line pills; no labels on circles; edge labels <= 14 chars and dropped where the gap is small; flows run top-to-bottom;
no shape straddles a zone border or sits on a zone title; arrows never cross other shapes; code lines fit a 320 px screen.

## Checks run on every step (all pass)
Phone at 320, 360, 390, 430, 520, 620 px and desktop at 1100 px: overlaps, shapes outside the stage, clipped text, words broken
mid-word, wrapped pills, edge labels on shapes or zone borders, arrows through shapes or too short to draw, zone titles hit by a
shape, text under 8.4px, wrapped code lines.
