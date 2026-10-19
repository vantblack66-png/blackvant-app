import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { fadeUp, staggerContainer, VIEWPORT } from './motion';

interface SectionHeadingProps {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  align?: 'left' | 'center';
  className?: string;
}

/**
 * Tajuk seksyen yang konsisten — eyebrow gold, headline putih,
 * dan penerangan kelabu. Animasi masuk bila diskrol.
 */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  className = '',
}: SectionHeadingProps) {
  const centered = align === 'center';

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      whileInView="visible"
      viewport={VIEWPORT}
      className={`${centered ? 'mx-auto max-w-3xl text-center' : 'max-w-2xl'} ${className}`}
    >
      <motion.p
        variants={fadeUp}
        className={`flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.24em] text-accent-primary ${
          centered ? 'justify-center' : ''
        }`}
      >
        <span className="h-px w-6 bg-accent-primary/60" aria-hidden="true" />
        {eyebrow}
        <span className="h-px w-6 bg-accent-primary/60" aria-hidden="true" />
      </motion.p>

      <motion.h2
        variants={fadeUp}
        className="mt-5 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-text-primary sm:text-4xl lg:text-[2.9rem]"
      >
        {title}
      </motion.h2>

      {description && (
        <motion.p
          variants={fadeUp}
          className={`mt-5 text-pretty text-sm leading-relaxed text-white/55 sm:text-[15px] ${
            centered ? 'mx-auto max-w-2xl' : 'max-w-xl'
          }`}
        >
          {description}
        </motion.p>
      )}
    </motion.div>
  );
}
