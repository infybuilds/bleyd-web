import { useEffect, useState } from 'react'

import { Button } from '../../../components/ui/button'
import { CardInset } from '../../../components/ui/card'
import type { TournamentSwissSettingsResource } from '../types/tournamentDetail'

type TournamentSwissRoundControlsProps = {
  swissSettings: TournamentSwissSettingsResource | null | undefined
  roundsGenerated: number
  isOrganizerOwner: boolean
  isSavingSwissRounds: boolean
  saveSwissRoundsError: string | null
  onSaveSwissRounds: (totalRounds: number) => void
}

export function TournamentSwissRoundControls({
  swissSettings,
  roundsGenerated,
  isOrganizerOwner,
  isSavingSwissRounds,
  saveSwissRoundsError,
  onSaveSwissRounds,
}: TournamentSwissRoundControlsProps) {
  const configuredTotalRounds = swissSettings?.total_rounds ?? null
  const maximumTotalRounds = swissSettings?.maximum_total_rounds ?? null
  const lockedMinimumTotalRounds =
    swissSettings?.locked_minimum_total_rounds ?? swissSettings?.initial_total_rounds ?? configuredTotalRounds

  const [draftTotalRounds, setDraftTotalRounds] = useState<number | null>(configuredTotalRounds)

  useEffect(() => {
    setDraftTotalRounds(configuredTotalRounds)
  }, [configuredTotalRounds])

  if (!isOrganizerOwner || configuredTotalRounds === null) {
    return null
  }

  const minOption = lockedMinimumTotalRounds ?? configuredTotalRounds
  const maxOption = maximumTotalRounds ?? configuredTotalRounds
  const options: number[] = []
  for (let i = minOption; i <= maxOption; i++) {
    options.push(i)
  }

  const canSaveDraft = draftTotalRounds !== null && draftTotalRounds !== configuredTotalRounds && !isSavingSwissRounds

  return (
    <CardInset className="border-bleyd-accent/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/72">
            Swiss Round Limit
          </p>
          <p className="text-xs text-white/55">
            {roundsGenerated}/{configuredTotalRounds} rounds generated
            {maxOption > minOption ? ` · up to ${maxOption} max` : ' · max reached'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={draftTotalRounds ?? configuredTotalRounds}
            onChange={(event) => setDraftTotalRounds(Number(event.target.value))}
            className="h-8 rounded-sm border border-white/14 bg-black/35 px-2 text-sm text-white outline-none transition focus:border-bleyd-accent/70 focus:ring-2 focus:ring-bleyd-accent/30"
          >
            {options.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            onClick={() => draftTotalRounds !== null && onSaveSwissRounds(draftTotalRounds)}
            disabled={!canSaveDraft}
          >
            {isSavingSwissRounds ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>

      {saveSwissRoundsError ? (
        <p className="mt-1 text-xs text-[#f2b36f]">{saveSwissRoundsError}</p>
      ) : null}
    </CardInset>
  )
}
