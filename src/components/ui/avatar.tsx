import { cn } from '../../utils/cn'

type AvatarProps = {
  name: string
  imageUrl?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeClasses = {
  sm: 'size-8 text-xs',
  md: 'size-11 text-sm',
  lg: 'size-14 text-base',
} as const

function initialsFromName(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function Avatar({
  name,
  imageUrl,
  size = 'md',
  className,
}: AvatarProps) {
  const initials = initialsFromName(name)

  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={`${name} avatar`}
        className={cn(
          'rounded-full border border-bleyd-accent/50 object-cover',
          sizeClasses[size],
          className,
        )}
      />
    )
  }

  return (
    <div
      aria-label={`${name} avatar`}
      className={cn(
        'flex items-center justify-center rounded-full border border-bleyd-accent/50 bg-bleyd-accent/10 font-display tracking-widest text-bleyd-accent',
        sizeClasses[size],
        className,
      )}
    >
      {initials}
    </div>
  )
}
