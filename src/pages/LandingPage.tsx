import { MotionConfig } from 'framer-motion';
import { LandingNav } from '../components/landing/LandingNav';
import { Hero } from '../components/landing/Hero';
import { Metrics } from '../components/landing/Metrics';
import { ProblemSolution } from '../components/landing/ProblemSolution';
import { TechSecurity } from '../components/landing/TechSecurity';
import { Affiliate } from '../components/landing/Affiliate';
import { InvestorForm } from '../components/landing/InvestorForm';
import { LandingFooter } from '../components/landing/LandingFooter';
import { useSeo } from '../hooks/useSeo';

/**
 * Landing page awam — `/`.
 *
 * Halaman utama bertaraf VC: Vantablack + metallic gold, glassmorphism,
 * dan animasi scroll Framer Motion. Semua seksyen diasingkan di
 * `src/components/landing/` supaya mudah diuji dan dikembangkan.
 */
export const LandingPage: React.FC = () => {
  useSeo({
    title: 'BlackVant — Signal, Not Noise. The Future of AI Fintech.',
    description:
      'BlackVant is an institutional-grade AI engine for real-time market intelligence, predictive analytics and automated trading. Explore the platform, technology and private round.',
    path: '/',
  });

  return (
    <MotionConfig reducedMotion="user">
      <div id="top" className="min-h-screen overflow-x-clip bg-[#07070A] text-text-primary selection:bg-accent-primary/30 selection:text-white">
        <a
          href="#platform"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-[#07070A] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>

        <LandingNav />

        <main>
          <Hero />
          <Metrics />
          <ProblemSolution />
          <TechSecurity />
          <Affiliate />
          <InvestorForm />
        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
};

export default LandingPage;
