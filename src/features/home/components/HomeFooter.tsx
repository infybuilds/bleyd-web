import { Facebook, Github, Instagram, Youtube } from 'lucide-react'

import { Badge } from '../../../components/ui/badge'
import bleydTextDarkMode from '../../../assets/branding/bleyd-text-dark-mode.png'
import logoOnly from '../../../assets/branding/logo-only.png'

const legalLinks = ['Underage Registration Policy', 'Terms & Conditions', 'Privacy Policy']
const companyLinks = ['About Us', 'Contact Us', 'Sponsors & Partners']
const socials = [
  { label: 'Facebook', Icon: Facebook },
  { label: 'YouTube', Icon: Youtube },
  { label: 'Instagram', Icon: Instagram },
  { label: 'GitHub', Icon: Github },
] as const

export function HomeFooter() {
  return (
    <footer className="mt-auto w-full border-t border-bleyd-accent/20 bg-black/70">
      <div className="mx-auto w-full max-w-[1600px] px-3 py-4 sm:px-5">
        <div className="grid gap-4 md:grid-cols-[auto_1fr_auto] md:items-start">
          <div className="shrink-0">
            <div className="flex items-center gap-2">
              <img
                src={logoOnly}
                alt="Bleyd icon"
                width={32}
                height={32}
                className="h-8 w-8 object-contain"
              />
              <img
                src={bleydTextDarkMode}
                alt="Bleyd"
                width={180}
                height={24}
                className="h-6 w-auto object-contain"
              />
            </div>
            <div className="mt-1 text-[10px] uppercase tracking-[0.12em] text-bleyd-accent/75">
              Every Duel Counts
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                Legal
              </div>
              {legalLinks.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="block text-left text-xs uppercase tracking-[0.08em] text-white/68 transition hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                Company
              </div>
              {companyLinks.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="block text-left text-xs uppercase tracking-[0.08em] text-white/68 transition hover:text-bleyd-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                  Sponsors
                </div>
                <Badge tone="warning" className="px-2 py-0 text-[9px]">
                  Placeholder
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: 6 }, (_, i) => (
                  <div
                    key={i}
                    className="flex h-7 w-12 items-center justify-center rounded-sm border border-white/8 bg-white/4 text-[10px] font-semibold text-white/35"
                  >
                    LOGO
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-2 md:text-right">
              <div className="text-[11px] uppercase tracking-[0.12em] text-white/45">
                Social
              </div>
              <div className="flex flex-wrap gap-2 md:justify-end">
              {socials.map((social) => (
                <button
                  key={social.label}
                  type="button"
                  className="inline-flex size-8 items-center justify-center rounded-md border border-bleyd-accent/25 bg-white/5 text-[10px] font-bold text-bleyd-accent transition hover:bg-bleyd-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70"
                  aria-label={social.label}
                  title={social.label}
                >
                  <social.Icon className="size-3.5" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 border-t border-white/8 pt-3 text-center text-xs tracking-[0.08em] text-white/40 md:text-left">
          Copyright © 2026 bleyd.ph all rights reserved
        </div>
      </div>
    </footer>
  )
}
