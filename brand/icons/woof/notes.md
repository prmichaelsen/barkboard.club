# Woof icon — candidate variants

All SVGs: `viewBox="0 0 24 24"`, `fill="currentColor"`, no hardcoded colors.
All tested against the three target sizes (16, 20, 24px) mentally traced from the coordinates.

---

## Variants

| File | Description |
|---|---|
| `01-side-profile.svg` | Right-facing side profile, floppy ear, rectangular snout, open lower jaw |
| `02-front-facing.svg` | Front view, both floppy ears, oval muzzle + lower jaw |
| `03-side-sound.svg` | Side profile (shifted left) + 3-dot sound-burst cluster near snout tip |
| `04-side-perky.svg` | Side profile, pointed upright ear (husky/GSD style) |
| `05-minimal.svg` | Single organic path head+snout, rect lower jaw — no ear, maximum simplicity |

---

## Per-variant notes

**01-side-profile** — The most immediately "dog"-shaped icon. Floppy ear reads universally
as dog (vs cat, which has perky ears). Skull circle + rect snout + rect lower jaw gives
clean bold geometry. At 16px: skull ~9px diameter, snout ~8px wide, ear a 2px nub on the
left — readable. **My pick for the woof button.**

**02-front-facing** — Bold, symmetric, very readable at all sizes because it fills the
viewBox in both dimensions. Both ears + oval head + two stacked ovals for the open mouth.
More "emoji-like" than the profile view — warmer, rounder. Good alternative if the side
profile reads ambiguously on the device's rendering engine. At 16px the ear ellipses are
~3px wide stubs flanking the head.

**03-side-sound** — Same anatomy as 01 but with the three dots to the upper-right of the
snout suggesting the bark is active, not just the mouth shape. The three dot sizes (r=1.4,
1.1, 0.9) give a motion-arc feel. Trade-off: at 16px the dots may render as 1px blobs or
disappear entirely — the icon then degrades to near-01. If you want the "sound" metaphor,
use this; if unsure, use 01.

**04-side-perky** — Structurally identical to 01 except the ear is a triangle pointing
up-left instead of a floppy ellipse. Reads as a more alert, active dog (husky, GSD, corgi)
vs the floppy-eared (lab, spaniel) feel of 01. Either works for bark; pick based on what
breed energy fits the brand.

**05-minimal** — Single organic path for skull+snout, one rect for lower jaw. No ear — the
head silhouette alone plus an open jaw is enough to read "barking dog" at 16px. Lowest
node count, most tolerant of sub-pixel rendering. Best choice if the button is smaller than
16px or rendered in low-DPI contexts. At 16px and above, 01 is more expressive.

---

## My recommendation

**Ship `01-side-profile.svg`.** It's the most recognizable as a dog at button sizes, the
open-mouth geometry is unambiguous at 16px (3px gap = ~2px rendered), and the floppy ear
disambiguates dog-vs-other at a glance. If the bark/sound metaphor wants emphasis, drop in
`03-side-sound` instead — it degrades gracefully to 01's layout if the dots disappear.

---

## Rendering at target sizes

The mouth gap is **3px in 24-unit space**, which scales to:
- 24px: 3px gap — clearly visible
- 20px: 2.5px gap — clearly visible
- 16px: ~2px gap — visible (1 rasterized row minimum)

The ear in 01/03/04 scales to:
- 24px: ~5px protrusion left of skull — distinct lobe
- 16px: ~3px — reads as ear bump, not noise

The 05-minimal lower jaw has a larger 3.5px gap, biased toward 16px legibility.

---

## Wiring note

Whichever variant ships, bark-ux-worker wires it into the woof button. The SVG is
drop-in: `fill="currentColor"` inherits whatever CSS color is applied to the button
(including hover/active state transitions). No further modification needed.
