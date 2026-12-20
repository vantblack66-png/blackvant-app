# PHASE2_DESIGN_SYSTEM.md

BLACKVANT — Phase 2 Design System
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Status: STAGE 2 — Design System specification

---

## 1. DESIGN PRINCIPLES

- **Premium financial intelligence**: Clean, institutional, trustworthy
- **Signal over noise**: Every element must communicate information
- **Mobile-first intentional**: Designed for 360px–1920px, not shrunk desktop
- **No decoration without function**: No gratuitous gradients, glows, or animations
- **Accessibility first**: WCAG 2.2 AA, keyboard navigation, screen reader support
- **Backward compatible**: All Phase 1 functionality preserved

---

## 2. COLOUR TOKENS

### Semantic colours (dark mode default)

| Token | Hex | RGB CSS var | Usage |
|---|---|---|---|
| `bg-base` | #07070A | `--bv-bg-base: 7 7 10` | Page background |
| `bg-panel` | #151821 | `--bv-bg-panel: 21 24 33` | Cards, surfaces |
| `bg-hover` | #1E2329 | `--bv-bg-hover: 30 35 41` | Hover states, active surfaces |
| `bg-border` | #1F2937 | `--bv-bg-border: 31 41 55` | Borders, dividers |
| `text-primary` | #EAECEF | `--bv-text-primary: 234 236 239` | Primary text, headings |
| `text-secondary` | #848E9C | `--bv-text-secondary: 132 142 156` | Secondary text, labels |
| `text-tertiary` | #5E6673 | `--bv-text-tertiary: 94 102 115` | Muted text, captions |
| `accent-primary` | #FFB800 | — | Brand gold — primary actions |
| `accent-hover` | #E0A500 | — | Gold hover state |
| `accent-soft` | rgba(255,184,0,0.12) | — | Gold background tints |
| `accent-up` | #0ECB81 | — | Positive market movement |
| `accent-down` | #F6465D | — | Negative market movement |
| `accent-neutral` | #9CA3AF | — | Neutral market movement |

### Light mode

Light mode uses the same hue structure but with lighter surfaces. Tokens already defined in `src/index.css`.

### Usage rules

- Gold (`#FFB800`) reserved for primary CTAs, active states, brand accents only
- Green/red used ONLY for market direction (up/down), never for status or semantic meaning
- Grey/tertiary for captions, timestamps, metadata
- Never use colour as the only indicator of market direction — always pair with text label or icon

---

## 3. TYPOGRAPHY TOKENS

### Font families

| Family | Stack | Usage |
|---|---|---|
| Body | `Inter`, system-ui, -apple-system, sans-serif | All body text, UI labels |
| Display | `Orbitron`, Inter, system-ui, sans-serif | Page headings, logo wordmark, selective display |
| Mono | `ui-monospace`, SFMono-Regular, Menlo, monospace | Prices, balances, metrics, timestamps |

### Type scale

| Token | Size | Weight | Line Height | Letter Spacing | Usage |
|---|---|---|---|---|---|
| `display-xl` | 3.2rem (51px) | 600 | 0.98 | -0.045em | Hero headlines, page titles |
| `display-lg` | 2.7rem (43px) | 600 | 0.98 | -0.045em | Section headings |
| `heading-xl` | 2.15rem (34px) | 600 | 1.02 | -0.045em | Featured article titles |
| `heading-lg` | 1.5rem (24px) | 600 | 1.12 | -0.02em | Card titles, subsection headings |
| `heading-md` | 1.125rem (18px) | 600 | 1.25 | -0.02em | Small card titles |
| `body-lg` | 1rem (16px) | 400 | 1.6 | 0 | Body paragraphs |
| `body-md` | 0.875rem (14px) | 400 | 1.55 | 0 | Secondary body text |
| `body-sm` | 0.8rem (13px) | 400 | 1.5 | 0 | Captions, metadata |
| `body-xs` | 0.75rem (12px) | 400 | 1.45 | 0.14em | Small labels, badges, timestamps |
| `caption` | 0.6875rem (11px) | 500 | 1.4 | 0.18em | Eyebrows, category labels |
| `overline` | 0.6875rem (11px) | 600 | 1.4 | 0.24em | Section eyebrows |

### Rules

- Minimum body text: 13px (no paragraph text smaller)
- Tabular numbers (`tabular-nums`) for all prices, balances, metrics
- Orbitron used selectively — never for body text
- Consistent heading hierarchy: h1 → h2 → h3 → h4

---

## 4. SPACING TOKENS

| Token | Value | Usage |
|---|---|---|
| `space-2xs` | 4px | Tight element gaps |
| `space-xs` | 8px | Component internal gaps |
| `space-sm` | 12px | Small section gaps |
| `space-md` | 16px | Standard section gaps |
| `space-lg` | 24px | Large section gaps |
| `space-xl` | 32px | Major section gaps |
| `space-2xl` | 48px | Page-level gaps |
| `space-3xl` | 64px | Hero-level gaps |

### Section padding

| Context | Desktop | Tablet | Mobile |
|---|---|---|---|
| Hero | py-32 | py-28 | py-20 |
| Content section | py-24 | py-20 | py-16 |
| Compact section | py-16 | py-14 | py-12 |
| Footer | py-20 | py-16 | py-12 |

### Container max-width

| Token | Value | Usage |
|---|---|---|
| `container-sm` | 640px | Narrow content, forms |
| `container-md` | 768px | Article body, reading |
| `container-lg` | 1024px | Dashboard main area |
| `container-xl` | 1280px | Page container |

---

## 5. BORDER RADIUS TOKENS

| Token | Value | Usage |
|---|---|---|
| `radius-sm` | 4px | Small badges, pills |
| `radius-md` | 6px | Buttons, inputs, cards |
| `radius-lg` | 8px | Larger cards, panels |
| `radius-xl` | 12px | Prominent cards, modals |
| `radius-full` | 9999px | Pills, avatars |

---

## 6. SHADOW TOKENS

| Token | Value | Usage |
|---|---|---|
| `shadow-sm` | 0 1px 2px 0 rgb(0 0 0 / 0.05) | Subtle elevation |
| `shadow-md` | 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1) | Cards, dropdowns |
| `shadow-lg` | 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1) | Modals, drawers |
| `shadow-gold` | 0 0 38px -8px rgba(255,184,0,0.35) | Primary CTA hover only |

**Rule**: No glowing borders outside of CTA hover states. No `blur-2xl` decorative glows on content areas.

---

## 7. BREAKPOINT TOKENS

| Token | Value | Usage |
|---|---|---|
| `sm` | 640px | Small mobile |
| `md` | 768px | Tablet / small desktop |
| `lg` | 1024px | Desktop |
| `xl` | 1280px | Large desktop |

**Mobile-first**: All styles written mobile-first, with `md:` and `lg:` overrides.

---

## 8. INTERACTION TOKENS

| Token | Value | Usage |
|---|---|---|
| `duration-fast` | 150ms | Hover, focus, toggle |
| `duration-normal` | 300ms | Page transitions, drawer open/close |
| `duration-slow` | 500ms | Modal enter/exit |
| `ease-standard` | cubic-bezier(0.16, 1, 0.3, 1) | Standard ease |
| `touch-target` | 44px | Minimum touch target size |

---

## 9. REUSABLE COMPONENT SPECIFICATIONS

### 9.1 Button

**Variants**: primary (gold bg, ink text), secondary (border, text-primary), ghost (text-only), danger (accent-down text)

**States**: default, hover, active, focus-visible, disabled, loading

**Sizes**: sm (px-3 py-1.5 text-xs), md (px-4 py-2.5 text-sm), lg (px-6 py-3.5 text-sm)

**Accessibility**: `type="button"` by default, visible focus ring, disabled state reduces opacity

```tsx
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  loading?: boolean
  children: React.ReactNode
  onClick?: () => void
  href?: string
  className?: string
}
```

### 9.2 Card

**Variants**: default (border, subtle bg), elevated (shadow-md), accent (gold border on hover)

**Padding**: none, sm (p-4), md (p-6), lg (p-8)

**Accessibility**: `role` optional, focusable if interactive

```tsx
interface CardProps {
  variant?: 'default' | 'elevated' | 'accent'
  padding?: 'none' | 'sm' | 'md' | 'lg'
  hoverable?: boolean
  children: React.ReactNode
  className?: string
}
```

### 9.3 Input

**Variants**: text, email, password, number, select, textarea

**States**: default, focus, error, disabled

**Accessibility**: `htmlFor`/`id` association, error message via `aria-describedby`

```tsx
interface InputProps {
  type?: string
  label?: string
  error?: string
  helper?: string
  disabled?: boolean
  value?: string
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void
  placeholder?: string
  className?: string
}
```

### 9.4 Modal / Dialog

**Variants**: default (centered, md), wide (lg), full (mobile)

**States**: open, closed, closing

**Accessibility**: `role="dialog"`, `aria-modal="true"`, `aria-label`, Escape closes, focus trap, backdrop click closes

```tsx
interface ModalProps {
  open: boolean
  onClose: () => void
  title?: string
  size?: 'md' | 'lg' | 'full'
  children: React.ReactNode
}
```

### 9.5 Dropdown Menu

**Trigger**: button or custom

**States**: closed, open

**Accessibility**: `role="menu"`, `aria-expanded`, keyboard navigation (ArrowDown/ArrowUp/Enter/Escape)

```tsx
interface DropdownProps {
  trigger: React.ReactNode
  items: Array<{ label: string; onClick: () => void; disabled?: boolean }>
  className?: string
}
```

### 9.6 Tabs

**Orientation**: horizontal

**States**: active, inactive, disabled

**Accessibility**: `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`

```tsx
interface TabItem { key: string; label: string; icon?: React.ReactNode }
interface TabsProps {
  items: TabItem[]
  activeKey: string
  onChange: (key: string) => void
  className?: string
}
```

### 9.7 Badge

**Variants**: default, success (accent-up), warning (accent-down), neutral, accent (gold)

**Sizes**: sm, md

**Accessibility**: text label always present

```tsx
interface BadgeProps {
  variant?: 'default' | 'success' | 'warning' | 'neutral' | 'accent'
  size?: 'sm' | 'md'
  children: React.ReactNode
  className?: string
}
```

### 9.8 Table

**Features**: responsive horizontal scroll, row hover, header sticky, sorting indicators

**Accessibility**: `role="table"`, `role="rowgroup"`, `role="row"`, `role="columnheader"`, `role="cell"`, `scope` attributes

```tsx
interface TableProps {
  columns: Array<{ key: string; label: string; sortable?: boolean }>
  data: Record<string, unknown>[]
  rowKey: string
  className?: string
}
```

### 9.9 Skeleton / Loading

**Variants**: text, circle, rect, pulse

**Accessibility**: `aria-hidden="true"`, `role="status"` on container

```tsx
interface SkeletonProps {
  variant?: 'text' | 'circle' | 'rect' | 'pulse'
  width?: string | number
  height?: string | number
  className?: string
}
```

### 9.10 Empty State

**Components**: icon, title, description, action button, secondary link

**Accessibility**: heading level appropriate, descriptive alt text

```tsx
interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description: string
  action?: { label: string; onClick: () => void }
  secondary?: { label: string; href: string }
  className?: string
}
```

### 9.11 Error State

**Components**: icon, title, description, retry button, dismiss button

**Accessibility**: `role="alert"`, descriptive text

```tsx
interface ErrorStateProps {
  title: string
  description?: string
  onRetry?: () => void
  onDismiss?: () => void
  className?: string
}
```

### 9.12 Toast / Notification

**Types**: success (accent-up), error (accent-down), info (accent-primary), warning (accent-neutral)

**Position**: bottom-right (desktop), top-center (mobile)

**Accessibility**: `role="alert"`, `aria-live="polite"`, auto-dismiss 5s, close button

```tsx
interface ToastProps {
  type: 'success' | 'error' | 'info' | 'warning'
  title: string
  message?: string
  duration?: number
  onClose?: () => void
}
```

### 9.13 Tooltip

**Trigger**: hover/focus

**Position**: top, bottom, left, right

**Accessibility**: `aria-describedby`, visible on focus

```tsx
interface TooltipProps {
  label: string
  position?: 'top' | 'bottom' | 'left' | 'right'
  children: React.ReactNode
}
```

### 9.14 Pagination

**Variants**: numbers, load-more, infinite

**States**: active, disabled, ellipsis

**Accessibility**: `role="navigation"`, `aria-label="Pagination"`

```tsx
interface PaginationProps {
  page: number
  pageSize: number
  total: number
  onChange: (page: number) => void
  className?: string
}
```

### 9.15 Mobile Bottom Navigation

**Items**: Markets, AI Analysis, Radar, Portfolio, Account

**States**: active, inactive, alert badge

**Accessibility**: `role="navigation"`, `aria-label`, `aria-current` on active

**Touch target**: minimum 44px × 44px

```tsx
interface BottomNavItem { key: string; label: string; icon: React.ReactNode; href: string }
interface MobileBottomNavProps {
  items: BottomNavItem[]
  activeKey: string
  onChange: (key: string) => void
  alertCount?: number
  className?: string
}
```

---

## 10. NAVIGATION UNIFICATION

`ProductNav` and `LandingNav` will be unified into a single `PublicNav` component with:

- `variant`: 'product' (labels: Product, Research, Markets, About, Partners) or 'landing' (i18n labels)
- Same mobile drawer, Escape handling, scroll behaviour
- Same active-state styling
- Same CTA (Launch Terminal, Sign In)

---

## 11. IMPLEMENTATION ORDER (STAGE 2)

1. Create `src/design-system/tokens.ts` — all design tokens
2. Create `src/design-system/components/` — 15 reusable components
3. Update `tailwind.config.js` — add token-based colour overrides (optional, use CSS vars directly)
4. Update `src/index.css` — add design system utility classes if needed
5. Unify `ProductNav` + `LandingNav` → `PublicNav`
6. Fix `LandingFooter` blog link (`/` → `/research`)
7. Replace `BlogPostPage` `LandingNav` with `PublicNav`
8. Remove 7 unused landing components

---

## 12. FILES TO CREATE

| File | Purpose |
|---|---|
| `src/design-system/tokens.ts` | Colour, spacing, typography, radius, shadow, breakpoint, interaction tokens |
| `src/design-system/components/Button.tsx` | Reusable button |
| `src/design-system/components/Card.tsx` | Reusable card |
| `src/design-system/components/Input.tsx` | Reusable input |
| `src/design-system/components/Modal.tsx` | Reusable modal/dialog |
| `src/design-system/components/Dropdown.tsx` | Reusable dropdown menu |
| `src/design-system/components/Tabs.tsx` | Reusable tabs |
| `src/design-system/components/Badge.tsx` | Reusable badge |
| `src/design-system/components/Table.tsx` | Reusable table |
| `src/design-system/components/Skeleton.tsx` | Reusable loading skeleton |
| `src/design-system/components/EmptyState.tsx` | Reusable empty state |
| `src/design-system/components/ErrorState.tsx` | Reusable error state |
| `src/design-system/components/Toast.tsx` | Reusable toast notification |
| `src/design-system/components/Tooltip.tsx` | Reusable tooltip |
| `src/design-system/components/Pagination.tsx` | Reusable pagination |
| `src/design-system/components/MobileBottomNav.tsx` | Reusable mobile bottom nav |
| `src/components/layout/PublicNav.tsx` | Unified public navigation |
