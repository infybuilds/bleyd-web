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
            className={cn(
              'flex h-9 shrink-0 items-center rounded-sm border px-3 text-left text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 xl:w-full',
              activeTab === tab.id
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
