import { useEffect, useState } from 'react'
import {
  CircleUserRound,
  Facebook,
  Instagram,
  MessageCircle,
  Youtube,
} from 'lucide-react'

import bleydTextDarkMode from '../../assets/branding/bleyd-text-dark-mode.png'
import logoOnly from '../../assets/branding/logo-only.png'
import { fetchHomepagePublicContent } from '../../features/home/services/homepageService'
import type { SponsorItem } from '../../features/home/types/homepage'
import { cn } from '../../utils/cn'

type SiteFooterProps = {
  className?: string
}

function buildSponsorMarqueeItems(sponsors: SponsorItem[]): SponsorItem[] {
  if (sponsors.length === 0) {
    return []
  }

  const minimumSequenceItems = 4
  const copies = Math.max(1, Math.ceil(minimumSequenceItems / sponsors.length))

  return Array.from({ length: copies }, () => sponsors).flat()
}

export function SiteFooter({ className }: SiteFooterProps) {
  const currentYear = new Date().getFullYear()
  const [sponsors, setSponsors] = useState<SponsorItem[]>([])
  const [isSponsorsLoading, setIsSponsorsLoading] = useState(true)
  const sponsorMarqueeItems = buildSponsorMarqueeItems(sponsors)
  const renderedSponsorMarqueeItems = [...sponsorMarqueeItems, ...sponsorMarqueeItems]
  const gameLinks = [
    'Underage Registration Policy',
    'Terms and Conditions',
    'Privacy Policy',
    'Player Rules Agreement',
  ] as const
  const teamLinks = ['About Us', 'Contact Us', 'Sponsors and Partners'] as const

  useEffect(() => {
    const controller = new AbortController()

    void fetchHomepagePublicContent(controller.signal)
      .then((result) => {
        setSponsors(result.data.sponsors)
      })
      .catch(() => {
        setSponsors([])
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSponsorsLoading(false)
        }
      })

    return () => {
      controller.abort()
    }
  }, [])

  return (
    <footer
      className={cn(
        'mt-4 rounded-md border border-bleyd-accent/22 bg-[#01090b] px-3 py-3 sm:px-4 sm:py-4',
        className,
      )}
    >
      <div className="grid min-w-0 items-start gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="flex self-stretch flex-col items-center justify-center gap-1.5 text-center sm:gap-2">
          <div className="flex items-center justify-center">
            <img
              src={logoOnly}
              alt="Bleyd"
              width={48}
              height={48}
              className="size-12 object-contain sm:hidden"
            />
            <img
              src={bleydTextDarkMode}
              alt="Bleyd"
              width={240}
              height={54}
              className="hidden h-10 w-[178px] object-cover object-center sm:block sm:w-[194px]"
            />
          </div>

          <p className="hidden max-w-[30rem] text-[10px] italic leading-4 text-white/58 sm:block">
            Through BLEYD, you are not just participating. You are building a legacy.
          </p>

          <div className="flex items-center justify-center gap-1.5">
            {[
              { label: 'Facebook', icon: Facebook },
              { label: 'YouTube', icon: Youtube },
              { label: 'Instagram', icon: Instagram },
              { label: 'Discord', icon: MessageCircle },
              { label: 'Profile', icon: CircleUserRound },
            ].map((item) => (
              <span
                key={item.label}
                aria-label={item.label}
                className="inline-flex h-5.5 w-5.5 items-center justify-center rounded-full border border-white/12 bg-white/[0.02] text-white/45"
              >
                <item.icon className="size-2.75" aria-hidden="true" />
              </span>
            ))}
          </div>

          <p className="text-[9px] leading-3 text-white/42 sm:leading-3.5">
            Copyright {currentYear} Ambitious Mind. All rights reserved.
          </p>
        </div>

        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">The Game</p>
            <ul className="mt-1 list-none space-y-0 p-0">
              {gameLinks.map((item) => (
                <li key={item} className="m-0 p-0 leading-none">
                  <span className="inline-block text-[9px] leading-[1.05] text-white/58">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">The Team</p>
            <ul className="mt-1 list-none space-y-0 p-0">
              {teamLinks.map((item) => (
                <li key={item} className="m-0 p-0 leading-none">
                  <span className="inline-block text-[9px] leading-[1.05] text-white/58">{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="min-w-0 sm:col-span-2">
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">Sponsors</p>
            {isSponsorsLoading ? (
              <div className="mt-1.5 flex items-center gap-1.5 overflow-hidden" aria-label="Loading sponsors">
                {Array.from({ length: 4 }, (_, index) => (
                  <span
                    key={index}
                    className="inline-flex h-8 w-28 shrink-0 animate-pulse rounded-[4px] border border-white/10 bg-white/[0.04]"
                  />
                ))}
              </div>
            ) : null}

            {!isSponsorsLoading && sponsors.length > 0 ? (
              <div
                className="relative mt-1.5 w-full overflow-clip [-webkit-mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)] [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]"
              >
                <div
                  className="flex w-max items-center [animation-name:marquee] [animation-duration:var(--marquee-duration,20s)] [animation-timing-function:linear] [animation-iteration-count:infinite] hover:[animation-play-state:paused] motion-reduce:[animation:none]"
                  style={{ '--marquee-duration': `${Math.max(12, sponsorMarqueeItems.length * 4)}s` } as React.CSSProperties}
                >
                  {renderedSponsorMarqueeItems.map((item, index) => (
                    <div
                      key={`${item.id}-${index}`}
                      className="mr-2 flex w-32 shrink-0 items-center gap-2 rounded-[4px] border border-white/12 bg-white/[0.03] px-2 py-1.5 sm:w-36"
                      title={item.description || item.name}
                    >
                      {item.pictureUrl ? (
                        <img
                          src={item.pictureUrl}
                          alt=""
                          width={28}
                          height={28}
                          className="size-7 shrink-0 rounded-[3px] border border-white/10 object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-[3px] border border-white/10 bg-black/25 text-[8px] font-semibold uppercase tracking-[0.08em] text-white/55">
                          SP
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-[9px] font-semibold uppercase tracking-[0.08em] text-white/78">
                          {item.name}
                        </p>
                        {item.description ? (
                          <p className="line-clamp-1 text-[8px] leading-3.5 text-white/42">
                            {item.description}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {!isSponsorsLoading && sponsors.length === 0 ? (
              <p className="mt-1.5 text-[9px] leading-[1.1] text-white/42">
                Sponsor highlights will appear here once published from admin.
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </footer>
  )
}
