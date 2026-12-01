/** App mark. Decorative: navigation lives in the bottom nav. */
export function Logo({ className = 'h-7 w-7' }: { className?: string }) {
  return <img src="/icons/icon.svg" alt="" aria-hidden className={`${className} rounded-md`} />
}
