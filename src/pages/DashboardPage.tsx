import { useEffect, useRef, useState } from 'react';
import { Header } from '../components/Header';
import { Sidebar } from '../components/Sidebar';
import ChartPanel from '../components/ChartPanel';
import { MetricsTable } from '../components/MetricsTable';
import { AIPanel } from '../components/AIPanel';
import { RadarPanel } from '../components/RadarPanel';
import { ChatPanel } from '../components/ChatPanel';
import { NewsPanel } from '../components/NewsPanel';
import { EconomicCalendar } from '../components/EconomicCalendar';
import { ToastContainer } from '../components/ToastContainer';
import { PredictionLog } from '../components/PredictionLog';
import { TickerTape } from '../components/TickerTape';
import { MobileMarketBar } from '../components/MobileMarketBar';
import { BottomNav } from '../components/BottomNav';
import type { NavSection } from '../components/BottomNav';
import LoadingScreen from '../components/LoadingScreen';
import { useMarketStore } from '../store/useMarketStore';
import { useRadarStore } from '../store/useRadarStore';
import { useLangStore } from '../store/useLangStore';
import { useBinanceData } from '../hooks/useBinanceData';
import { useMetalData } from '../hooks/useMetalData';
import { useForexData } from '../hooks/useForexData';
import { useRadar } from '../hooks/useRadar';
import { useMediaQuery } from '../hooks/useMediaQuery';

type RightTab = 'ai' | 'radar' | 'chat' | 'news' | 'calendar';

/**
 * Dashboard utama (protected route /app).
 * Semua sambungan data langsung hanya bermula apabila halaman ini dipasang.
 */
export function DashboardPage() {
  const { t } = useLangStore();
  const [tab, setTab] = useState<RightTab>('ai');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [chatExpanded, setChatExpanded] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('chart');

  // Splash screen semasa boot: tunggu candle wujud + paparan minimum 600ms
  const [booting, setBooting] = useState(true);
  const hasCandles = useMarketStore((s) => (s.candles[s.activeSymbol]?.length ?? 0) > 0);

  useEffect(() => {
    if (!booting || !hasCandles) return;
    const timer = setTimeout(() => setBooting(false), 600);
    return () => clearTimeout(timer);
  }, [booting, hasCandles]);

  // Data real-time: Binance (crypto + emas PAXG), logam (perak), Forex, Radar AI
  useBinanceData();
  useMetalData();
  useForexData();
  useRadar();

  const alerts = useRadarStore((s) => s.alerts);
  const unacknowledged = alerts.filter((a) => !a.acknowledged).length;

  // Rujukan seksyen untuk scroll (mobile)
  const scrollRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<HTMLDivElement>(null);
  const metricsRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // Tutup drawer bila masuk saiz tablet/desktop
  const isTabletUp = useMediaQuery('(min-width: 768px)');
  useEffect(() => {
    if (isTabletUp) {
      setSidebarOpen(false);
      setChatExpanded(false);
    }
  }, [isTabletUp]);

  /** Tukar tab panel kanan; chat auto skrin penuh pada mobile. */
  const selectTab = (next: RightTab) => {
    setTab(next);
    if (next === 'chat' && !isTabletUp) setChatExpanded(true);
    else if (next !== 'chat') setChatExpanded(false);
  };

  // Sorot item nav bawah ikut posisi scroll
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const onScroll = () => {
      const containerTop = el.getBoundingClientRect().top;
      const rel = (node: HTMLElement | null) =>
        node ? node.getBoundingClientRect().top - containerTop : Number.POSITIVE_INFINITY;

      let current: NavSection = 'chart';
      if (rel(chartRef.current) <= 120) current = 'chart';
      if (rel(metricsRef.current) <= 120) current = 'metrics';
      if (rel(panelRef.current) <= 120) current = 'alerts';
      setActiveSection(current);
    };

    el.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (node: HTMLElement | null) => {
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Splash screen semasa boot
  if (booting) {
    return <LoadingScreen />;
  }

  const tabClass = (active: boolean) =>
    `shrink-0 px-3 py-3 text-[11px] font-medium whitespace-nowrap transition-colors border-b-2 ${
      active
        ? 'text-white border-accent-ai'
        : 'text-text-secondary border-transparent hover:text-text-primary'
    }`;

  return (
    <div className="h-screen flex flex-col bg-bg-base pb-24 md:pb-0 overflow-x-hidden">
      {/* Header */}
      <Header onMenuClick={() => setSidebarOpen(true)} />

      {/* Ticker tape — desktop */}
      <div className="hidden md:block">
        <TickerTape />
      </div>

      {/* Market strip — mobile (Bloomberg-style) */}
      <MobileMarketBar />

      {/* Kandungan utama — scroll pada mobile, kolum pada md+ */}
      <div
        ref={scrollRef}
        className="flex-1 flex flex-col md:flex-row min-h-0 overflow-y-auto md:overflow-hidden"
      >
        {/* Sidebar / drawer */}
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        {/* Kawasan chart + metrik */}
        <div className="flex flex-col min-w-0 md:flex-1">
          {/* Chart */}
          <div ref={chartRef} className="h-[55vh] md:h-auto md:flex-1 min-h-0 pt-2 md:pt-0">
            <ChartPanel />
          </div>

          {/* Metrik teknikal */}
          <div ref={metricsRef} className="border-t border-border">
            <MetricsTable />
          </div>
        </div>

        {/* Panel kanan (desktop) / bawah (mobile) */}
        <div
          ref={panelRef}
          className="w-full md:w-72 lg:w-80 border-t md:border-t-0 md:border-l border-border flex flex-col"
        >
          {/* Tab header — boleh skrol di mobile */}
          <div className="no-scrollbar flex overflow-x-auto border-b border-border">
            <button onClick={() => selectTab('ai')} className={tabClass(tab === 'ai')}>
              {t('tabs.ai')}
            </button>
            <button onClick={() => selectTab('radar')} className={tabClass(tab === 'radar')}>
              <span className="inline-flex items-center justify-center space-x-1">
                <span>{t('tabs.radar')}</span>
                {unacknowledged > 0 && (
                  <span className="px-1.5 rounded-full bg-accent-ai text-ink text-[10px] font-semibold">
                    {unacknowledged}
                  </span>
                )}
              </span>
            </button>
            <button onClick={() => selectTab('chat')} className={tabClass(tab === 'chat')}>
              {t('tabs.chat')}
            </button>
            <button onClick={() => selectTab('news')} className={tabClass(tab === 'news')}>
              {t('tabs.news')}
            </button>
            <button onClick={() => selectTab('calendar')} className={tabClass(tab === 'calendar')}>
              {t('tabs.calendar')}
            </button>
          </div>

          {/* Tab content — scroll pada mobile (~50vh) */}
          <div className="min-h-0 max-h-[50vh] md:max-h-none md:flex-1">
            {tab === 'ai' && <AIPanel />}
            {tab === 'radar' && <RadarPanel />}
            {tab === 'chat' && (
              <ChatPanel expanded={chatExpanded} onExpandedChange={setChatExpanded} />
            )}
            {tab === 'news' && <NewsPanel />}
            {tab === 'calendar' && <EconomicCalendar />}
          </div>

          {/* Prediction log */}
          <div className="border-t border-border">
            <PredictionLog />
          </div>
        </div>
      </div>

      {/* Toast notifikasi alert */}
      <ToastContainer
        onOpenRadar={() => {
          selectTab('radar');
          scrollToSection(panelRef.current);
        }}
      />

      {/* Navigasi bawah — mobile sahaja */}
      <BottomNav
        active={activeSection}
        alertCount={unacknowledged}
        onMenu={() => setSidebarOpen(true)}
        onChart={() => scrollToSection(chartRef.current)}
        onMetrics={() => scrollToSection(metricsRef.current)}
        onChat={() => {
          selectTab('chat');
          scrollToSection(panelRef.current);
        }}
        onAlerts={() => {
          setTab('radar');
          scrollToSection(panelRef.current);
        }}
      />
    </div>
  );
}

export default DashboardPage;
