import { cn } from '@/lib/utils'

export function BrandMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cn('relative inline-block shrink-0', className)}
    >
      <img
        src="/light-img.png"
        alt=""
        width={size}
        height={size}
        className="brand-logo-dark size-full object-contain"
      />
      <img
        src="/dark-img.png"
        alt=""
        width={size}
        height={size}
        className="brand-logo-light size-full object-contain"
      />
    </span>
  )
}
