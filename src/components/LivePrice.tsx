import React, { useState, useEffect } from 'react';
import type { AssetSymbol, Candle } from '../types/market';
import { useMarketStore } from '../store/useMarketStore';
import { priceFractionDigits } from '../utils/format';

/** Rujukan kosong yang stabil (elak re-render tak henti) */
const EMPTY_CANDLES: Candle[] = [];

interface LivePriceProps {
  symbol: AssetSymbol;
  className?: string;
}

export const LivePrice: React.FC<LivePriceProps> = ({ symbol, className = '' }) => {
  // Langgan candle simbol INI sahaja (bukan seluruh store) — elak re-render berlebihan
  const activeCandles = useMarketStore((s) => s.candles[symbol]);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [prevPrice, setPrevPrice] = useState<number | null>(null);
  const [flash, setFlash] = useState<'up' | 'down' | null>(null);

  useEffect(() => {
    const symbolCandles = activeCandles ?? EMPTY_CANDLES;
    if (!symbolCandles || symbolCandles.length === 0) {
      setCurrentPrice(null);
      return;
    }

    const latestCandle = symbolCandles[symbolCandles.length - 1];
    const newPrice = latestCandle.close;

    // Harga berubah → tunjuk flash DAN kemas kini harga
    if (currentPrice !== null && newPrice !== currentPrice) {
      setFlash(newPrice > currentPrice ? 'up' : 'down');
      setPrevPrice(currentPrice);
      setCurrentPrice(newPrice);

      const timer = setTimeout(() => setFlash(null), 400);
      return () => clearTimeout(timer);
    }

    // Harga sama / kali pertama
    setPrevPrice(currentPrice);
    setCurrentPrice(newPrice);
  }, [activeCandles, symbol, currentPrice]);

  const calculateChange = (): { change: number; percent: number } | null => {
    if (!currentPrice || !prevPrice || currentPrice === prevPrice) return null;
    
    const change = currentPrice - prevPrice;
    const percent = (change / prevPrice) * 100;
    
    return { change, percent };
  };

  const changeData = calculateChange();
  const isPositive = changeData ? changeData.change > 0 : false;

  if (currentPrice === null) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <div className="h-4 bg-border rounded shimmer animate-shimmer motion-reduce:animate-none"></div>
      </div>
    );
  }

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      <span className={`font-mono font-medium tabular-nums transition-colors duration-400 ${
        flash === 'up' ? 'bg-up/10' : 
        flash === 'down' ? 'bg-down/10' : 
        'bg-transparent'
      } rounded px-1`}>
        {currentPrice.toLocaleString('en-US', {
          minimumFractionDigits: priceFractionDigits(symbol),
          maximumFractionDigits: priceFractionDigits(symbol)
        })}
      </span>
      
      {changeData && (
        <span className={`text-xs px-1 rounded ${
          isPositive ? 'text-accent-up' : 'text-accent-down'
        }`}>
          {isPositive ? '+' : ''}{changeData.percent.toFixed(2)}%
        </span>
      )}
    </div>
  );
};