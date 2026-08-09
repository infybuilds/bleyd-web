import { useRef } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

import { AuthenticatedPageShell } from '../components/layouts/AuthenticatedPageShell'
import { MainLayout } from '../components/layouts/MainLayout'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { TournamentBracketTab } from '../features/tournaments/components/TournamentBracketTab'
import { TournamentConfirmationsTab } from '../features/tournaments/components/TournamentConfirmationsTab'
import { TournamentDeleteDialog } from '../features/tournaments/components/TournamentDeleteDialog'
import { TournamentDetailHeader } from '../features/tournaments/components/TournamentDetailHeader'
import { TournamentDetailTabNav } from '../features/tournaments/components/TournamentDetailTabNav'
import { TournamentMatchReportModal } from '../features/tournaments/components/TournamentMatchReportModal'
import { TournamentOverviewTab } from '../features/tournaments/components/TournamentOverviewTab'
import { TournamentPlayersTab } from '../features/tournaments/components/TournamentPlayersTab'
import { TournamentStandingsTab } from '../features/tournaments/components/TournamentStandingsTab'
import { TournamentStationsTab } from '../features/tournaments/components/TournamentStationsTab'
import { TournamentViewerAccessCard } from '../features/tournaments/components/TournamentViewerAccessCard'
import { useTournamentDetailPage } from '../features/tournaments/hooks/useTournamentDetailPage'
import { routePaths } from '../routes/route-paths'

type TournamentDetailLocationState = {
  tournamentListReturnTo?: unknown
}

function resolveTournamentListReturnTo(state: unknown): string | null {
  const returnTo = (state as TournamentDetailLocationState | null)?.tournamentListReturnTo

  return typeof returnTo === 'string' && returnTo.startsWith(routePaths.tournaments)
    ? returnTo
    : null
}

export function TournamentDetailPage() {
  const { idOrSlug } = useParams<{ idOrSlug: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const tournamentListReturnTo = useRef(resolveTournamentListReturnTo(location.state))
  const detailPage = useTournamentDetailPage({ idOrSlug: idOrSlug ?? null })
  const activeTabLabel =
    detailPage.tabs.find((tab) => tab.id === detailPage.activeTab)?.label || 'Overview'

  function handleBack() {
    if (tournamentListReturnTo.current) {
      navigate(-1)
      return
    }

    navigate(routePaths.tournaments)
  }

  return (
    <MainLayout>
      <AuthenticatedPageShell>
        <main className="mt-3 min-w-0 space-y-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-3 sm:p-4">
          <TournamentDetailHeader {...detailPage.header} onBack={handleBack} />

          {detailPage.alerts.startErrorMessage ? (
            <p className="text-xs text-[#f2b36f]" aria-live="polite">
              {detailPage.alerts.startErrorMessage}
            </p>
          ) : null}
          {detailPage.alerts.endTournamentError ? (
            <p className="text-xs text-[#f2b36f]" aria-live="polite">
              {detailPage.alerts.endTournamentError}
            </p>
          ) : null}
          {detailPage.alerts.registerErrorMessage ? (
            <p className="text-xs text-[#f2b36f]" aria-live="polite">
              {detailPage.alerts.registerErrorMessage}
            </p>
          ) : null}
          {detailPage.alerts.confirmErrorMessage ? (
            <p className="text-xs text-[#f2b36f]" aria-live="polite">
              {detailPage.alerts.confirmErrorMessage}
            </p>
          ) : null}

          {detailPage.pageState.isLoading ? (
            <Card className="border-white/10 bg-black/30">
              <CardContent className="py-10 text-center text-sm text-white/65">
                Loading tournament details…
              </CardContent>
            </Card>
          ) : detailPage.pageState.errorMessage ? (
            <Card className="border-[#f2b36f]/40 bg-black/30">
              <CardContent className="py-10 text-center text-sm text-[#f2b36f]">
                {detailPage.pageState.errorMessage}
              </CardContent>
            </Card>
          ) : (
            <>
              <TournamentViewerAccessCard {...detailPage.viewerAccess} />

              {detailPage.pageState.privateAccessNotice ? (
                <div
                  role="status"
                  className="rounded-sm border border-amber-400/35 bg-amber-300/10 px-4 py-3 text-sm text-amber-100"
                >
                  {detailPage.pageState.privateAccessNotice}
                </div>
              ) : null}

              <section className="grid min-w-0 gap-3 xl:grid-cols-[180px_minmax(0,1fr)]">
                <TournamentDetailTabNav
                  tabs={detailPage.tabs}
                  activeTab={detailPage.activeTab}
                  onSelectTab={detailPage.setActiveTab}
                />

                <Card className="min-w-0 border-white/10 bg-black/30">
                  <CardHeader className="pb-2">
                    <CardTitle>{activeTabLabel}</CardTitle>
                  </CardHeader>
                  <CardContent className="min-w-0 space-y-3">
                    {detailPage.activeTab === 'overview' ? (
                      <TournamentOverviewTab {...detailPage.overview} />
                    ) : null}
                    {detailPage.activeTab === 'bracket' ? (
                      <TournamentBracketTab {...detailPage.bracket} />
                    ) : null}
                    {detailPage.activeTab === 'standings' ? (
                      <TournamentStandingsTab {...detailPage.standings} />
                    ) : null}
                    {detailPage.activeTab === 'stations' ? (
                      <TournamentStationsTab {...detailPage.stations} />
                    ) : null}
                    {detailPage.activeTab === 'players' ? (
                      <TournamentPlayersTab {...detailPage.playersTab} />
                    ) : null}
                    {detailPage.activeTab === 'confirmations' ? (
                      <TournamentConfirmationsTab {...detailPage.confirmations} />
                    ) : null}
                  </CardContent>
                </Card>
              </section>
            </>
          )}

          <TournamentMatchReportModal
            selectedMatch={detailPage.matchModal.selectedMatch}
            matchModalTab={detailPage.matchModal.matchModalTab}
            onSetMatchModalTab={detailPage.matchModal.setMatchModalTab}
            playerNameById={detailPage.matchModal.playerNameById}
            reportingMatchId={detailPage.matchModal.reportingMatchId}
            onClose={detailPage.matchModal.onClose}
            reportResult={detailPage.matchModal.reportResult}
            onSetReportResult={detailPage.matchModal.setReportResult}
            reportWinnerId={detailPage.matchModal.reportWinnerId}
            onSetReportWinnerId={detailPage.matchModal.setReportWinnerId}
            participant1ScoreInput={detailPage.matchModal.participant1ScoreInput}
            onSetParticipant1ScoreInput={detailPage.matchModal.setParticipant1ScoreInput}
            participant2ScoreInput={detailPage.matchModal.participant2ScoreInput}
            onSetParticipant2ScoreInput={detailPage.matchModal.setParticipant2ScoreInput}
            reportErrorMessage={detailPage.matchModal.reportErrorMessage}
            onSubmit={detailPage.matchModal.onSubmit}
          />
          <TournamentDeleteDialog {...detailPage.deleteDialog} />
        </main>
      </AuthenticatedPageShell>
    </MainLayout>
  )
}

export default TournamentDetailPage
