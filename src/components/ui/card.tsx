import type { HTMLAttributes, PropsWithChildren } from 'react'

import { cn } from '../../utils/cn'

type DivProps = HTMLAttributes<HTMLDivElement>

export function Card({ className, ...props }: DivProps) {
  return (
    <div
      className={cn(
        'rounded-md border border-bleyd-accent/20 bg-black/55 shadow-[inset_0_1px_0_rgba(255,255,255,0.02)] backdrop-blur-sm',
        className,
      )}
      {...props}
    />
  )
}

export function CardHeader({ className, ...props }: DivProps) {
  return <div className={cn('px-3 py-2.5 sm:px-4 sm:py-3', className)} {...props} />
}

export function CardTitle({ className, ...props }: DivProps) {
  return (
    <div
      className={cn(
        'font-display text-sm uppercase tracking-[0.16em] text-white sm:text-base',
        className,
      )}
      {...props}
    />
  )
}

export function CardContent({ className, ...props }: DivProps) {
  return <div className={cn('px-3 pb-3 sm:px-4 sm:pb-4', className)} {...props} />
}

export function CardFooter({ className, ...props }: DivProps) {
  return <div className={cn('px-3 pb-3 sm:px-4', className)} {...props} />
}

export function CardInset({ children, className }: PropsWithChildren<{ className?: string }>) {
  return (
    <div
      className={cn(
        'rounded-md border border-white/8 bg-black/20 p-2.5',
        className,
      )}
    >
      {children}
    </div>
  )
}
