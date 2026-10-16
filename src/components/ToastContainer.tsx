import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRadarStore } from '../store/useRadarStore';
import { Toast } from './Toast';
import type { Alert } from '../types/radar';

/** Bilangan toast maksimum dipaparkan serentak */
const MAX_VISIBLE_TOASTS = 4;

export const ToastContainer: React.FC = () => {
  const alerts = useRadarStore((s) => s.alerts);
  const [toasts, setToasts] = useState<Alert[]>([]);

  // Jejak alert yang sudah pernah dipaparkan sebagai toast
  const seenRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(false);

  useEffect(() => {
    // Panggilan pertama: tandakan alert sedia ada sebagai 'seen' (elak spam semasa muat)
    if (!mountedRef.current) {
      alerts.forEach((a) => seenRef.current.add(a.id));
      mountedRef.current = true;
      return;
    }

    const fresh = alerts.filter((a) => !seenRef.current.has(a.id));
    if (fresh.length === 0) return;

    fresh.forEach((a) => seenRef.current.add(a.id));
    setToasts((prev) => [...fresh, ...prev].slice(0, MAX_VISIBLE_TOASTS));
  }, [alerts]);

  const remove = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  return (
    <div className="fixed top-16 right-4 z-50 flex flex-col gap-3 pointer-events-none">
      {toasts.map((alert) => (
        <Toast key={alert.id} alert={alert} onClose={remove} />
      ))}
    </div>
  );
};
