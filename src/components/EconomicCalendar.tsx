import React from 'react';
import { useLangStore } from '../store/useLangStore';

/**
 * Kalendar Ekonomi — widget rasmi TradingView (percuma, tiada API key).
 * Tema gelap + transparan supaya padan dengan UI Vantablack.
 * Kredit TradingView dikekalkan (termasuk dalam widget & nota di bawah).
 */
const WIDGET_SRC =
  'https://www.tradingview-widget.com/embed-widget/events/?locale=en#%7B%22colorTheme%22%3A%22dark%22%2C%22isTransparent%22%3Atrue%2C%22width%22%3A%22100%25%22%2C%22height%22%3A%22100%25%22%2C%22importanceFilter%22%3A%220%2C1%22%7D';

export const EconomicCalendar: React.FC = () => {
  const { t } = useLangStore();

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
            src={WIDGET_SRC}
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
