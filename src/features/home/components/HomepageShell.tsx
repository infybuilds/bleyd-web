import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { AnnouncementsSection } from './AnnouncementsSection'
import { AppealChatModal } from './AppealChatModal'
import { HomeHeader } from './HomeHeader'
import { IncomingDuelInviteModal } from './IncomingDuelInviteModal'
import { NewsSection } from './NewsSection'
import { DuelOutcomeModal } from './DuelOutcomeModal'
import { DuelResultModal } from './DuelResultModal'
import { ReportedBlockModal } from './ReportedBlockModal'
import { StartDuelModal } from './StartDuelModal'
import { TopBladersSection } from './TopBladersSection'
import { TournamentSection } from './TournamentSection'
import { SiteFooter } from '../../../components/layouts/SiteFooter'
import { newsItems } from '../data/mockHomepageData'
import { useHomepageModules } from '../hooks/useHomepageModules'
import { logoutUser } from '../../auth/services/authService'
import { routePaths } from '../../../routes/route-paths'
import { useAppDispatch, useAppSelector } from '../../../store/hooks'
import { signOut } from '../../../store/slices/authSlice'
import { isAdminRole, isGuestRole } from '../policies/homeRolePolicy'

export function HomepageShell() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const authSession = useAppSelector((state) => state.auth)
  const topBladersSectionRef = useRef<HTMLDivElement | null>(null)
  const [isLogoutLoading, setIsLogoutLoading] = useState(false)
  const [isAppealChatOpen, setIsAppealChatOpen] = useState(false)
  const isHomepageTopBladersApiEnabled =
    String(import.meta.env.VITE_ENABLE_HOMEPAGE_TOP_BLADERS_API ?? 'false').toLowerCase() === 'true'
  const [shouldLoadTopBladers, setShouldLoadTopBladers] = useState(() => {
    if (!isHomepageTopBladersApiEnabled) {
      return false
    }

    if (typeof window === 'undefined') {
      return true
    }

    return typeof window.IntersectionObserver === 'undefined'
  })
  const envRole = (import.meta.env.VITE_DEMO_ROLE as
    | 'guest'
    | 'player'
    | 'organizer'
    | 'admin'
    | 'moderator'
    | undefined) ?? 'guest'
  const envAuthToken = import.meta.env.VITE_DEMO_AUTH_TOKEN ?? null

  const role = authSession.isAuthenticated ? authSession.role : envRole
  const isAdmin = isAdminRole(role)
  const authToken = authSession.isAuthenticated ? authSession.token : envAuthToken
  const actorUserId = authSession.isAuthenticated ? authSession.userId : null

  const {
    viewer,
    tournamentState,
    topBladersState,
    notificationsState,
    notificationUnreadCount,
    isStartDuelLoading,
    isStartDuelModalOpen,
    inviteCode,
    inviteQrDataUrl,
    inviteErrorMessage,
    opponentInviteCode,
    isInviteSubmitLoading,
    inviteSubmitMessage,
    inviteSubmitMessageTone,
    currentDuel,
    currentDuelSeat,
    isIncomingDuelPopupOpen,
    isIncomingDuelAcceptLoading,
    isIncomingDuelDeclineLoading,
    isStartDuelProgressMode,
    isDuelProgressExitLoading,
    duelProgressPrimaryLabel,
    isDuelProgressPrimaryDisabled,
    isDuelProgressCloseConfirmationRequired,
    duelProgressCloseWarningMessage,
    isDuelResultModalOpen,
    isDuelResultSubmitLoading,
    isDuelResultExitLoading,
    duelResultMessage,
    duelResultMessageTone,
    isDuelResultActionDisabled,
    isDuelResultCloseConfirmationRequired,
    isDuelOutcomeModalOpen,
    duelOutcome,
    duelOutcomePointsDelta,
    duelOutcomeOpponentName,
    duelOutcomeVoidedMessageOverride,
    duelOutcomeCanReportOpponent,
    duelOutcomeReportMessage,
    duelOutcomeReportMessageTone,
    isDuelOutcomeReportLoading,
    duelElapsedSeconds,
    duelFeedbackMessage,
    duelFeedbackTone,
    getStartDuelDisabledReason,
    handleStartDuel,
    handleStartDuelModalOpenChange,
    handleIncomingDuelPopupOpenChange,
    handleOpponentInviteCodeChange,
    handleSubmitOpponentInviteCode,
    handleAcceptIncomingDuel,
    handleDeclineIncomingDuel,
    handleDuelProgressPrimaryAction,
    handleConfirmDuelProgressClose,
    handleDuelResultModalOpenChange,
    handleConfirmDuelResultClose,
    handleDuelOutcomeModalOpenChange,
    handleSubmitDuelResult,
    handleReportFromResultModal,
    isDuelResultReportLoading,
    handleReportVoidedOpponent,
    isReportedBlockModalOpen,
    reportedBlockReportId,
    isConcedeLoading,
    reportedBlockMessage,
    reportedBlockMessageTone,
    handleReportedBlockModalOpenChange,
    handleConcedeReport,
    handleMarkNotificationRead,
    handleMarkAllNotificationsRead,
    handleNotificationsMenuOpenChange,
    retryTournaments,
    retryTopBladers,
  } = useHomepageModules({
    role,
    authToken: isGuestRole(role) ? null : authToken,
    preferredRankingBoardId: import.meta.env.VITE_HOMEPAGE_RANKING_BOARD_ID,
    shouldLoadTopBladers,
    actorDisplayName: authSession.displayName,
    actorUserId,
  })

  useEffect(() => {
    if (!isHomepageTopBladersApiEnabled || shouldLoadTopBladers) {
      return
    }

    const node = topBladersSectionRef.current
    if (!node) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoadTopBladers(true)
          observer.disconnect()
        }
      },
      { rootMargin: '220px 0px' },
    )

    observer.observe(node)

    return () => observer.disconnect()
  }, [isHomepageTopBladersApiEnabled, shouldLoadTopBladers])

  async function onStartDuel() {
    await handleStartDuel()
  }

  async function onLogout() {
    if (isLogoutLoading) {
      return
    }

    setIsLogoutLoading(true)

    try {
      await logoutUser()
    } catch {
      // Clear local session even when the revoke request fails to avoid leaving a stale client auth state.
    }

    dispatch(signOut())
    navigate(routePaths.login, { replace: true })
  }

  return (
    <main className="flex min-h-screen flex-col">
      <div className="mx-auto w-full max-w-[1600px] flex-1 px-2 py-3 sm:px-3 sm:py-4">
        <HomeHeader
          role={viewer.role}
          displayName={
            authSession.isAuthenticated ? (authSession.displayName ?? viewer.displayName) : viewer.displayName
          }
          points={authSession.isAuthenticated ? (authSession.points ?? viewer.points) : viewer.points}
          unreadCount={notificationUnreadCount}
          notifications={notificationsState.data}
          notificationsLoading={notificationsState.status === 'loading'}
          notificationsErrorMessage={notificationsState.errorMessage}
          isStartDuelLoading={isStartDuelLoading}
          startDuelDisabledReason={getStartDuelDisabledReason()}
          duelFeedbackMessage={duelFeedbackMessage}
          duelFeedbackTone={duelFeedbackTone}
          onStartDuel={onStartDuel}
          onLogout={onLogout}
          isLogoutLoading={isLogoutLoading}
          onNotificationsOpenChange={handleNotificationsMenuOpenChange}
          onMarkNotificationRead={handleMarkNotificationRead}
          onMarkAllNotificationsRead={handleMarkAllNotificationsRead}
        />
        {!isAdmin && (
          <>
            <StartDuelModal
              open={isStartDuelModalOpen}
              onOpenChange={handleStartDuelModalOpenChange}
              isInviteLoading={isStartDuelLoading}
              inviteCode={inviteCode}
              inviteQrDataUrl={inviteQrDataUrl}
              inviteErrorMessage={inviteErrorMessage}
              opponentInviteCode={opponentInviteCode}
              onOpponentInviteCodeChange={handleOpponentInviteCodeChange}
              onSubmitInviteCode={handleSubmitOpponentInviteCode}
              isSubmittingInviteCode={isInviteSubmitLoading}
              submitMessage={inviteSubmitMessage}
              submitMessageTone={inviteSubmitMessageTone}
              isProgressMode={isStartDuelProgressMode}
              duel={currentDuel}
              currentDuelSeat={currentDuelSeat}
              duelElapsedSeconds={duelElapsedSeconds}
              progressPrimaryLabel={duelProgressPrimaryLabel}
              progressPrimaryDisabled={isDuelProgressPrimaryDisabled}
              onProgressPrimaryAction={handleDuelProgressPrimaryAction}
              isProgressCloseConfirmationRequired={isDuelProgressCloseConfirmationRequired}
              progressCloseWarningMessage={duelProgressCloseWarningMessage}
              isConfirmingProgressClose={isDuelProgressExitLoading}
              onConfirmProgressClose={handleConfirmDuelProgressClose}
            />
            <IncomingDuelInviteModal
              open={isIncomingDuelPopupOpen}
              onOpenChange={handleIncomingDuelPopupOpenChange}
              duel={currentDuel}
              onAccept={handleAcceptIncomingDuel}
              onDecline={handleDeclineIncomingDuel}
              isAccepting={isIncomingDuelAcceptLoading}
              isDeclining={isIncomingDuelDeclineLoading}
            />
            <DuelResultModal
              open={isDuelResultModalOpen}
              onOpenChange={handleDuelResultModalOpenChange}
              onSubmitResult={(result) => void handleSubmitDuelResult(result)}
              isSubmitting={isDuelResultSubmitLoading}
              isActionDisabled={isDuelResultActionDisabled}
              onReport={() => void handleReportFromResultModal()}
              isReporting={isDuelResultReportLoading}
              isCloseConfirmationRequired={isDuelResultCloseConfirmationRequired}
              isCloseConfirmLoading={isDuelResultExitLoading}
              onConfirmClose={handleConfirmDuelResultClose}
              message={duelResultMessage}
              messageTone={duelResultMessageTone}
            />
            <DuelOutcomeModal
              open={isDuelOutcomeModalOpen}
              onOpenChange={handleDuelOutcomeModalOpenChange}
              outcome={duelOutcome}
              pointsDelta={duelOutcomePointsDelta}
              opponentName={duelOutcomeOpponentName}
              canReportOpponent={duelOutcomeCanReportOpponent}
              onReportOpponent={(reason) => void handleReportVoidedOpponent(reason)}
              isReportingOpponent={isDuelOutcomeReportLoading}
              reportMessage={duelOutcomeReportMessage}
              reportMessageTone={duelOutcomeReportMessageTone}
              voidedMessageOverride={duelOutcomeVoidedMessageOverride}
            />
            <ReportedBlockModal
              open={isReportedBlockModalOpen}
              onOpenChange={handleReportedBlockModalOpenChange}
              onOpenAppealChat={(_id) => {
                setIsAppealChatOpen(true)
              }}
              reportId={reportedBlockReportId}
              onConcede={() => void handleConcedeReport()}
              isConcedeLoading={isConcedeLoading}
              message={reportedBlockMessage}
              messageTone={reportedBlockMessageTone}
            />
          </>
        )}
        <AppealChatModal
          open={isAppealChatOpen}
          onOpenChange={setIsAppealChatOpen}
          reportId={reportedBlockReportId}
          currentUserId={actorUserId}
          canSend={true}
          token={isGuestRole(role) ? null : authToken}
        />

        <section className="mt-3 rounded-xl border border-bleyd-accent/20 bg-black/45 p-2 sm:p-3">
          <div className="grid gap-3 xl:grid-cols-[22rem_minmax(0,1fr)_23rem]">
            <div className="space-y-3">
              <NewsSection items={newsItems} />
              <AnnouncementsSection />
            </div>

            <TournamentSection
              items={tournamentState.data}
              status={tournamentState.status}
              source={tournamentState.source}
              errorMessage={tournamentState.errorMessage}
              onRetry={retryTournaments}
            />

            <div ref={topBladersSectionRef} className="space-y-3">
              <TopBladersSection
                items={topBladersState.data}
                status={topBladersState.status}
                source={topBladersState.source}
                errorMessage={topBladersState.errorMessage}
                onRetry={retryTopBladers}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="mx-auto w-full max-w-[1600px] px-2 pb-3 sm:px-3 sm:pb-4">
        <SiteFooter />
      </div>
    </main>
  )
}
