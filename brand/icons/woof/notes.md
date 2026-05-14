# Woof Button Icon — Variants

Five candidates for the "woof" like-button icon. All: `viewBox="0 0 24 24"`,
`fill="currentColor"`, original work, no third-party licenses.

---

## Variants

### 01-side-profile.svg
Right-facing side profile. Geometric construction: circle head + rotated ellipse
ear + two rects (upper/lower jaw). 3px open-mouth gap (y=15→y=18). The circle
head is bold — reads at all sizes without ambiguity.

**At 16×16**: clearest of the five. Large forms dominate; gap is ~2px.
**At 20×20**: excellent — snout extension and jaw gap both legible.
**At 24×24**: ideal — ear rotation and snout proportions look natural.

### 02-front-facing.svg
Front-facing dog head. Both floppy ears visible as side ellipses. Round head +
oval muzzle + small lower jaw below. 2px mouth gap may disappear at 16px, but
the front-facing silhouette (two ears flanking a round head) is the most
universally recognizable dog pattern. Distinctive from all side-profile variants.

**At 16×16**: ear+head blob reads as "dog face" even if gap is lost.
**At 20×20**: mouth gap appears; lower jaw legible.
**At 24×24**: cleanest render of this variant.

### 03-side-sound.svg ← recommended
Side profile (same construction as 01) shifted left to make room for 3 scattered
sound dots to the right of the snout. Dots at decreasing sizes: r=1.4, r=1.1,
r=0.9 in a diagonal cluster. This is the only variant that shows *active*
barking — the "woof" button is about sending a bark, not just being a dog.

**At 16×16**: dots may blur into a smudge; fall back to 01 if so.
**At 20×20**: dots are legible as distinct marks.
**At 24×24**: dots read clearly as sound; full intent communicates.

### 04-side-perky.svg
Side profile with a pointed upright ear (triangle path). Husky/GSD energy —
reads as alert/energetic rather than friendly-lug. The sharp triangle ear is
the most distinctive silhouette at very small sizes. Different breed character
than barkboard's floppy-ear vibe.

**At 16×16**: ear triangle is the crispest feature of any variant at this size.
**At 20×20**: triangle and open jaw both clear.
**At 24×24**: the perky ear may feel tonally off for a friendly social app.

### 05-minimal.svg
Most stripped-down: one organic bezier path for the combined head+snout, one
rect for the lower jaw. No separate ear path. 3.5px mouth gap. Lower jaw sits
at y=21–24, very close to the viewBox edge — may clip or feel bottom-heavy
in some rendering contexts.

**At 16×16**: single-form head is unambiguous; gap may be 1–2px.
**At 20×20**: gap visible; lower jaw has room.
**At 24×24**: clean geometry but lower jaw near edge feels slightly cramped.

---

## Pick

**03-side-sound.svg** — the sound dots make it read as an active bark, which
matches the button's function ("woof" = send a bark = react). A "like button"
icon lands better when it shows action, not just a dog head. The dot cluster
also fills the right side of the icon naturally, keeping the composition balanced.

**Fallback: 01-side-profile.svg** — if the sound dots feel noisy at the sizes
the button actually uses in production, this is the clean backup. Same
geometric construction, no dots.

---

## Next step

bark-ux-worker wires the chosen icon into the woof button. Swap in the element
tree from the selected file; the icon inherits button text color via
`fill="currentColor"` with no further CSS needed.
