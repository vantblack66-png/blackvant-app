import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRadarStore } from '../store/useRadarStore';
import { SummaryToast, Toast } from './Toast';
import { BATCH_WINDOW_MS, buildToastItems, prependToastItems, type ToastItem } from './toastBatch';
import type { Alert } from '../types/radar';

interface ToastContainerProps {
  /** Buka tab Radar apabila toast ringkasan diklik. */
  onOpenRadar?: () => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ onOpenRadar }) => {
  const alerts = useRadarStore((s) => s.alerts);
  const toastsMuted = useRadarStore((s) => s.toastsMuted);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Jejak alert yang sudah pernah diproses sebagai toast
  const seenRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef(false);

  // Alert yang menunggu tetingkap batching tamat
  const pendingRef = useRef<Alert[]>([]);
  const batchTimerRef = useRef<number | null>(null);

  const remove = useCallback((id: string) => {
    setToasts((prev) => prev.filter((x) => x.id !== id));
  }, []);

  const showItems = useCallback((items: ToastItem[]) => {
    setToasts((prev) => prependToastItems(prev, items));
  }, []);

  const flushBatch = useCallback(() => {
    batchTimerRef.current = null;

    const pending = pendingRef.current;
    pendingRef.current = [];
    if (pending.length === 0) return;

    showItems(buildToastItems(pending));
  }, [showItems]);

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

    // Mute: badge Radar tetap dikemas kini, tetapi tiada pop-up.
    if (toastsMuted) return;

    pendingRef.current.push(...fresh);

    if (batchTimerRef.current === null) {
      batchTimerRef.current = window.setTimeout(flushBatch, BATCH_WINDOW_MS);
    }
  }, [alerts, toastsMuted, flushBatch]);

  // Bila mute diaktifkan, buang toast sedia ada dan batalkan kumpulan tertunda.
  useEffect(() => {
    if (!toastsMuted) return;

    pendingRef.current = [];
    if (batchTimerRef.current !== null) {
      window.clearTimeout(batchTimerRef.current);
      batchTimerRef.current = null;
    }
    setToasts([]);
  }, [toastsMuted]);

  // Bersihkan timer semasa unmount
  useEffect(
    () => () => {
      if (batchTimerRef.current !== null) {
        window.clearTimeout(batchTimerRef.current);
        batchTimerRef.current = null;
      }
    },
    [],
  );

  return (
    <div className="pointer-events-none fixed right-4 top-16 z-50 flex flex-col gap-3">
      {toasts.map((item) =>
        item.kind === 'summary' ? (
          <SummaryToast
            key={item.id}
            id={item.id}
            count={item.count}
            onClose={remove}
            onView={() => {
              onOpenRadar?.();
              remove(item.id);
            }}
          />
        ) : (
          <Toast key={item.id} alert={item.alert} onClose={remove} />
        ),
      )}
    </div>
  );
};

export default ToastContainer;
