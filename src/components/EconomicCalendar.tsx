import React from 'react';
import { useLangStore } from '../store/useLangStore';

/**
 * Kalendar Ekonomi — widget rasmi TradingView (percuma, tiada API key).
 * Tema gelap + transparan supaya padan dengan UI Vantablack.
 */
const WIDGET_SRC =
  'https://www.tradingview-widget.com/embed-widget/events/?locale=en#%7B%22colorTheme%22%3A%22dark%22%2C%22isTransparent%22%3Atrue%2C%22width%22%3A%22100%25%22%2C%22height%22%3A%22100%25%22%2C%22importanceFilter%22%3A%220%2C1%22%7D';

export const EconomicCalendar: React.FC = () => {
  const { t } = useLangStore();

  return (
    <div className="flex h-full min-h-[320px] flex-col">
      <iframe
        title={t('tabs.calendar')}
        src={WIDGET_SRC}
        className="w-full flex-1 border-0"
        loading="lazy"
      />
      <p className="border-t border-white/5 px-3 py-1.5 text-[10px] text-text-tertiary">
        {t('calendar.note')}
      </p>
    </div>
  );
};

export default EconomicCalendar;
