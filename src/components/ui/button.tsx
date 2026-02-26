import type { ButtonHTMLAttributes } from 'react'

import { cn } from '../../utils/cn'

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'muted'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
}

const variantClasses: Record<ButtonVariant, string> = {
  default:
    'border border-bleyd-accent/70 bg-bleyd-accent text-black shadow-[0_0_0_1px_rgba(100,198,194,0.35),0_0_24px_rgba(100,198,194,0.18)] hover:bg-[#7bd7d3] disabled:bg-bleyd-accent/30 disabled:text-white/70',
  outline:
    'border border-bleyd-accent/40 bg-black/30 text-white hover:border-bleyd-accent/80 hover:bg-bleyd-accent/10 disabled:opacity-50',
  ghost:
    'border border-transparent bg-transparent text-white hover:border-white/10 hover:bg-white/5 disabled:opacity-50',
  muted:
    'border border-white/10 bg-white/5 text-white/80 hover:bg-white/10 disabled:opacity-50',
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 rounded-md px-3 text-xs',
  md: 'h-10 rounded-lg px-4 text-sm',
  lg: 'h-12 rounded-xl px-5 text-sm tracking-wide',
  icon: 'size-10 rounded-full p-0',
}

export function Button({
  className,
  variant = 'default',
  size = 'md',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
