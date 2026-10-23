import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useLangStore } from '../../store/useLangStore';

/** Saiz viewBox — diskalakan oleh CSS, bukan piksel sebenar. */
const WIDTH = 480;
const HEIGHT = 160;
const VISIBLE_SLOTS = 48;
/** Satu titik tambahan di luar kanan supaya tiada gap semasa slide. */
const DATA_POINTS = VISIBLE_SLOTS + 2;
const STEP = WIDTH / VISIBLE_SLOTS;
const UPDATE_MS = 1500;

const VALUE_MIN = 10;
const VALUE_MAX = 160;
const PAD_TOP = 18;
const PAD_BOTTOM = 14;

interface Point {
  x: number;
  y: number;
}

interface ChartState {
  values: number[];
  cycle: number;
}

/**
 * Random walk ringan dengan drift positif sedikit — cukup untuk nampak
 * seperti harga hidup tanpa data feed sebenar.
 */
function generateData(length = DATA_POINTS): number[] {
  let value = 62;

  return Array.from({ length }, () => {
    value += (Math.random() - 0.46) * 11;
    value = Math.max(22, Math.min(138, value));
    return value;
  });
}

function nextValue(previous: number): number {
  const next = previous + (Math.random() - 0.46) * 11;
  return Math.max(22, Math.min(138, next));
}

function yFor(value: number): number {
  const usable = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const ratio = (value - VALUE_MIN) / (VALUE_MAX - VALUE_MIN);
  return PAD_TOP + (1 - ratio) * usable;
}

function toPoints(values: number[]): Point[] {
  return values.map((value, index) => ({
    x: index * STEP,
    y: yFor(value),
  }));
}

/** Catmull-Rom → cubic Bezier, supaya garis nampak licin seperti chart sebenar. */
function smoothPath(points: Point[]): string {
  if (points.length < 2) return '';

  let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;

  for (let index = 0; index < points.length - 1; index += 1) {
    const p0 = points[index - 1] ?? points[index];
    const p1 = points[index];
    const p2 = points[index + 1];
    const p3 = points[index + 2] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return path;
}

/**
 * Chart hero — SVG ringan + Framer Motion.
 *
 * Setiap 1.5s: buang titik paling kiri, tambah titik baharu di kanan, dan
 * mulakan semula gelung slide. Data baharu ialah data lama yang dianjak,
 * jadi peralihan pada titik reset kekal seamless.
 */
export function LiveHeroChart() {
  const { t } = useLangStore();
  const [chart, setChart] = useState<ChartState>(() => ({
    values: generateData(),
    cycle: 0,
  }));

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return;

      setChart((current) => ({
        values: [
          ...current.values.slice(1),
          nextValue(current.values[current.values.length - 1]),
        ],
        cycle: current.cycle + 1,
      }));
    }, UPDATE_MS);

    return () => window.clearInterval(timer);
  }, []);

  const { linePath, areaPath } = useMemo(() => {
    const points = toPoints(chart.values);
    const line = smoothPath(points);
    const last = points[points.length - 1];

    return {
      linePath: line,
      areaPath: `${line} L ${last.x.toFixed(2)} ${HEIGHT} L 0 ${HEIGHT} Z`,
    };
  }, [chart.values]);

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="h-36 w-full overflow-hidden sm:h-40"
      preserveAspectRatio="none"
      role="img"
      aria-label={t('landing.dashboard.chartAria')}
    >
      <defs>
        <linearGradient id="live-hero-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFB800" stopOpacity="0.2" />
          <stop offset="55%" stopColor="#FFB800" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#FFB800" stopOpacity="0" />
        </linearGradient>

        <linearGradient id="live-hero-line" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#B8860B" />
          <stop offset="55%" stopColor="#FFB800" />
          <stop offset="100%" stopColor="#FFE27A" />
        </linearGradient>
      </defs>

      {[40, 80, 120].map((y) => (
        <line
          key={y}
          x1="0"
          x2={WIDTH}
          y1={y}
          y2={y}
          stroke="currentColor"
          strokeOpacity={0.08}
          strokeDasharray="2 6"
          className="text-text-primary"
        />
      ))}

      <motion.g
        key={chart.cycle}
        initial={{ x: 0 }}
        animate={{ x: -STEP }}
        transition={{ duration: UPDATE_MS / 1000, ease: 'linear' }}
      >
        <path d={areaPath} fill="url(#live-hero-area)" />
        <path
          d={linePath}
          fill="none"
          stroke="url(#live-hero-line)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ filter: 'drop-shadow(0 0 5px rgba(255,184,0,0.55))' }}
        />
      </motion.g>
    </svg>
  );
}
