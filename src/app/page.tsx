'use client';

import Image from "next/image";
import { motion } from "framer-motion";
import { useState, useRef, useEffect, useCallback } from "react";
import { TransitionLink } from "../components/PageTransition";

// ─── Timing — mirrors the GSAP reference ─────────────────────────────────────
const SCALE_DUR     = 1.75;   // gsap: duration: 1.75
const STAGGER_EACH  = 0.25;   // gsap: stagger { each: 0.25 }
const HOLD_AFTER_MS = 500;    // gsap: "+=0.5" (pause before FLIP fires)
const FLIP_DUR      = 0.75;   // gsap Flip: duration: 0.75
const FLIP_STAGGER  = 0.1345; // gsap Flip: stagger: 0.1345
const PREVIEW_SIZE  = 240;    // px — uniform square while items are stacked at center

// power4.inOut → cubic-bezier approximation
const POWER4_INOUT: [number, number, number, number] = [0.77, 0, 0.175, 1];

// ─── Artwork data ─────────────────────────────────────────────────────────────
const ARTWORKS = [
  { id: "portrait-1",   href: "/artwork/portrait-1",   src: "/image/image-2.jpg", alt: "Portrait study"   },
  { id: "portrait-bas", href: "/artwork/portrait-bas",  src: "/image/img-2.jpg",   alt: "Seated portrait"  },
  { id: "la-fenaison",  href: "/artwork/la-fenaison",   src: "/image/image-1.jpg", alt: "La Fenaison"      },
  { id: "landscape-1",  href: "/artwork/landscape-1",   src: "/image/img-5.jpg",   alt: "Landscape"        },
  { id: "tableau-1",    href: "/artwork/tableau-1",     src: "/image/img-1.jpg",   alt: "Study in profile" },
  { id: "tableau-2",    href: "/artwork/tableau-2",     src: "/image/img-3.jpg",   alt: "Small landscape"  },
] as const;

// Grid target rects — measured from the grid layout (relative to viewport)
// These will be computed dynamically after mount
interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export default function Home() {
  const [phase, setPhase] = useState<"loading" | "flip" | "grid">("loading");
  const [gridRects, setGridRects] = useState<Rect[]>([]);
  const [viewportCenter, setViewportCenter] = useState<{ x: number; y: number } | null>(null);
  const gridRefs = useRef<(HTMLDivElement | null)[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Measure grid target positions
  const measureGrid = useCallback(() => {
    const rects: Rect[] = [];
    for (let i = 0; i < ARTWORKS.length; i++) {
      const el = gridRefs.current[i];
      if (el) {
        const r = el.getBoundingClientRect();
        rects.push({ x: r.left, y: r.top, width: r.width, height: r.height });
      }
    }
    setGridRects(rects);
  }, []);

  // Measure on mount + capture viewport center
  useEffect(() => {
    // Use requestAnimationFrame to batch with browser paint
    requestAnimationFrame(() => {
      setViewportCenter({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    });
    // Small delay to ensure layout is computed
    const timer = setTimeout(measureGrid, 50);
    return () => clearTimeout(timer);
  }, [measureGrid]);

  // Called when the last item finishes its scale-in
  const onScaleComplete = () => {
    setTimeout(() => {
      measureGrid(); // re-measure just before flip
      setPhase("flip");
    }, HOLD_AFTER_MS);
  };

  // Called when the last FLIP animation completes
  const onFlipComplete = () => {
    setPhase("grid");
  };

  const isLoading = phase === "loading";
  const isFlipping = phase === "flip";
  const isGrid = phase === "grid";

  const centerX = viewportCenter?.x ?? 0;
  const centerY = viewportCenter?.y ?? 0;

  // Whether we're ready to show the intro animation
  const ready = viewportCenter !== null;

  return (
    <>
      {/* ── Overlay background for loading/flip phase ─────────────────────── */}
      {!isGrid && (
        <div className="fixed inset-0 z-50 bg-[#1a1c1e]" />
      )}

      {/* ── Animated artwork elements ───────────────────────────────────────
           During "loading": stacked at center, scale in one by one
           During "flip": animate from center to grid positions
           During "grid": removed from DOM
      ──────────────────────────────────────────────────────────────────────── */}
      {ready && !isGrid && (
        <div className="fixed inset-0 z-[60]" style={{ pointerEvents: "none" }}>
          {ARTWORKS.map((art, i) => {
            const targetRect = gridRects[i];

            // Compute animate target based on phase
            const animateTarget = isFlipping && targetRect
              ? {
                  left: targetRect.x,
                  top: targetRect.y,
                  width: targetRect.width,
                  height: targetRect.height,
                  scale: 1,
                }
              : {
                  left: centerX - PREVIEW_SIZE / 2,
                  top: centerY - PREVIEW_SIZE / 2,
                  width: PREVIEW_SIZE,
                  height: PREVIEW_SIZE,
                  scale: 1,
                };

            return (
              <motion.div
                key={art.id}
                className="absolute overflow-hidden border-[2px] border-[#a07c46]"
                style={{ zIndex: isFlipping ? 10 + i : i }}
                initial={{
                  left: centerX - PREVIEW_SIZE / 2,
                  top: centerY - PREVIEW_SIZE / 2,
                  width: PREVIEW_SIZE,
                  height: PREVIEW_SIZE,
                  scale: 0,
                }}
                animate={animateTarget}
                transition={
                  isFlipping
                    ? {
                        duration: FLIP_DUR,
                        delay: i * FLIP_STAGGER,
                        ease: "easeInOut",
                      }
                    : {
                        duration: SCALE_DUR,
                        delay: i * STAGGER_EACH,
                        ease: POWER4_INOUT,
                      }
                }
                onAnimationComplete={
                  isLoading && i === ARTWORKS.length - 1
                    ? onScaleComplete
                    : isFlipping && i === ARTWORKS.length - 1
                      ? onFlipComplete
                      : undefined
                }
              >
                <Image
                  src={art.src}
                  alt={art.alt}
                  fill
                  className="object-cover"
                  priority={i < 2}
                />
              </motion.div>
            );
          })}
        </div>
      )}

      {/* ── Grid layout (always in DOM for measurement, visible after flip) ── */}
      <main
        ref={containerRef}
        className="flex min-h-screen w-full flex-col items-start p-10 bg-[#1a1c1e] text-stone-200"
        style={{ visibility: isGrid ? "visible" : "hidden" }}
      >
        {/* Header fades in after all FLIP animations complete */}
        <motion.header
          className="w-full flex items-center justify-between mb-12 pl-6"
          initial={{ opacity: 0 }}
          animate={isGrid ? { opacity: 1 } : { opacity: 0 }}
          transition={{
            duration: 0.5,
            delay: 0,
          }}
        >
          <h1 className="text-2xl md:text-3xl font-light tracking-wide">
            <span className="text-stone-400">Van Goghs voorbeelden</span>
            <span className="ml-4 italic text-stone-100">Van Gogh&apos;s Models</span>
          </h1>
          <span className="text-[#a07c46] text-sm font-light italic">
            Select an artwork to view details
          </span>
        </motion.header>

        <section className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 items-start">

            {/* ── Column 1 ────────────────────────────────────────────────── */}
            <div className="flex flex-col gap-10 items-end">

              <div
                ref={(el) => { gridRefs.current[0] = el; }}
                className="museum-frame w-[192px] h-[192px] overflow-hidden"
              >
                <TransitionLink href="/artwork/portrait-1" className="block w-full h-full">
                  <Image
                    src="/image/image-2.jpg"
                    alt="Portrait study"
                    width={192}
                    height={192}
                    className="w-full h-full object-cover object-center"
                  />
                </TransitionLink>
              </div>

              <div
                ref={(el) => { gridRefs.current[1] = el; }}
                className="museum-frame w-[140px] h-[200px] ml-4 overflow-hidden"
              >
                <TransitionLink href="/artwork/portrait-bas" className="block w-full h-full">
                  <Image
                    src="/image/img-2.jpg"
                    alt="Seated portrait"
                    width={140}
                    height={200}
                    className="w-full h-full object-cover"
                  />
                </TransitionLink>
              </div>

            </div>

            {/* ── Column 2-3: featured ─────────────────────────────────────── */}
            <div
              ref={(el) => { gridRefs.current[2] = el; }}
              className="museum-frame museum-frame-lg md:col-span-2 w-[640px] h-[528px] overflow-hidden"
            >
              <span className="frame-corner top-left" />
              <span className="frame-corner top-right" />
              <span className="frame-corner bottom-left" />
              <span className="frame-corner bottom-right" />
              <TransitionLink href="/artwork/la-fenaison" className="block w-full h-full">
                <Image
                  src="/image/image-1.jpg"
                  alt="La Fenaison"
                  width={640}
                  height={508}
                  className="w-full h-full object-cover object-center"
                />
              </TransitionLink>
            </div>

            {/* ── Column 4 ────────────────────────────────────────────────── */}
            <div className="flex flex-col gap-6 items-start">

              <div
                ref={(el) => { gridRefs.current[3] = el; }}
                className="museum-frame w-[80%] h-[214px] overflow-hidden"
              >
                <TransitionLink href="/artwork/landscape-1" className="block w-full h-full">
                  <Image
                    src="/image/img-5.jpg"
                    alt="Landscape"
                    width={400}
                    height={214}
                    className="w-full h-full object-cover"
                  />
                </TransitionLink>
              </div>

              <div className="flex gap-4 w-full">

                <div
                  ref={(el) => { gridRefs.current[4] = el; }}
                  className="museum-frame w-[148px] h-[228px] overflow-hidden"
                >
                  <TransitionLink href="/artwork/tableau-1" className="block w-full h-full">
                    <Image
                      src="/image/img-1.jpg"
                      alt="Study in profile"
                      width={148}
                      height={228}
                      className="w-full h-full object-cover"
                    />
                  </TransitionLink>
                </div>

                <div
                  ref={(el) => { gridRefs.current[5] = el; }}
                  className="museum-frame w-[140px] h-[140px] overflow-hidden"
                >
                  <TransitionLink href="/artwork/tableau-2" className="block w-full h-full">
                    <Image
                      src="/image/img-3.jpg"
                      alt="Small landscape"
                      width={140}
                      height={140}
                      className="w-full h-full object-cover"
                    />
                  </TransitionLink>
                </div>

              </div>
            </div>

          </div>
        </section>
      </main>
    </>
  );
}
