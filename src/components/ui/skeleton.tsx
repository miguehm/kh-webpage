import { cn } from '../../lib/cn'

export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('block rounded-md bg-secondary motion-safe:animate-pulse', className)}
    />
  )
}
