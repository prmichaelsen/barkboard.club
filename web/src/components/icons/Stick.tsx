// Custom icon: Stick (twig for dogs) — 24px viewBox, stroke-based.
interface IconProps {
  size?: number
  color?: string
  strokeWidth?: number
  className?: string
}

export function Stick({ size = 24, color = 'currentColor', strokeWidth = 2, className }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <line x1="3" y1="21" x2="18" y2="6" />
      <line x1="12" y1="12" x2="18" y2="10" />
    </svg>
  )
}
