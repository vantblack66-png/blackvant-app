import { Moon, Sun } from 'lucide-react';
import { useThemeStore } from '../store/useThemeStore';

interface ThemeToggleProps {
  /** Guna gaya padat untuk navbar / header. */
  className?: string;
}

/**
 * Butang toggle Dark/Light Mode.
 * Ikon matahari muncul dalam dark mode (tukar ke light),
 * ikon bulan muncul dalam light mode (tukar ke dark).
 */
export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggleTheme);
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      aria-pressed={!isDark}
      title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-full border border-bg-border bg-bg-panel/60 text-text-secondary transition-colors hover:border-accent-primary/40 hover:text-accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary/40 ${className}`}
    >
      {isDark ? <Sun size={16} strokeWidth={1.8} /> : <Moon size={16} strokeWidth={1.8} />}
    </button>
  );
}

export default ThemeToggle;
