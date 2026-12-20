/**
 * BLACKVANT Design System Tokens
 *
 * Single source of truth for colour, spacing, typography, radius,
 * shadow, breakpoint and interaction values. All values reference
 * CSS variables defined in src/index.css where applicable.
 */

// ═════════════════════════════════════════════════════════════════════
// COLOURS (semantic, dark mode default)
// ═════════════════════════════════════════════════════════════════════

export const COLOURS = {
  // Backgrounds (CSS variables)
  bg: {
    base: 'rgb(var(--bv-bg-base) / <alpha-value>)',      // #07070A
    panel: 'rgb(var(--bv-bg-panel) / <alpha-value>)',    // #151821
    hover: 'rgb(var(--bv-bg-hover) / <alpha-value>)',    // #1E2329
    border: 'rgb(var(--bv-bg-border) / <alpha-value>)',  // #1F2937
  },
  // Text
  text: {
    primary: 'rgb(var(--bv-text-primary) / <alpha-value>)',   // #EAECEF
    secondary: 'rgb(var(--bv-text-secondary) / <alpha-value>)', // #848E9C
    tertiary: 'rgb(var(--bv-text-tertiary) / <alpha-value>)',   // #5E6673
  },
  // Brand accent
  accent: {
    primary: '#FFB800',   // Gold — brand primary
    hover: '#E0A500',     // Gold hover
    soft: 'rgba(255,184,0,0.12)', // Gold background tint
  },
  // Market direction
  up: '#0ECB81',    // Positive
  down: '#F6465D',  // Negative
  neutral: '#9CA3AF', // Neutral
} as const;

// ═════════════════════════════════════════════════════════════════════
// TYPOGRAPHY
// ═════════════════════════════════════════════════════════════════════

export const FONT_FAMILY = {
  body: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  display: '"Orbitron", Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
  mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
} as const;

export const TYPE_SCALE = {
  'display-xl': { size: '3.2rem', weight: 600, lineHeight: '0.98', letterSpacing: '-0.045em' },
  'display-lg': { size: '2.7rem', weight: 600, lineHeight: '0.98', letterSpacing: '-0.045em' },
  'heading-xl': { size: '2.15rem', weight: 600, lineHeight: '1.02', letterSpacing: '-0.045em' },
  'heading-lg': { size: '1.5rem', weight: 600, lineHeight: '1.12', letterSpacing: '-0.02em' },
  'heading-md': { size: '1.125rem', weight: 600, lineHeight: '1.25', letterSpacing: '-0.02em' },
  'body-lg': { size: '1rem', weight: 400, lineHeight: '1.6', letterSpacing: '0' },
  'body-md': { size: '0.875rem', weight: 400, lineHeight: '1.55', letterSpacing: '0' },
  'body-sm': { size: '0.8rem', weight: 400, lineHeight: '1.5', letterSpacing: '0' },
  'body-xs': { size: '0.75rem', weight: 400, lineHeight: '1.45', letterSpacing: '0.14em' },
  caption: { size: '0.6875rem', weight: 500, lineHeight: '1.4', letterSpacing: '0.18em' },
  overline: { size: '0.6875rem', weight: 600, lineHeight: '1.4', letterSpacing: '0.24em' },
} as const;

// ═════════════════════════════════════════════════════════════════════
// SPACING
// ═════════════════════════════════════════════════════════════════════

export const SPACING = {
  '2xs': '4px',
  xs: '8px',
  sm: '12px',
  md: '16px',
  lg: '24px',
  xl: '32px',
  '2xl': '48px',
  '3xl': '64px',
} as const;

// ═════════════════════════════════════════════════════════════════════
// BORDER RADIUS
// ═════════════════════════════════════════════════════════════════════

export const RADIUS = {
  sm: '4px',
  md: '6px',
  lg: '8px',
  xl: '12px',
  full: '9999px',
} as const;

// ═════════════════════════════════════════════════════════════════════
// SHADOWS
// ═════════════════════════════════════════════════════════════════════

export const SHADOWS = {
  sm: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
  md: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
  lg: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)',
  gold: '0 0 38px -8px rgba(255,184,0,0.35)',
} as const;

// ═════════════════════════════════════════════════════════════════════
// BREAKPOINTS (Tailwind-compatible)
// ═════════════════════════════════════════════════════════════════════

export const BREAKPOINTS = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
} as const;

// ═════════════════════════════════════════════════════════════════════
// INTERACTION
// ═════════════════════════════════════════════════════════════════════

export const INTERACTION = {
  durationFast: '150ms',
  durationNormal: '300ms',
  durationSlow: '500ms',
  easeStandard: 'cubic-bezier(0.16, 1, 0.3, 1)',
  touchTarget: '44px',
} as const;

// ═════════════════════════════════════════════════════════════════════
// CONTAINER MAX-WIDTHS
// ═════════════════════════════════════════════════════════════════════

export const CONTAINERS = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
} as const;

// ═════════════════════════════════════════════════════════════════════
// COMPONENT VARIANT PRESETS
// ═════════════════════════════════════════════════════════════════════

export const BUTTON_VARIANTS = {
  primary:
    'bg-accent-primary text-ink hover:bg-accent-hover transition-all duration-300 shadow-[0_0_38px_-8px_rgba(255,184,0,0.35)] hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]',
  secondary:
    'border border-white/[0.14] bg-white/[0.025] text-text-primary hover:border-white/25 hover:bg-white/[0.06] transition-all duration-300',
  ghost:
    'text-text-primary hover:text-text-secondary transition-colors duration-300',
  danger:
    'text-accent-down hover:text-accent-down transition-colors duration-300',
} as const;

export const BUTTON_SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3.5 text-sm',
} as const;

export const CARD_VARIANTS = {
  default: 'border border-white/[0.08] bg-white/[0.02]',
  elevated: 'border border-white/[0.08] bg-white/[0.02] shadow-sm',
  accent: 'border border-white/[0.08] bg-white/[0.02] hover:border-white/[0.12] transition-colors duration-300',
} as const;

export const CARD_PADDING = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
} as const;

export const BADGE_VARIANTS = {
  default: 'border border-white/[0.08] bg-white/[0.02] text-white/55',
  success: 'border border-accent-up/30 bg-accent-up/10 text-accent-up',
  warning: 'border border-accent-down/30 bg-accent-down/10 text-accent-down',
  neutral: 'border border-white/[0.08] bg-white/[0.02] text-text-tertiary',
  accent: 'border border-accent-primary/30 bg-accent-primary/[0.08] text-accent-primary',
} as const;

export const BADGE_SIZES = {
  sm: 'px-2 py-0.5 text-[9px]',
  md: 'px-2.5 py-1 text-[10px]',
} as const;
