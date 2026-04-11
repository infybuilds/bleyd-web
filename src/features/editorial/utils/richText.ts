const HTML_TAG_PATTERN = /<\/?[a-z][^>]*>/i

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function decodeHtmlEntities(value: string) {
  return value
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
}

export function looksLikeRichTextHtml(value?: string | null) {
  if (!value) {
    return false
  }

  return HTML_TAG_PATTERN.test(value)
}

export function plainTextToRichTextHtml(value?: string | null) {
  const trimmed = value?.trim()

  if (!trimmed) {
    return ''
  }

  return trimmed
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

export function normalizeRichTextValue(value?: string | null) {
  const trimmed = value?.trim()

  if (!trimmed) {
    return ''
  }

  if (looksLikeRichTextHtml(trimmed)) {
    return trimmed
  }

  return plainTextToRichTextHtml(trimmed)
}

export function stripRichTextToPlainText(value?: string | null) {
  const trimmed = value?.trim()

  if (!trimmed) {
    return ''
  }

  if (!looksLikeRichTextHtml(trimmed)) {
    return trimmed
  }

  const withLineBreaks = trimmed
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|h1|h2|h3|blockquote|ul|ol)\s*>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, ' ')

  return decodeHtmlEntities(withLineBreaks)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

export function hasRichTextContent(value?: string | null) {
  return stripRichTextToPlainText(value) !== ''
}

export function normalizeLinkHref(value: string) {
  const trimmed = value.trim()

  if (!trimmed) {
    return null
  }

  if (
    trimmed.startsWith('#')
    || trimmed.startsWith('/')
    || trimmed.startsWith('?')
    || /^mailto:/i.test(trimmed)
    || /^tel:/i.test(trimmed)
    || /^https?:\/\//i.test(trimmed)
  ) {
    return trimmed
  }

  if (/^[^\s]+\.[^\s]{2,}(?:\/[^\s]*)?$/i.test(trimmed)) {
    return `https://${trimmed}`
  }

  return null
}

