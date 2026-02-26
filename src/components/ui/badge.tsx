import type { HTMLAttributes } from 'react'

import { cn } from '../../utils/cn'

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: 'accent' | 'muted' | 'warning'
}

const toneClasses: Record<NonNullable<BadgeProps['tone']>, string> = {
  accent: 'border-bleyd-accent/60 bg-bleyd-accent/10 text-bleyd-accent',
  muted: 'border-white/15 bg-white/5 text-white/75',
  warning: 'border-amber-400/40 bg-amber-300/10 text-amber-200',
}

export function Badge({ className, tone = 'muted', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.15em]',
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  )
}
