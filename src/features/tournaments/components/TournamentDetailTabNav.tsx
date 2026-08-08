import { Card, CardContent, CardHeader, CardTitle } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'
import type { DetailTab, TournamentDetailTabOption } from '../types/tournamentDetail'

type TournamentDetailTabNavProps = {
  tabs: TournamentDetailTabOption[]
  activeTab: DetailTab
  onSelectTab: (tab: DetailTab) => void
}

export function TournamentDetailTabNav({
  tabs,
  activeTab,
  onSelectTab,
}: TournamentDetailTabNavProps) {
  return (
    <Card className="overflow-hidden border-white/10 bg-black/30">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs">View</CardTitle>
      </CardHeader>
      <CardContent className="flex gap-2 overflow-x-auto pb-1 xl:block xl:space-y-1 xl:overflow-visible">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            aria-pressed={activeTab === tab.id}
            aria-label={
              tab.isRestricted
                ? `${tab.label}. Join this private tournament to access this section.`
                : tab.label
            }
            title={tab.isRestricted ? 'Join this private tournament to access this section.' : undefined}
            className={cn(
              'flex h-9 shrink-0 items-center rounded-sm border px-3 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 xl:w-full',
              tab.isRestricted
                ? 'cursor-not-allowed border-white/5 bg-black/15 text-white/30 hover:border-white/10 hover:text-white/40'
                : activeTab === tab.id
                ? 'border-bleyd-accent/45 bg-bleyd-accent/20 text-white'
                : 'border-white/10 bg-black/25 text-white/78 hover:border-white/20 hover:text-white',
            )}
          >
            {tab.label}
          </button>
        ))}
      </CardContent>
    </Card>
  )
}
