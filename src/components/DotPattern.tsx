import { cn } from '@/lib/utils'

export function DotPattern({
  className,
  width = 18,
  height = 18,
}: {
  className?: string
  width?: number
  height?: number
}) {
  return (
    <svg
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 h-full w-full fill-neutral-400/35', className)}
      style={{
        maskImage: 'radial-gradient(ellipse at center, black, transparent 78%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, black, transparent 78%)',
      }}
    >
      <defs>
        <pattern
          id="deck-dot-pattern"
          width={width}
          height={height}
          patternUnits="userSpaceOnUse"
          patternContentUnits="userSpaceOnUse"
        >
          <circle cx="1" cy="1" r="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#deck-dot-pattern)" />
    </svg>
  )
}
