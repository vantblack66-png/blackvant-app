import React, { useMemo } from 'react';
import { useLangStore } from '../store/useLangStore';
import { useThemeStore } from '../store/useThemeStore';

/**
 * Kalendar Ekonomi — widget rasmi TradingView (percuma, tiada API key).
 * Tema widget mengikut Dark/Light mode aplikasi.
 * Kredit TradingView dikekalkan (termasuk dalam widget & nota di bawah).
 */
function buildWidgetSrc(theme: 'dark' | 'light'): string {
  const config = {
    colorTheme: theme === 'light' ? 'light' : 'dark',
    isTransparent: true,
    width: '100%',
    height: '100%',
    importanceFilter: '0,1',
  };
  return `https://www.tradingview-widget.com/embed-widget/events/?locale=en#${encodeURIComponent(JSON.stringify(config))}`;
}

export const EconomicCalendar: React.FC = () => {
  const { t } = useLangStore();
  const theme = useThemeStore((s) => s.theme);
  const widgetSrc = useMemo(() => buildWidgetSrc(theme), [theme]);

  return (
    <div className="flex h-full min-h-[340px] flex-col bg-panel">
      {/* Header berjenama */}
      <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h3 className="font-display text-[13px] leading-tight tracking-wide text-accent-primary">
            BlackVant Economic Calendar
          </h3>
          <p className="mt-1 text-[10px] text-text-secondary">
            Global Macro Events &amp; News
          </p>
        </div>
        <img
          src="/branding/logo-mark-160.webp"
          alt=""
          aria-hidden="true"
          className="h-7 w-7 shrink-0 rounded-full object-contain ring-1 ring-accent-primary/20"
        />
      </div>

      {/* Bingkai iframe */}
      <div className="min-h-0 flex-1 p-2">
        <div className="h-full w-full overflow-hidden rounded-lg border border-border bg-bg-base">
          <iframe
            title={t('tabs.calendar')}
            src={widgetSrc}
            className="h-full w-full border-0"
            loading="lazy"
          />
        </div>
      </div>

      <p className="border-t border-border px-3 py-1.5 text-[10px] text-text-tertiary">
        {t('calendar.note')}
      </p>
    </div>
  );
};

export default EconomicCalendar;
