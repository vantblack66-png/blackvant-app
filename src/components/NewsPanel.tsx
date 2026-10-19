import React, { useEffect } from 'react';
import { ExternalLink, Clock, TrendingUp, TrendingDown, Minus, RefreshCw } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useNewsStore } from '../store/useNewsStore';
import { useMarketStore } from '../store/useMarketStore';

export const NewsPanel: React.FC = () => {
  const { t, language } = useLangStore();
  const { newsItems, isLoading, lastUpdated, error, fetchNews } = useNewsStore();
  const activeSymbol = useMarketStore((s) => s.activeSymbol);

  useEffect(() => {
    // Muat berita bila panel dibuka + auto-refresh setiap 5 minit
    fetchNews();
    const interval = setInterval(fetchNews, 300000);
    return () => clearInterval(interval);
  }, [fetchNews]);

  const formatTimeAgo = (timestamp: number): string => {
    const diffInSeconds = Math.floor(Date.now() / 1000) - timestamp;

    if (language === 'id') {
      if (diffInSeconds < 60) return 'Baru saja';
      if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} ${t('news.minutesAgo')}`;
      if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} ${t('news.hoursAgo')}`;
      return `${Math.floor(diffInSeconds / 86400)} ${t('news.daysAgo')}`;
    }
    if (diffInSeconds < 60) return 'Just now';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} ${t('news.minutesAgo')}`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} ${t('news.hoursAgo')}`;
    return `${Math.floor(diffInSeconds / 86400)} ${t('news.daysAgo')}`;
  };

  const getSentimentIcon = (sentiment?: number) => {
    if (sentiment === undefined) return <Minus size={12} className="text-text-secondary" />;
    if (sentiment > 0.1) return <TrendingUp size={12} className="text-accent-up" />;
    if (sentiment < -0.1) return <TrendingDown size={12} className="text-accent-down" />;
    return <Minus size={12} className="text-text-secondary" />;
  };

  const getSentimentLabel = (sentiment?: number): string => {
    if (sentiment === undefined) return t('news.neutral');
    if (sentiment > 0.3) return t('news.positive');
    if (sentiment < -0.3) return t('news.negative');
    return t('news.neutral');
  };

  const getSourceLabel = (source: string): string => {
    const label = t('news.' + source);
    // Kalau key tiada, t() pulangkan key asal — papar nama mentah
    return label.startsWith('news.') ? source : label;
  };

  const filteredNews = newsItems.filter((item) =>
    item.relatedSymbols?.includes(activeSymbol) ||
    item.title.toUpperCase().includes(activeSymbol),
  );
  const displayNews = filteredNews.length > 0 ? filteredNews : newsItems;

  // Keadaan memuat (kali pertama)
  if (isLoading && newsItems.length === 0) {
    return (
      <div className="h-full bg-panel flex flex-col">
        <div className="p-6 border-b border-border flex justify-between items-center">
          <div className="flex items-center gap-2">
            <img
              src="/branding/logo-mark-160.webp"
              alt=""
              aria-hidden="true"
              className="h-5 w-5 rounded-full object-contain ring-1 ring-accent-primary/25"
            />
            <h3 className="font-semibold">{t('news.title')}</h3>
          </div>
          <div className="h-4 w-16 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
        </div>
        <div className="p-4 space-y-3">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-4 border-b border-border/50">
              <div className="h-3 w-20 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none mb-2"></div>
              <div className="h-4 w-full bg-border rounded shimmer animate-shimmer motion-reduce:animate-none mb-1"></div>
              <div className="h-3 w-3/4 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Keadaan ralat (tiada berita sama sekali)
  if (error && newsItems.length === 0) {
    return (
      <div className="h-full bg-panel flex flex-col">
        <div className="p-6 border-b border-border">
          <div className="flex items-center gap-2">
            <img
              src="/branding/logo-mark-160.webp"
              alt=""
              aria-hidden="true"
              className="h-5 w-5 rounded-full object-contain ring-1 ring-accent-primary/25"
            />
            <h3 className="font-semibold">{t('news.title')}</h3>
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 space-y-3">
          <p className="text-sm text-text-secondary">{t('news.error')}</p>
          <button
            onClick={() => void fetchNews()}
            className="flex items-center space-x-2 px-3 py-3 rounded-md bg-accent-ai text-bg-base text-sm hover:opacity-90 transition-opacity"
          >
            <RefreshCw size={14} />
            <span>{t('news.retry')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full bg-panel flex flex-col">
      {/* Header */}
      <div className="p-6 border-b border-border flex justify-between items-center">
        <div className="flex items-center gap-2">
          <img
            src="/branding/logo-mark-160.webp"
            alt=""
            aria-hidden="true"
            className="h-5 w-5 rounded-full object-contain ring-1 ring-accent-primary/25"
          />
          <h3 className="font-semibold">{t('news.title')}</h3>
        </div>
        <div className="text-xs text-text-secondary flex items-center space-x-1">
          <Clock size={12} />
          <span>{lastUpdated ? formatTimeAgo(lastUpdated) : t('common.loading')}</span>
        </div>
      </div>

      {/* Banner ralat (walau ada item lama) */}
      {error && (
        <div className="px-4 py-3 border-b border-border flex items-center justify-between text-xs text-accent-down">
          <span>{t('news.error')}</span>
          <button
            onClick={() => void fetchNews()}
            className="flex items-center space-x-1 px-2 py-1 rounded bg-accent-down/15 hover:bg-accent-down/25 transition-colors"
          >
            <RefreshCw size={12} />
            <span>{t('news.retry')}</span>
          </button>
        </div>
      )}

      {/* News list */}
      <div className="flex-1 overflow-y-auto">
        {displayNews.length === 0 ? (
          <div className="text-text-secondary text-center py-8 text-sm">{t('news.noNews')}</div>
        ) : (
          displayNews.map((news) => (
            <div key={news.id} className="p-6 border-b border-border/50 hover:bg-border/20 transition-colors">
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center space-x-2">
                  {getSentimentIcon(news.sentiment)}
                  <span className="text-xs text-text-secondary">{getSourceLabel(news.source)}</span>
                </div>
                <div className="text-xs text-text-secondary flex items-center space-x-1">
                  <Clock size={10} />
                  <span>{formatTimeAgo(news.publishedAt)}</span>
                </div>
              </div>

              <a
                href={news.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block font-medium text-sm mb-1 hover:text-accent-ai transition-colors line-clamp-2"
              >
                {news.title}
                <ExternalLink size={12} className="inline ml-1 opacity-50" />
              </a>

              {news.summary && (
                <p className="text-xs text-text-secondary mb-2 line-clamp-2">{news.summary}</p>
              )}

              <div className="flex justify-between items-center text-xs">
                {news.relatedSymbols && news.relatedSymbols.length > 0 && (
                  <div className="text-text-secondary">
                    {t('news.relatedTo')}: {news.relatedSymbols.join(', ')}
                  </div>
                )}
                {news.sentiment !== undefined && (
                  <div className={`flex items-center space-x-1 ${
                    news.sentiment > 0.3 ? 'text-accent-up' :
                    news.sentiment < -0.3 ? 'text-accent-down' : 'text-text-secondary'
                  }`}>
                    {getSentimentIcon(news.sentiment)}
                    <span>{getSentimentLabel(news.sentiment)}</span>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
