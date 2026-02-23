'use client';

import Image from "next/image";
import { motion } from "framer-motion";
import { useParams } from "next/navigation";
import { TransitionLink } from "../../../components/PageTransition";

const artworks = {
  "la-fenaison": {
    title: "La Fenaison",
    src: "/image/image-1.jpg",
    description: "",
  },
  "portrait-1": {
    title: "Portrait Study",
    src: "/image/image-2.jpg",
    description: "This portrait study captures Van Gogh's fascination with the human face as a vessel for emotion.",
  },
  "portrait-bas": {
    title: "Seated Portrait",
    src: "/image/img-2.jpg",
    description: "A more intimate, seated portrait that focuses on posture and gesture.",
  },
  "landscape-1": {
    title: "Landscape at Dusk",
    src: "/image/img-5.jpg",
    description: "In this landscape, the horizon dissolves into a dialogue between sky and earth.",
  },
  "tableau-1": {
    title: "Study in Profile",
    src: "/image/img-1.jpg",
    description: "A focused study in profile that explores the sculptural qualities of the head and shoulders.",
  },
  "tableau-2": {
    title: "Small Landscape",
    src: "/image/img-3.jpg",
    description: "A small-scale landscape that condenses Van Gogh's larger concerns into a compact frame.",
  },
} as const;

type ArtworkSlug = keyof typeof artworks;

// ─── Animation variants ──────────────────────────────────────────────────────
const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0 },
};

const fadeLeft = {
  hidden: { opacity: 0, x: -60 },
  visible: { opacity: 1, x: 0 },
};

const scaleIn = {
  hidden: { opacity: 0, scale: 0.92 },
  visible: { opacity: 1, scale: 1 },
};

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.2,
    },
  },
};

export default function ArtworkPage() {
  const params = useParams();
  const slug = params.slug as string;
  const artwork = artworks[slug as ArtworkSlug];

  if (!artwork) {
    return (
      <div className="bg-[#1a1c1e] text-stone-200 min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="mb-4 text-lg">Œuvre non trouvée : {slug}</p>
          <TransitionLink href="/" className="text-[#a07c46] underline">
            Retour à la galerie
          </TransitionLink>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#1a1c1e] text-stone-200 min-h-screen px-8 py-4 md:p-12">
      <div className="max-w-7xl mx-auto">

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <motion.header
          className="flex items-center justify-between mb-12 pl-6"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <h1 className="text-2xl md:text-3xl font-light tracking-wide">
            <span className="text-stone-400">Van Goghs voorbeelden</span>
            <span className="ml-4 italic text-stone-100">Van Gogh&apos;s Models</span>
          </h1>
          <TransitionLink href="/" className="text-[#a07c46] text-sm font-light italic hover:text-[#d4af37] transition-colors">
            Home
          </TransitionLink>
        </motion.header>

        {/* ── Main content ───────────────────────────────────────────────── */}
        <main className="flex flex-col md:flex-row items-start gap-12">

          {/* ── Image with museum frame ──────────────────────────────────── */}
          <motion.div
            className="md:w-1/2"
            variants={scaleIn}
            initial="hidden"
            animate="visible"
            transition={{ duration: 0.88, ease: [0.25, 0.46, 0.45, 0.94] }}
          >
            <div className="museum-frame museum-frame-lg h-[72vh] overflow-hidden">
              <span className="frame-corner top-left" />
              <span className="frame-corner top-right" />
              <span className="frame-corner bottom-left" />
              <span className="frame-corner bottom-right" />
              <Image
                src={artwork.src}
                alt={artwork.title}
                width={800}
                height={600}
                className="w-full h-full object-cover object-top"
                priority
              />
            </div>
          </motion.div>

          {/* ── Text content with staggered animations ───────────────────── */}
          <motion.div
            className="md:w-1/2 flex flex-col gap-6"
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
          >
            {/* Title */}
            <motion.h2
              className="text-4xl md:text-5xl font-light tracking-wider text-stone-100"
              variants={fadeUp}
              transition={{ duration: 0.89, ease: "easeOut" }}
            >
              {artwork.title}
            </motion.h2>

            {/* Decorative divider */}
            <motion.div
              className="w-16 h-[1px] bg-[#a07c46]"
              variants={fadeLeft}
              transition={{ duration: 0.59, ease: "easeOut" }}
            />

            {/* Description */}
            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.88, ease: "easeOut" }}
            >
              {slug === "la-fenaison" ? (
                <p className="text-stone-200 text-lg leading-relaxed font-light tracking-wide">
                  Van Gogh&apos;s Models presents a curated selection of works exemplifying Vincent van Gogh&apos;s
                  evolving style and technique. Through this collection, visitors witness the artist&apos;s restless
                  experimentation with{" "}
                  <span className="text-[#a07c46]">color</span>,{" "}
                  <span className="text-[#a07c46]">texture</span>, and{" "}
                  <span className="text-[#a07c46]">form</span>—an intimate dialogue between painter and subject that
                  continues to resonate in contemporary art discourse.
                </p>
              ) : (
                <p className="text-stone-200 text-lg leading-relaxed font-light tracking-wide">
                  {artwork.description}
                </p>
              )}
            </motion.div>

            {/* Back link */}
            <motion.div
              variants={fadeUp}
              transition={{ duration: 0.65, ease: "easeOut" }}
            >
              <TransitionLink
                href="/"
                className="inline-flex items-center gap-2 text-[#a07c46] text-sm font-light italic hover:text-[#d4af37] transition-colors mt-4"
              >
                ← Return to gallery
              </TransitionLink>
            </motion.div>
          </motion.div>

        </main>
      </div>
    </div>
  );
}
