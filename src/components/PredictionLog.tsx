import React from 'react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore } from '../store/useMarketStore';

export const PredictionLog: React.FC = () => {
  const { t, language } = useLangStore();
  const predictions = useMarketStore((s) => s.predictions);

  const formatTime = (timestamp: number): string => {
    return new Date(timestamp * 1000).toLocaleTimeString(
      language === 'id' ? 'id-ID' : 'en-US', 
      { hour: '2-digit', minute: '2-digit' }
    );
  };

  const formatPrice = (price: number): string => {
    return new Intl.NumberFormat(language === 'id' ? 'id-ID' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  };

  const getResultColor = (result?: string): string => {
    switch (result) {
      case 'WIN': return 'text-accent-up';
      case 'LOSS': return 'text-accent-down';
      case 'PENDING': return 'text-text-secondary';
      default: return 'text-text-secondary';
    }
  };

  if (predictions.length === 0) {
    return (
      <div className="panel max-h-64">
        <div className="p-4 border-b border-border">
          <div className="h-6 w-40 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
        </div>
        <div className="flex flex-col items-center justify-center h-32 space-y-2">
          <div className="h-4 w-24 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
          <div className="text-xs text-text-secondary">{t('common.loading')}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="panel max-h-64 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <h3 className="font-semibold">{t('predictions.title')}</h3>
      </div>

      {/* Table */}
      <div className="flex-1 overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-panel border-b border-border">
            <tr className="text-xs text-text-secondary">
              <th className="text-left p-3">{t('predictions.createdAt')}</th>
              <th className="text-left p-3">{t('predictions.symbol')}</th>
              <th className="text-left p-3">{t('predictions.direction')}</th>
              <th className="text-left p-3">{t('predictions.entryPrice')}</th>
              <th className="text-left p-3">{t('predictions.result')}</th>
              <th className="text-left p-3">{t('predictions.pnl')}</th>
            </tr>
          </thead>
          <tbody>
            {predictions.map((prediction) => (
              <tr key={prediction.id} className="border-b border-border/50 hover:bg-border/20">
                <td className="p-3 text-xs text-text-secondary">
                  {formatTime(prediction.createdAt)}
                </td>
                <td className="p-3 font-medium">
                  {prediction.symbol}
                </td>
                <td className={`p-3 font-medium ${
                  prediction.direction === 'BUY' ? 'text-accent-up' :
                  prediction.direction === 'SELL' ? 'text-accent-down' : 'text-text-secondary'
                }`}>
                  {t('signals.' + prediction.direction)}
                </td>
                <td className="p-3">
                  {formatPrice(prediction.entryPrice)}
                </td>
                <td className={`p-3 font-medium ${getResultColor(prediction.result)}`}>
                  {prediction.result ? t('predictions.status.' + prediction.result) : '-'}
                </td>
                <td className={`p-3 font-medium ${
                  (prediction.pnlPercent || 0) > 0 ? 'text-accent-up' :
                  (prediction.pnlPercent || 0) < 0 ? 'text-accent-down' : 'text-text-secondary'
                }`}>
                  {prediction.pnlPercent ? 
                    `${prediction.pnlPercent > 0 ? '+' : ''}${prediction.pnlPercent.toFixed(2)}%` 
                    : '-'
                  }
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};