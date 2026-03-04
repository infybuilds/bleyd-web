import {
  CircleUserRound,
  Facebook,
  Instagram,
  MessageCircle,
  Youtube,
} from 'lucide-react'

import bleydTextDarkMode from '../../assets/branding/bleyd-text-dark-mode.png'
import { cn } from '../../utils/cn'

type SiteFooterProps = {
  className?: string
}

export function SiteFooter({ className }: SiteFooterProps) {
  const currentYear = new Date().getFullYear()
  const gameLinks = [
    'Underage Registration Policy',
    'Terms and Conditions',
    'Privacy Policy',
    'Player Rules Agreement',
  ] as const
  const teamLinks = ['About Us', 'Contact Us', 'Sponsors and Partners'] as const
  const sponsors = ['Panzer', 'Blue Wave', 'Prime Lab', 'Metro', 'Steam', 'Pocari Sweat'] as const

  return (
    <footer
      className={cn(
        'mt-4 rounded-md border border-bleyd-accent/22 bg-[#01090b] px-3 py-3.5 sm:px-4 sm:py-4',
        className,
      )}
    >
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="flex self-stretch flex-col items-center justify-center gap-2 text-center">
          <div className="flex items-center justify-center">
            <img
              src={bleydTextDarkMode}
              alt="Bleyd"
              width={240}
              height={54}
              className="h-10 w-[178px] object-cover object-center sm:w-[194px]"
            />
          </div>

          <p className="max-w-[30rem] text-[10px] italic leading-4 text-white/58">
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
              <a
                key={item.label}
                href="#"
                aria-label={item.label}
                className="inline-flex h-5.5 w-5.5 items-center justify-center rounded-full border border-white/20 bg-white/[0.02] text-white/78 transition hover:border-bleyd-accent/60 hover:text-bleyd-accent"
              >
                <item.icon className="size-2.75" aria-hidden="true" />
              </a>
            ))}
          </div>

          <p className="text-[9px] leading-3.5 text-white/42">
            Copyright {currentYear} Ambitious Mind. All rights reserved.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">The Game</p>
            <ul className="mt-1 list-none space-y-0 p-0">
              {gameLinks.map((item) => (
                <li key={item} className="m-0 p-0 leading-none">
                  <a
                    href="#"
                    className="inline-block text-[9px] leading-[1.05] text-white/58 transition hover:text-bleyd-accent"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">The Team</p>
            <ul className="mt-1 list-none space-y-0 p-0">
              {teamLinks.map((item) => (
                <li key={item} className="m-0 p-0 leading-none">
                  <a
                    href="#"
                    className="inline-block text-[9px] leading-[1.05] text-white/58 transition hover:text-bleyd-accent"
                  >
                    {item}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="sm:col-span-2">
            <p className="text-[10px] font-semibold tracking-[0.02em] text-white/90">Sponsors</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {sponsors.map((item) => (
                <span
                  key={item}
                  className="inline-flex h-5 items-center rounded-[2px] border border-white/12 bg-white/[0.03] px-2 text-[8px] font-semibold uppercase tracking-[0.08em] text-white/78"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
