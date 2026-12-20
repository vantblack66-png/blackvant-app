
export interface SkeletonProps {
  variant?: 'text' | 'circle' | 'rect' | 'pulse';
  width?: string | number;
  height?: string | number;
  className?: string;
}

export function Skeleton({
  variant = 'rect',
  width,
  height,
  className = '',
}: SkeletonProps) {
  const base = 'bg-border rounded shimmer animate-shimmer motion-reduce:animate-none';
  const w = typeof width === 'number' ? `${width}px` : width ?? 'full';
  const h = typeof height === 'number' ? `${height}px` : height ?? '4';

  let classNameVariant = base;
  if (variant === 'circle') classNameVariant = 'bg-border rounded-full shimmer animate-shimmer motion-reduce:animate-none';
  if (variant === 'pulse') classNameVariant = 'bg-border rounded animate-pulse-soft motion-reduce:animate-none';

  return (
    <div
      aria-hidden="true"
      className={`${base} ${classNameVariant} w-[${w}] h-[${h}] ${className}`}
    />
  );
}

export default Skeleton;
