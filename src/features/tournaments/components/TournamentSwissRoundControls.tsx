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
  const initialTotalRounds = swissSettings?.initial_total_rounds ?? null
  const minimumTotalRounds = swissSettings?.minimum_total_rounds ?? null
  const maximumTotalRounds = swissSettings?.maximum_total_rounds ?? null
  const [draftTotalRounds, setDraftTotalRounds] = useState<string>(
    configuredTotalRounds !== null ? String(configuredTotalRounds) : '',
  )

  useEffect(() => {
    setDraftTotalRounds(configuredTotalRounds !== null ? String(configuredTotalRounds) : '')
  }, [configuredTotalRounds])

  if (!isOrganizerOwner || configuredTotalRounds === null) {
    return null
  }

  const parsedDraftRounds = Number.parseInt(draftTotalRounds, 10)
  const isValidDraft = Number.isInteger(parsedDraftRounds) && parsedDraftRounds > 0
  const canSaveDraft =
    isValidDraft &&
    parsedDraftRounds !== configuredTotalRounds &&
    !isSavingSwissRounds

  return (
    <CardInset className="border-bleyd-accent/20">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/72">
            Swiss Round Limit
          </p>
          <p className="text-sm text-white/75">
            Increase-only control with explicit save. Current progress: {roundsGenerated}/{configuredTotalRounds} rounds generated.
          </p>
          <p className="text-xs text-white/55">
            Baseline {initialTotalRounds ?? configuredTotalRounds}. Minimum suggested {minimumTotalRounds ?? configuredTotalRounds}. Max allowed {maximumTotalRounds ?? configuredTotalRounds}.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <label className="flex flex-col gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
            Total rounds
            <input
              type="number"
              min={configuredTotalRounds}
              max={maximumTotalRounds ?? undefined}
              step={1}
              value={draftTotalRounds}
              onChange={(event) => setDraftTotalRounds(event.target.value)}
              className="h-9 w-full rounded-sm border border-white/14 bg-black/35 px-3 text-sm text-white outline-none transition focus:border-bleyd-accent/70 focus:ring-2 focus:ring-bleyd-accent/30 sm:w-24"
            />
          </label>
          <Button
            size="sm"
            onClick={() => onSaveSwissRounds(parsedDraftRounds)}
            disabled={!canSaveDraft}
          >
            {isSavingSwissRounds ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>

      {saveSwissRoundsError ? (
        <p className="mt-2 text-xs text-[#f2b36f]">{saveSwissRoundsError}</p>
      ) : null}
    </CardInset>
  )
}
