// components/PageTransition.tsx
'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import { motion } from 'framer-motion';
import { useRouter } from 'next/navigation';

// ─── Timing (seconds) ────────────────────────────────────────────────────────
const NUM_BARS           = 7;
const BAR_IN_DURATION    = 0.8;
const PROGRESS_IN_DUR    = 0.5;
const PROGRESS_OUT_DUR   = 0.4;
const BAR_OUT_DURATION   = 0.8;
const OVERLAP            = 0.2; // progress starts before bars finish

// Absolute timestamps
const T_BAR_IN_END       = BAR_IN_DURATION;                          // 0.8
const T_PROG_IN_START    = BAR_IN_DURATION - OVERLAP;                // 0.6
const T_PROG_IN_END      = T_PROG_IN_START + PROGRESS_IN_DUR;        // 1.1
const T_PROG_OUT_END     = T_PROG_IN_END + PROGRESS_OUT_DUR;         // 1.5
const T_BAR_OUT_START    = T_PROG_OUT_END;                           // 1.5 — bars wait for progress
const T_TOTAL            = T_BAR_OUT_START + BAR_OUT_DURATION;       // 2.3

const n = (t: number) => t / T_TOTAL; // normalize to 0–1

// ─── Stagger ─────────────────────────────────────────────────────────────────
const centerIndex  = Math.floor(NUM_BARS / 2);
const staggerStep  = 0.35 / centerIndex;

// ─── Context ─────────────────────────────────────────────────────────────────
const TransitionContext = createContext<{
  startTransition: (href: string) => void;
} | null>(null);

// ─── TransitionLink ───────────────────────────────────────────────────────────
export function TransitionLink(
  props: React.ComponentProps<'a'> & { href: string }
) {
  const ctx = useContext(TransitionContext);

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (props.onClick) props.onClick(e);
    if (e.defaultPrevented) return;
    e.preventDefault();
    ctx?.startTransition(props.href);
  };

  const { href, ...rest } = props;
  return <a href={href} {...rest} onClick={handleClick} />;
}

// ─── PageTransition ───────────────────────────────────────────────────────────
export default function PageTransition({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [isTransitioning, setIsTransitioning] = useState(false);

  const startTransition = useCallback(
    (href: string) => {
      if (isTransitioning) return;
      setIsTransitioning(true);

      // Navigate once overlay fully covers the screen (after progress fills)
      window.setTimeout(() => {
        router.push(href);
      }, T_PROG_IN_END * 1000);

      // Remove overlay after full animation + small buffer
      window.setTimeout(() => {
        setIsTransitioning(false);
      }, (T_TOTAL + 0.1) * 1000);
    },
    [isTransitioning, router]
  );

  return (
    <TransitionContext.Provider value={{ startTransition }}>
      {isTransitioning && (
        <div className="page-transition">

          {/* ── Bars ─────────────────────────────────────────────────────── */}
          {Array.from({ length: NUM_BARS }).map((_, i) => {
            const dist     = Math.abs(i - centerIndex);
            const barDelay = dist * staggerStep;

            return (
              <motion.div
                key={i}
                className="page-transition-bar"
                initial={{ scaleY: 0, originY: 1 }}
                animate={{
                  scaleY:  [0,   1,             1,              0            ],
                  originY: [1,   1,             0,              0            ],
                  //        ↑in  ↑fully in      ↑switch origin  ↑fully out
                }}
                transition={{
                  duration: T_TOTAL,
                  delay: barDelay,
                  times: [
                    0,
                    n(T_BAR_IN_END),      // bars fully in
                    n(T_BAR_OUT_START),   // origin switches (scaleY=1, no jump)
                    1,                    // bars fully out
                  ],
                  ease: 'easeInOut',
                }}
              />
            );
          })}

          {/* ── Progress bar: wrapper shrinks from right, inner fills from left ── */}
          {/*    This avoids a transformOrigin jump on a single element             */}
          <motion.div
            className="page-transition-progress-outer"
            initial={{ scaleX: 1 }}
            animate={{ scaleX: [1,              1,                0             ] }}
            transition={{
              duration: T_TOTAL,
              times:    [0, n(T_PROG_IN_END),  n(T_PROG_OUT_END)               ],
              ease: 'easeInOut',
            }}
            style={{ originX: 1 }} // shrinks from right
          >
            <motion.div
              className="page-transition-progress-inner"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: [0,              0,                 1,            1 ] }}
              transition={{
                duration: T_TOTAL,
                times:    [0, n(T_PROG_IN_START), n(T_PROG_IN_END), 1             ],
                ease: 'easeInOut',
              }}
              style={{ originX: 0 }} // fills from left
            />
          </motion.div>

        </div>
      )}

      {children}
    </TransitionContext.Provider>
  );
}