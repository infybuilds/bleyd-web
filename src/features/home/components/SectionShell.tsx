import type { PropsWithChildren, ReactNode } from 'react'

import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'

type SectionShellProps = PropsWithChildren<{
  title: string
  description?: string
  action?: ReactNode
  className?: string
  contentClassName?: string
}>

export function SectionShell({
  title,
  description,
  action,
  className,
  contentClassName,
  children,
}: SectionShellProps) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardHeader className="flex items-start justify-between gap-3 border-b border-white/8 pb-2">
        <div className="space-y-1">
          <CardTitle className="text-sm tracking-[0.14em] sm:text-sm">{title}</CardTitle>
          {description ? (
            <p className="text-xs leading-4 text-white/55">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className={cn(contentClassName)}>{children}</CardContent>
    </Card>
  )
}
