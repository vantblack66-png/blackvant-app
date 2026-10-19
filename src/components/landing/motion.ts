import { cubicBezier } from 'framer-motion';
import type { Variants } from 'framer-motion';

/** Curve lembut gaya editorial — laju masuk, berhenti perlahan. */
export const EASE = cubicBezier(0.16, 1, 0.3, 1);

/** Pandangan standard untuk animasi scroll. */
export const VIEWPORT = { once: true, margin: '0px 0px -80px 0px' } as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 26 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, ease: EASE },
  },
};

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.9, ease: EASE } },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.96 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: { duration: 0.8, ease: EASE },
  },
};

export const staggerContainer: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.09, delayChildren: 0.05 },
  },
};
