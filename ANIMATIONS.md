# Animation System — Van Gogh's Models

A living document. Every animation in this project is explained here — what it
looks like, why it works, and how to read the code that drives it.

> **New to frontend animation?** Start with [Core Concepts](#core-concepts)
> before reading any specific section.

---

## Table of Contents

1. [Core Concepts](#core-concepts)
2. [Page Transition](#1-page-transition-pagetransitiontsx) — bars + progress line between pages
3. [Home Page Intro](#2-home-page-intro--stack--fly-to-grid-pagetsx) — artworks stack at center then fly to the grid
4. [Artwork Detail Page](#3-artwork-detail-page-artworkslugpagetsx) — elements fade and slide in on load

---

## Core Concepts

These ideas appear in every animation in the project. Read this once and the
rest will make sense.

---

### What is Framer Motion?

**Framer Motion** is a React library that makes elements move. You tell it
where something starts (`initial`), where it ends up (`animate`), and how long
it takes (`transition`). Framer handles every frame in between.

```tsx
// This div fades in from invisible to visible over 0.5 seconds
<motion.div
  initial={{ opacity: 0 }}   // start invisible
  animate={{ opacity: 1 }}   // end fully visible
  transition={{ duration: 0.5 }}
/>
```

Use `motion.div`, `motion.header`, etc. instead of `div`, `header`. That is
the only change needed to make a regular element animatable.

---

### `scale` — grow and shrink without moving

`scale: 0` shrinks the element to a point. `scale: 1` is normal size.
The element **stays in its layout position** — it visually changes size but
does not push other elements around.

```
scale: 0  →  invisible point (still occupies space)
scale: 1  →  normal size
```

---

### `originY` / `originX` — the anchor point for scale

When an element scales, it needs a fixed anchor. By default it scales from
the center. You can change that:

```
originY: 0  →  top edge     (grows downward from top)
originY: 1  →  bottom edge  (grows upward from bottom)
originX: 0  →  left edge    (grows rightward from left)
originX: 1  →  right edge   (grows leftward from right)
```

This matters for the bars animation: bars grow up from the bottom, then
shrink up toward the top. That requires flipping `originY` from `1` to `0`
mid-animation.

---

### Keyframe arrays — animating through multiple steps

Instead of animating from A to B, you can animate through A → B → C → D:

```typescript
animate={{ scaleY: [0, 1, 1, 0] }}
// step:         A  B  C  D
// means: start flat, grow to full, stay full, shrink to flat
```

Framer spreads these steps evenly unless you provide `times`:

```typescript
transition={{
  duration: 2.3,
  times: [0, 0.35, 0.65, 1],
  //      A    B     C   D  ← each is a fraction of total duration
}}
```

So `times: [0, 0.35]` means step A→B happens during the first 35% of 2.3s.

---

### The normalize function `n()`

The timeline is defined in human-readable seconds, but Framer's `times` array
needs 0–1 fractions. The `n()` helper in `PageTransition.tsx` converts them:

```typescript
const n = (t: number) => t / T_TOTAL;
// n(0.8)  →  0.348  (means "at 34.8% of the animation")
// n(1.5)  →  0.652  (means "at 65.2% of the animation")
```

---

### The dual-element trick — fill then retract

A single element cannot fill left-to-right *and then* retract right-to-left
without a visual glitch, because switching `originX` while animating causes a
jump. The fix: **two nested elements**, each moving in one direction only.

```
┌──────────────────────────────────────────┐  outer  → starts full, shrinks from RIGHT
│  ┌────────────────────────────────────┐  │  inner  → starts empty, fills from LEFT
│  │           colored fill             │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

---

### Animation variants — reusable named states

Instead of writing `initial` and `animate` inline every time, you can define
named states in a `variants` object and reference them by name:

```typescript
const fadeUp = {
  hidden:  { opacity: 0, y: 30 },  // start: invisible, 30px below
  visible: { opacity: 1, y: 0  },  // end:   fully visible, at rest
};

// Then on the element:
<motion.h2 variants={fadeUp} initial="hidden" animate="visible" />
```

A parent with `variants` can also automatically trigger children — see
[staggerContainer](#staggercontainer--coordinating-multiple-elements) below.

---

### `onAnimationComplete` — running code when an animation finishes

You can pass a function that Framer calls when the animation ends:

```typescript
<motion.div
  animate={{ scale: 1 }}
  onAnimationComplete={() => console.log("done!")}
/>
```

The home page uses this to know exactly when the last artwork has finished
scaling in, so it can begin the next phase.

---

## 1. Page Transition (`PageTransition.tsx`)

**File:** [src/components/PageTransition.tsx](src/components/PageTransition.tsx)
**Trigger:** clicking any `<TransitionLink>` element
**Duration:** 2.3 seconds total

### What it looks like

```
 0s ────────────────────────────────────── 2.3s
 │                                          │
 ├── 7 bars slide UP ──┤                    │  bars in:       0 → 0.8s
 │           ├── progress fills ──┤         │  progress in:   0.6 → 1.1s
 │                     ├── retracts ──┤     │  progress out:  1.1 → 1.5s
 │                              ├── bars slide OUT ──┤        bars out:   1.5 → 2.3s
```

The 0.2s overlap between bars-in and progress-start makes the sequence feel
continuous rather than stepped.

### Timing constants

```typescript
// src/components/PageTransition.tsx — lines 9–22

const BAR_IN_DURATION  = 0.8;   // bars take 0.8s to cover the screen
const PROGRESS_IN_DUR  = 0.5;   // progress line takes 0.5s to fill
const PROGRESS_OUT_DUR = 0.4;   // progress line takes 0.4s to retract
const BAR_OUT_DURATION = 0.8;   // bars take 0.8s to leave the screen
const OVERLAP          = 0.2;   // progress starts 0.2s before bars finish

// Absolute timestamps (derived from the above)
const T_BAR_IN_END    = 0.8;    // bars fully in — screen is covered
const T_PROG_IN_START = 0.6;    // progress starts filling
const T_PROG_IN_END   = 1.1;    // progress fully filled ← page navigation fires here
const T_PROG_OUT_END  = 1.5;    // progress fully retracted
const T_BAR_OUT_START = 1.5;    // bars start leaving
const T_TOTAL         = 2.3;    // full animation done, overlay removed
```

### The 7 bars

Seven full-height `div`s sit side by side (flex row). They tile the entire
screen width. They all run the same keyframe animation but each one has a
different `delay` so they wave outward from the center.

**Keyframes — what each bar does:**

```typescript
// src/components/PageTransition.tsx — lines 89–105

animate={{
  scaleY:  [0,              1,              1,                0            ],
  originY: [1,              1,              0,                0            ],
  //        ↑ start flat    ↑ fully in      ↑ flip anchor     ↑ fully out
}}
times: [
  0,
  n(T_BAR_IN_END),      // 0.35 — bars reach full height
  n(T_BAR_OUT_START),   // 0.65 — anchor flips (bar is still full height, no jump)
  1,                    // 1.00 — bars gone
]
```

**Why the `originY` flip?**
- While coming IN, the bar grows from the bottom (`originY: 1`).
- To go OUT from the top, the anchor must switch to `originY: 0`.
- The switch happens at `n(T_BAR_OUT_START)` when `scaleY` is still `1` (full
  height), so there is no visible jump — the bar looks identical before and
  after the switch.

**Stagger — center-outward wave:**

```typescript
// src/components/PageTransition.tsx — lines 27–28

const centerIndex = Math.floor(NUM_BARS / 2); // = 3  (middle bar)
const staggerStep = 0.35 / centerIndex;        // ≈ 0.117s per step

// Result:
// Bar 3 (center):  delay = 0       ← first to animate
// Bar 2 & 4:       delay = 0.117s
// Bar 1 & 5:       delay = 0.233s
// Bar 0 & 6:       delay = 0.350s  ← last (edges)
```

The center bar fires first, then the wave spreads left and right simultaneously.

### The progress bar (dual-element trick in practice)

Two nested elements avoid the `originX` jump problem:

```
outer (.page-transition-progress-outer)
  position: absolute, top: 50%, full-width strip, 1.5px tall
  starts full width (scaleX: 1), then shrinks FROM THE RIGHT (originX: 1)
  animate scaleX: [1,  1,               0             ]
  times:          [0,  n(T_PROG_IN_END), n(T_PROG_OUT_END)]

inner (.page-transition-progress-inner)
  same size as outer, provides the dark color
  starts invisible (scaleX: 0), fills FROM THE LEFT (originX: 0)
  animate scaleX: [0,  0,                1,              1]
  times:          [0,  n(T_PROG_IN_START), n(T_PROG_IN_END), 1]
```

What you see: a line grows from left to right, then immediately retracts from
left to right (the outer shrinks, so the right edge retreats). One seamless
motion with no stutter.

### Navigation timing

```typescript
// src/components/PageTransition.tsx — lines 63–70

// Fire router.push() once the screen is fully hidden.
// T_PROG_IN_END = 1.1s → all bars are in, safe to navigate.
window.setTimeout(() => router.push(href), T_PROG_IN_END * 1000);  // 1100ms

// Remove the overlay after the full animation + a small buffer.
window.setTimeout(() => setIsTransitioning(false), (T_TOTAL + 0.1) * 1000); // 2400ms
```

### The Context + TransitionLink pattern

`PageTransition` wraps the whole app in a React Context that exposes
`startTransition`. Any link in the app can trigger the transition by using
`<TransitionLink>` instead of `<a>`.

```
User clicks <TransitionLink href="/artwork/portrait-1">
  → handleClick calls e.preventDefault()      ← stops browser from navigating
  → calls ctx.startTransition(href)
  → isTransitioning = true → overlay mounts, Framer animations start
  → at 1.1s:  router.push(href) fires         ← Next.js loads the new page
  → at 2.4s:  isTransitioning = false          ← overlay unmounts, new page visible
```

---

## 2. Home Page Intro — Stack & Fly to Grid (`page.tsx`)

**File:** [src/app/page.tsx](src/app/page.tsx)
**Trigger:** page load (runs once per visit)
**Duration:** ~3.0s scale-in + 0.5s hold + ~1.4s fly-to-grid

### The big picture — three phases

The animation runs through three states managed by a React `useState`:

```typescript
// src/app/page.tsx — line 39

const [phase, setPhase] = useState<"loading" | "flip" | "grid">("loading");

// "loading"  → artworks appear at screen center, stacked on top of each other
// "flip"     → artworks fly from center to their real grid positions
// "grid"     → overlay gone, normal page shown, header fades in
```

**Why a fixed overlay?**
The grid layout (`<main>`) is always in the DOM so its positions can be
measured. But it is hidden (`visibility: hidden`) until phase `"grid"`. The
artworks that animate are separate `position: fixed` elements sitting on top.
This avoids any layout shifts during the animation.

### What it looks like

```
Phase 1 – LOADING (artworks stack at center, scale 0 → 1, staggered):

  t = 0.00s  artwork 0 (portrait-1)   scales in  (1.75s each)
  t = 0.25s  artwork 1 (portrait-bas) scales in
  t = 0.50s  artwork 2 (la-fenaison)  scales in
  t = 0.75s  artwork 3 (landscape-1)  scales in
  t = 1.00s  artwork 4 (tableau-1)    scales in
  t = 1.25s  artwork 5 (tableau-2)    scales in  ← onAnimationComplete fires
  t = 3.00s  last artwork fully at scale 1
  t = 3.50s  [500ms hold] → setPhase("flip")

Phase 2 – FLIP (artworks fly from center to their grid positions):

  t = 0ms    artwork 0  flies to column 1 top          (0.75s)
  t = 135ms  artwork 1  flies to column 1 bottom
  t = 269ms  artwork 2  flies to columns 2–3 (featured)
  t = 404ms  artwork 3  flies to column 4 top
  t = 538ms  artwork 4  flies to column 4 bottom-left
  t = 673ms  artwork 5  flies to column 4 bottom-right ← onAnimationComplete fires
  → setPhase("grid")

Phase 3 – GRID (overlay gone, real page appears, header fades in):

  → overlay div and animated items removed from DOM
  → <main> becomes visible (visibility: visible)
  → header fades from opacity 0 → 1 over 0.5s
```

### Timing constants

```typescript
// src/app/page.tsx — lines 9–17

const SCALE_DUR     = 1.75;   // how long each artwork takes to scale in
const STAGGER_EACH  = 0.25;   // delay between each artwork starting its scale-in
const HOLD_AFTER_MS = 500;    // pause (ms) after last scale-in, before flying
const FLIP_DUR      = 0.75;   // how long each artwork takes to fly to its position
const FLIP_STAGGER  = 0.1345; // delay between each artwork starting its fly
const PREVIEW_SIZE  = 240;    // px — all artworks are 240×240 while stacked at center

// power4.inOut — a very sharp ease-in-out curve (almost like a snap)
const POWER4_INOUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
```

### How positions are measured

Before flying, the code needs to know exactly where each grid cell is on
screen. It does this with `getBoundingClientRect()`:

```typescript
// src/app/page.tsx — lines 46–56

// Each grid cell has a ref attached to it
const gridRefs = useRef<(HTMLDivElement | null)[]>([]);

// This function reads the pixel position of every grid cell
const measureGrid = useCallback(() => {
  for (let i = 0; i < ARTWORKS.length; i++) {
    const el = gridRefs.current[i];
    if (el) {
      const r = el.getBoundingClientRect();
      // r.left, r.top, r.width, r.height  ← exact screen coordinates
    }
  }
}, []);
```

`getBoundingClientRect()` returns an element's position and size relative to
the top-left corner of the browser window. This is what lets the animated
overlay items land exactly on top of the grid images.

### Phase 1 — Stack (loading)

Each artwork is a `motion.div` with `position: absolute` inside a
`position: fixed` overlay. They all start at the screen center at size 240×240.

```typescript
// src/app/page.tsx — lines 127–168  (simplified)

<motion.div
  initial={{
    left:   centerX - 120,  // centered horizontally (120 = 240/2)
    top:    centerY - 120,  // centered vertically
    width:  240,
    height: 240,
    scale:  0,              // start invisible
  }}
  animate={{
    left:   centerX - 120,  // same position (doesn't move yet)
    top:    centerY - 120,
    width:  240,
    height: 240,
    scale:  1,              // grows to full size
  }}
  transition={{
    duration: SCALE_DUR,          // 1.75s
    delay:    i * STAGGER_EACH,   // each artwork starts 0.25s later
    ease:     POWER4_INOUT,       // sharp snap curve
  }}
  onAnimationComplete={
    i === ARTWORKS.length - 1     // only the LAST artwork triggers the transition
      ? onScaleComplete
      : undefined
  }
/>
```

`onScaleComplete` waits 500ms then calls `setPhase("flip")`:

```typescript
// src/app/page.tsx — lines 70–75

const onScaleComplete = () => {
  setTimeout(() => {
    measureGrid();         // re-measure positions right before flying
    setPhase("flip");
  }, HOLD_AFTER_MS);       // 500ms pause
};
```

### Phase 2 — Fly (flip)

When `phase` becomes `"flip"`, the animated target for each artwork changes
from the center position to the measured grid position:

```typescript
// src/app/page.tsx — lines 110–124  (simplified)

const animateTarget = isFlipping && targetRect
  ? {
      left:   targetRect.x,       // grid cell's screen X
      top:    targetRect.y,       // grid cell's screen Y
      width:  targetRect.width,   // grid cell's width
      height: targetRect.height,  // grid cell's height
      scale:  1,
    }
  : { /* center position — used during loading */ };
```

Framer Motion smoothly animates the `left`, `top`, `width`, and `height`
properties from their current values to the new ones. The artwork appears to
fly across the screen and resize at the same time.

The last artwork to finish calls `onFlipComplete`, which sets phase to `"grid"`.

### Phase 3 — Grid reveal

```typescript
// src/app/page.tsx — lines 174–196  (simplified)

// The grid is always rendered but hidden until the fly phase ends
<main style={{ visibility: isGrid ? "visible" : "hidden" }}>

  {/* Header fades in once the grid is visible */}
  <motion.header
    initial={{ opacity: 0 }}
    animate={isGrid ? { opacity: 1 } : { opacity: 0 }}
    transition={{ duration: 0.5 }}
  />

</main>
```

When `setPhase("grid")` fires:
1. The overlay background div (`fixed inset-0 z-50`) is removed from the DOM
2. The animated artwork items are removed from the DOM
3. `<main>` goes from `visibility: hidden` to `visibility: visible`
4. The header animates from `opacity: 0` to `opacity: 1` over 0.5s

---

## 3. Artwork Detail Page (`artwork/[slug]/page.tsx`)

**File:** [src/app/artwork/\[slug\]/page.tsx](src/app/artwork/%5Bslug%5D/page.tsx)
**Trigger:** page load (after page transition overlay reveals the page)

### What it looks like

All elements enter at the same time, but at slightly different delays:

```
t = 0.0s   header slides down from above (opacity + y)
t = 0.2s   image scales in (opacity + scale)
t = 0.35s  artwork title fades up (opacity + y)    ← stagger child 1
t = 0.50s  gold divider line slides in from left   ← stagger child 2
t = 0.65s  description text fades up               ← stagger child 3
t = 0.80s  back link fades up                      ← stagger child 4
```

### Animation variants

Rather than writing `initial` and `animate` inline on every element, this page
defines **variants** — reusable named states:

```typescript
// src/app/artwork/[slug]/page.tsx — lines 44–67

// Fades in from below (used for title, description, back link)
const fadeUp = {
  hidden:  { opacity: 0, y: 30 },  // 30px below, invisible
  visible: { opacity: 1, y: 0  },  // at rest, fully visible
};

// Fades in from the left (used for the gold divider line)
const fadeLeft = {
  hidden:  { opacity: 0, x: -60 },  // 60px to the left, invisible
  visible: { opacity: 1, x: 0   },  // at rest, fully visible
};

// Scales up gently (used for the artwork image)
const scaleIn = {
  hidden:  { opacity: 0, scale: 0.92 },  // slightly small, invisible
  visible: { opacity: 1, scale: 1    },  // normal size, fully visible
};

// Coordinates children — makes them stagger instead of all moving at once
const staggerContainer = {
  hidden:  {},
  visible: {
    transition: {
      staggerChildren: 0.15,  // each child starts 0.15s after the previous
      delayChildren:   0.2,   // first child waits 0.2s before starting
    },
  },
};
```

### `staggerContainer` — coordinating multiple elements

`staggerContainer` is applied to a parent `motion.div`. Any `motion.div`
children that also have `variants` will automatically inherit `initial` and
`animate` from the parent, and Framer will delay each child by `staggerChildren`
seconds:

```
parent visible fires
  → child 1 (title)      starts at 0.20s   (delayChildren)
  → child 2 (divider)    starts at 0.35s   (0.20 + 0.15)
  → child 3 (description) starts at 0.50s  (0.35 + 0.15)
  → child 4 (back link)  starts at 0.65s   (0.50 + 0.15)
```

```typescript
// src/app/artwork/[slug]/page.tsx — lines 135–191  (simplified)

// Parent: controls stagger timing for all children
<motion.div variants={staggerContainer} initial="hidden" animate="visible">

  <motion.h2 variants={fadeUp} transition={{ duration: 0.7 }}>
    {artwork.title}
  </motion.h2>

  <motion.div variants={fadeLeft} transition={{ duration: 0.5 }}>
    {/* gold divider line */}
  </motion.div>

  <motion.div variants={fadeUp} transition={{ duration: 0.7 }}>
    {/* description */}
  </motion.div>

  <motion.div variants={fadeUp} transition={{ duration: 0.5 }}>
    ← Return to gallery
  </motion.div>

</motion.div>
```

### Header (independent — not part of the stagger)

The header slides down from slightly above while fading in. It uses `initial`
and `animate` inline (not variants) because it is independent from the text
content stagger:

```typescript
// src/app/artwork/[slug]/page.tsx — lines 92–105

<motion.header
  initial={{ opacity: 0, y: -20 }}  // 20px above final position
  animate={{ opacity: 1, y: 0   }}  // slides down to rest
  transition={{ duration: 0.6, ease: "easeOut" }}
/>
```

### Image (independent — not part of the stagger)

The artwork image scales in with a custom ease curve:

```typescript
// src/app/artwork/[slug]/page.tsx — lines 111–132

<motion.div
  variants={scaleIn}   // hidden: scale 0.92  →  visible: scale 1
  initial="hidden"
  animate="visible"
  transition={{ duration: 0.8, ease: [0.25, 0.46, 0.45, 0.94] }}
/>
```

The ease `[0.25, 0.46, 0.45, 0.94]` is a cubic-bezier curve — a gentle
ease-out that starts at medium speed and slows to a stop.

---

*(Add the next animation below, following the same structure)*
