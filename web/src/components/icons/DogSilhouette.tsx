// Custom icon: DogSilhouette — dog avatar fallback; 24px viewBox, stroke-based, matches lucide weight.
interface IconProps {
  size?: number
  color?: string
  strokeWidth?: number
  className?: string
}

export function DogSilhouette({ size = 24, color = 'currentColor', strokeWidth = 1.75, className }: IconProps) {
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
      {/* body */}
      <ellipse cx="12" cy="14" rx="6" ry="5" />
      {/* head */}
      <circle cx="12" cy="7" r="3" />
      {/* left ear */}
      <path d="M9 5 C8 3, 6 3, 6 5 L8 7" />
      {/* right ear */}
      <path d="M15 5 C16 3, 18 3, 18 5 L16 7" />
      {/* tail */}
      <path d="M18 13 C20 11, 22 12, 21 14" />
    </svg>
  )
}
