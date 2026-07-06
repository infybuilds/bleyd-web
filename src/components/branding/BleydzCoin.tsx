import type { ReactNode } from 'react'

import bleydzCoin from '../../assets/branding/bleydz-coin.png'
import { cn } from '../../utils/cn'

type BleydzCoinProps = {
  className?: string
  alt?: string
  decorative?: boolean
}

export function BleydzCoin({
  className,
  alt = 'BLEYDZ coin',
  decorative = true,
}: BleydzCoinProps) {
  return (
    <img
      src={bleydzCoin}
      alt={decorative ? '' : alt}
      aria-hidden={decorative ? 'true' : undefined}
      className={cn('inline-block object-contain align-middle', className)}
    />
  )
}

type BleydzAmountProps = {
  value: ReactNode
  className?: string
  valueClassName?: string
  iconClassName?: string
  suffixClassName?: string
  showSuffix?: boolean
}

export function BleydzAmount({
  value,
  className,
  valueClassName,
  iconClassName,
  suffixClassName,
  showSuffix = true,
}: BleydzAmountProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 align-baseline', className)}>
      <BleydzCoin className={cn('size-4 shrink-0', iconClassName)} />
      <span className={cn('tabular-nums', valueClassName)}>{value}</span>
      {showSuffix ? (
        <span className={cn('text-[0.72em] uppercase tracking-[0.16em] text-current/65', suffixClassName)}>
          BZ
        </span>
      ) : null}
    </span>
  )
}
