import type { HTMLAttributes } from 'react'

import { cn } from '../../../utils/cn'
import { normalizeRichTextValue } from '../utils/richText'

type RichTextContentProps = HTMLAttributes<HTMLDivElement> & {
  html?: string | null
}

export function RichTextContent({
  html,
  className,
  ...props
}: RichTextContentProps) {
  const normalizedHtml = normalizeRichTextValue(html)

  if (!normalizedHtml) {
    return null
  }

  return (
    <div
      className={cn(
        'space-y-3 text-sm leading-6 text-white/78',
        '[&_a]:break-words [&_a]:text-bleyd-accent [&_a]:underline [&_a]:underline-offset-2',
        '[&_blockquote]:border-l-2 [&_blockquote]:border-bleyd-accent/35 [&_blockquote]:pl-4 [&_blockquote]:text-white/72',
        '[&_h1]:text-xl [&_h1]:font-semibold [&_h1]:tracking-[0.02em]',
        '[&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-[0.02em]',
        '[&_h3]:text-base [&_h3]:font-semibold',
        '[&_li]:mb-1.5',
        '[&_mark]:rounded-[2px] [&_mark]:bg-[#fff3a3] [&_mark]:px-1 [&_mark]:text-black',
        '[&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5',
        '[&_p]:mb-3 [&_p:last-child]:mb-0',
        '[&_strong]:font-semibold [&_strong]:text-white/92',
        '[&_u]:underline [&_u]:decoration-bleyd-accent/55 [&_u]:underline-offset-3',
        '[&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5',
        className,
      )}
      dangerouslySetInnerHTML={{ __html: normalizedHtml }}
      {...props}
    />
  )
}

