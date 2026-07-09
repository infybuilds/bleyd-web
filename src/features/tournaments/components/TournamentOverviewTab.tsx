import type { LucideIcon } from 'lucide-react'
import {
  CalendarRange,
  LayoutGrid,
  MapPin,
  ScrollText,
  ShieldCheck,
  Ticket,
  Trophy,
  UserRound,
} from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import { CardInset } from '../../../components/ui/card'
import { TournamentBanner } from './TournamentBanner'
import { formatPlayerCap } from '../utils/playerCap'

type TournamentOverviewTabProps = {
  title: string
  summary: string | null
  description: string | null
  bannerUrl: string | null
  statusLabel: string
  formatLabel: string
  typeLabel: string | null
  scheduleLabel: string
  playersCount: number
  maxPlayers: number | null
  categoryLabel: string | null
  groupStageLabel: string | null
  cityLabel: string | null
  organizerLabel: string | null
  registrationTypeLabel: string | null
  feeTypeLabel: string | null
  feeAmountLabel: string | null
  requiresPayment: boolean
  requiresCheckIn: boolean
  checkInModeLabel: string
}

type OverviewFact = {
  label: string
  value: string
  icon: LucideIcon
}

export function TournamentOverviewTab({
  title,
  summary,
  description,
  bannerUrl,
  statusLabel,
  formatLabel,
  typeLabel,
  scheduleLabel,
  playersCount,
  maxPlayers,
  categoryLabel,
  groupStageLabel,
  cityLabel,
  organizerLabel,
  registrationTypeLabel,
  feeTypeLabel,
  feeAmountLabel,
  requiresPayment,
  requiresCheckIn,
  checkInModeLabel,
}: TournamentOverviewTabProps) {
  const heroCopy = summarizeText(summary) || summarizeText(description)
  const descriptionCopy = description?.trim() || summary?.trim() || null
  const facts: OverviewFact[] = [
    { label: 'Format', value: formatLabel, icon: Trophy },
    { label: 'Schedule', value: scheduleLabel, icon: CalendarRange },
    { label: 'Bladers', value: formatPlayerCap(playersCount, maxPlayers), icon: UserRound },
    { label: 'Check-In', value: checkInModeLabel, icon: ShieldCheck },
  ]

  if (typeLabel) {
    facts.push({ label: 'Type', value: typeLabel, icon: LayoutGrid })
  }

  if (groupStageLabel) {
    facts.push({ label: 'Group Stage', value: groupStageLabel, icon: LayoutGrid })
  }

  if (categoryLabel) {
    facts.push({ label: 'Category', value: categoryLabel, icon: Ticket })
  }

  if (cityLabel) {
    facts.push({ label: 'Location', value: cityLabel, icon: MapPin })
  }

  if (organizerLabel) {
    facts.push({ label: 'Organizer', value: organizerLabel, icon: ShieldCheck })
  }

  if (registrationTypeLabel) {
    facts.push({ label: 'Registration', value: registrationTypeLabel, icon: Ticket })
  }

  if (feeTypeLabel) {
    facts.push({
      label: 'Fee',
      value: requiresPayment
        ? feeAmountLabel ?? feeTypeLabel
        : feeTypeLabel,
      icon: Ticket,
    })
  }

  return (
    <div className="space-y-4">
      <CardInset className="overflow-hidden border-bleyd-accent/20 p-0">
        <div className="relative min-h-[250px]">
          <TournamentBanner
            url={bannerUrl}
            alt={`${title} banner`}
            width={1600}
            height={600}
            imgClassName="absolute inset-0 h-full w-full object-cover"
            fetchPriority="high"
            loading="eager"
            placeholder={
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(18,226,204,0.3),transparent_38%),linear-gradient(135deg,rgba(7,9,13,0.98),rgba(10,23,28,0.94),rgba(35,16,6,0.92))]" />
            }
          />

          <div className="absolute inset-0 bg-[linear-gradient(120deg,transparent_0%,rgba(255,255,255,0.05)_42%,transparent_100%)]" />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/45 to-[#07090d]/95" />

          <div className="relative flex min-h-[250px] flex-col justify-end gap-4 px-4 py-5 sm:px-5 sm:py-6">
            <div className="flex flex-wrap gap-2">
              <Badge tone="accent">{formatLabel}</Badge>
              <Badge>{statusLabel}</Badge>
              {categoryLabel ? <Badge>{categoryLabel}</Badge> : null}
              {requiresPayment ? (
                <Badge tone="warning">
                  {feeAmountLabel ? `Paid ${feeAmountLabel}` : 'Paid'}
                </Badge>
              ) : null}
              {requiresCheckIn ? <Badge>{checkInModeLabel}</Badge> : null}
            </div>

            <div className="max-w-3xl space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/58">
                Tournament Overview
              </p>
              <h2 className="font-display text-2xl uppercase tracking-[0.12em] text-white sm:text-3xl">
                {title}
              </h2>
              <p className="max-w-2xl text-sm leading-6 text-white/82">
                {heroCopy || 'Organizer banner, summary, and event context will surface here once they are added.'}
              </p>
            </div>
          </div>
        </div>
      </CardInset>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {facts.map((fact) => (
          <OverviewFactCard key={fact.label} {...fact} />
        ))}
      </div>

      {descriptionCopy ? (
        <CardInset className="border-white/10">
          <div className="mb-3 flex items-center gap-2">
            <ScrollText className="size-4 text-bleyd-accent/80" aria-hidden="true" />
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/82">
              Description
            </p>
          </div>
          <p className="whitespace-pre-line text-sm leading-6 text-white/74">{descriptionCopy}</p>
        </CardInset>
      ) : null}
    </div>
  )
}

function OverviewFactCard({ label, value, icon: Icon }: OverviewFact) {
  return (
    <CardInset className="border-white/10">
      <div className="mb-2 flex items-center gap-2">
        <span className="inline-flex size-8 items-center justify-center rounded-full border border-bleyd-accent/25 bg-bleyd-accent/10 text-bleyd-accent">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/55">{label}</p>
      </div>
      <p className="text-sm font-medium leading-6 text-white/84">{value}</p>
    </CardInset>
  )
}

function summarizeText(value: string | null) {
  const normalized = value?.trim()

  if (!normalized) {
    return null
  }

  return normalized.length > 220 ? `${normalized.slice(0, 217).trimEnd()}…` : normalized
}
