import { Wrench } from 'lucide-react'

import { cn } from '../../utils/cn'
import { Badge } from './badge'

type FeatureInProgressBadgeProps = {
  className?: string
  label?: string
}

export function FeatureInProgressBadge({
  className,
  label = 'Feature In Progress',
}: FeatureInProgressBadgeProps) {
  return (
    <Badge tone="muted" className={cn('gap-1.5', className)}>
      <Wrench className="size-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}
