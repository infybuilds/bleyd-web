import { Badge } from '../../../components/ui/badge'
import { Card } from '../../../components/ui/card'
import { cn } from '../../../utils/cn'

type AdRailProps = {
  side: 'left' | 'right'
}

export function AdRail({ side }: AdRailProps) {
  return (
    <Card
      className={cn(
        'hidden h-[38rem] w-full max-w-[7rem] items-center justify-center rounded-[1.6rem] border-bleyd-accent/45 bg-gradient-to-b from-bleyd-accent/10 to-transparent px-3 py-5 xl:flex',
        side === 'right' && 'xl:order-last',
      )}
    >
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <Badge tone="warning">In Progress</Badge>
        <div className="font-display text-2xl uppercase leading-none tracking-[0.2em] text-white/70 [writing-mode:vertical-rl]">
          Ads Section
        </div>
      </div>
    </Card>
  )
}
