import React, { useState, useEffect } from 'react';
import { useLangStore } from '../store/useLangStore';

interface LiveClockProps {
  lastUpdated?: number;
}

export const LiveClock: React.FC<LiveClockProps> = ({ lastUpdated }) => {
  const { language } = useLangStore();
  const [currentTime, setCurrentTime] = useState<string>('');
  const [secondsAgo, setSecondsAgo] = useState<number>(0);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      
      // Format waktu sesuai locale
      const timeFormatter = new Intl.DateTimeFormat(
        language === 'id' ? 'id-ID' : 'en-US', 
        { 
          hour: '2-digit', 
          minute: '2-digit', 
          second: '2-digit',
          hour12: false 
        }
      );
      
      setCurrentTime(timeFormatter.format(now));
      
      // Hitung seconds ago jika ada lastUpdated
      if (lastUpdated) {
        const diffInSeconds = Math.floor((Date.now() / 1000) - lastUpdated);
        setSecondsAgo(diffInSeconds);
      }
    };

    // Update segera dan setiap detik
    updateTime();
    const interval = setInterval(updateTime, 1000);

    return () => clearInterval(interval);
  }, [language, lastUpdated]);

  return (
    <div className="flex items-center space-x-3 text-sm">
      <span className="font-mono text-text-secondary">{currentTime}</span>

      {lastUpdated && secondsAgo >= 0 && (
        <span className="text-xs text-text-secondary">
          Live • {secondsAgo}s ago
        </span>
      )}
    </div>
  );
};