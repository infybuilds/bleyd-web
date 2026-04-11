import { useEffect, useId, useRef, useState } from 'react'
import {
  Bold,
  Eraser,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Underline,
} from 'lucide-react'

import { cn } from '../../../utils/cn'
import {
  hasRichTextContent,
  normalizeLinkHref,
  normalizeRichTextValue,
  stripRichTextToPlainText,
} from '../utils/richText'

type RichTextEditorProps = {
  id?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  className?: string
  editorClassName?: string
  minHeightClassName?: string
}

type ToolbarState = {
  block: 'paragraph' | 'h1' | 'h2' | 'h3'
  bold: boolean
  italic: boolean
  underline: boolean
  unorderedList: boolean
  orderedList: boolean
  link: boolean
  highlight: boolean
}

const EMPTY_TOOLBAR_STATE: ToolbarState = {
  block: 'paragraph',
  bold: false,
  italic: false,
  underline: false,
  unorderedList: false,
  orderedList: false,
  link: false,
  highlight: false,
}

type ToolbarButtonProps = {
  active?: boolean
  disabled?: boolean
  label: string
  onClick: () => void
  children: React.ReactNode
}

function ToolbarButton({
  active = false,
  disabled = false,
  label,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm border text-white/72 transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-bleyd-accent/70 focus-visible:ring-offset-2 focus-visible:ring-offset-black',
        active
          ? 'border-bleyd-accent/60 bg-bleyd-accent/14 text-bleyd-accent'
          : 'border-white/10 bg-black/25 hover:border-white/22 hover:bg-black/35 hover:text-white',
        disabled && 'cursor-not-allowed opacity-45',
      )}
    >
      {children}
    </button>
  )
}

function getSelectionContainer(selection: Selection | null) {
  if (!selection?.anchorNode) {
    return null
  }

  return selection.anchorNode.nodeType === Node.ELEMENT_NODE
    ? selection.anchorNode as Element
    : selection.anchorNode.parentElement
}

function findClosestTag(
  element: Element | null,
  editor: HTMLElement | null,
  tags: string[],
) {
  if (!element || !editor) {
    return null
  }

  let current: Element | null = element

  while (current && current !== editor) {
    if (tags.includes(current.tagName.toLowerCase())) {
      return current
    }

    current = current.parentElement
  }

  return null
}

function hasHighlightNode(element: Element | null, editor: HTMLElement | null) {
  const highlightNode = findClosestTag(element, editor, ['mark', 'span', 'font'])

  if (!highlightNode) {
    return false
  }

  if (highlightNode.tagName.toLowerCase() === 'mark') {
    return true
  }

  const style = highlightNode.getAttribute('style')?.toLowerCase() ?? ''

  return style.includes('background') || style.includes('background-color')
}

function safeQueryCommandState(command: string) {
  try {
    return document.queryCommandState(command)
  } catch {
    return false
  }
}

function escapeAttribute(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
}

export function RichTextEditor({
  id,
  value,
  onChange,
  placeholder = 'Write here…',
  disabled = false,
  className,
  editorClassName,
  minHeightClassName = 'min-h-[15rem]',
}: RichTextEditorProps) {
  const generatedId = useId()
  const editorId = id ?? generatedId
  const editorRef = useRef<HTMLDivElement | null>(null)
  const [toolbarState, setToolbarState] = useState<ToolbarState>(EMPTY_TOOLBAR_STATE)
  const [isFocused, setIsFocused] = useState(false)

  useEffect(() => {
    const editor = editorRef.current

    if (!editor) {
      return
    }

    const normalizedValue = normalizeRichTextValue(value)

    if (editor.innerHTML !== normalizedValue && document.activeElement !== editor) {
      editor.innerHTML = normalizedValue
    }
  }, [value])

  useEffect(() => {
    function updateToolbarState() {
      const editor = editorRef.current

      if (!editor) {
        return
      }

      const selection = window.getSelection()

      if (!selection?.anchorNode || !editor.contains(selection.anchorNode)) {
        setToolbarState(EMPTY_TOOLBAR_STATE)
        return
      }

      const selectionContainer = getSelectionContainer(selection)
      const blockNode = findClosestTag(selectionContainer, editor, ['h1', 'h2', 'h3', 'p'])
      const blockTag = blockNode?.tagName.toLowerCase()

      setToolbarState({
        block:
          blockTag === 'h1'
            ? 'h1'
            : blockTag === 'h2'
              ? 'h2'
              : blockTag === 'h3'
                ? 'h3'
                : 'paragraph',
        bold: safeQueryCommandState('bold'),
        italic: safeQueryCommandState('italic'),
        underline: safeQueryCommandState('underline'),
        unorderedList: safeQueryCommandState('insertUnorderedList'),
        orderedList: safeQueryCommandState('insertOrderedList'),
        link: Boolean(findClosestTag(selectionContainer, editor, ['a'])),
        highlight: hasHighlightNode(selectionContainer, editor),
      })
    }

    document.addEventListener('selectionchange', updateToolbarState)

    return () => {
      document.removeEventListener('selectionchange', updateToolbarState)
    }
  }, [])

  function syncEditorValue() {
    const editor = editorRef.current

    if (!editor) {
      return
    }

    onChange(hasRichTextContent(editor.innerHTML) ? editor.innerHTML.trim() : '')
  }

  function runCommand(command: string, commandValue?: string) {
    if (disabled) {
      return
    }

    editorRef.current?.focus()

    try {
      document.execCommand(command, false, commandValue)
    } catch {
      return
    }

    syncEditorValue()
  }

  function applyBlock(tag: 'P' | 'H1' | 'H2' | 'H3') {
    runCommand('formatBlock', tag)
  }

  function applyHighlight() {
    if (disabled) {
      return
    }

    editorRef.current?.focus()

    try {
      document.execCommand('styleWithCSS', false, 'true')
      document.execCommand('backColor', false, '#fff3a3')
      document.execCommand('styleWithCSS', false, 'false')
    } catch {
      return
    }

    syncEditorValue()
  }

  function insertLink() {
    if (disabled) {
      return
    }

    const rawHref = window.prompt('Enter a link URL')

    if (rawHref === null) {
      return
    }

    const href = normalizeLinkHref(rawHref)

    if (!href) {
      window.alert('Enter a valid URL, email, or phone link.')
      return
    }

    editorRef.current?.focus()

    const selection = window.getSelection()
    const selectedText = selection?.toString().trim() ?? ''

    if (selectedText) {
      document.execCommand('createLink', false, href)
      const linkedNode = findClosestTag(getSelectionContainer(selection), editorRef.current, ['a'])
      if (linkedNode) {
        linkedNode.setAttribute('target', '_blank')
        linkedNode.setAttribute('rel', 'noopener noreferrer nofollow')
      }
      syncEditorValue()
      return
    }

    document.execCommand(
      'insertHTML',
      false,
      `<a href="${escapeAttribute(href)}" target="_blank" rel="noopener noreferrer nofollow">${escapeAttribute(href)}</a>`,
    )
    syncEditorValue()
  }

  function clearFormatting() {
    if (disabled) {
      return
    }

    editorRef.current?.focus()
    document.execCommand('removeFormat')
    document.execCommand('unlink')
    document.execCommand('formatBlock', false, 'P')
    syncEditorValue()
  }

  const isEmpty = stripRichTextToPlainText(value) === ''

  return (
    <div className={cn('space-y-2', className)}>
      <div className="overflow-x-auto rounded-sm border border-white/12 bg-black/30 p-1.5">
        <div className="flex min-w-max items-center gap-1">
          <ToolbarButton
            label="Paragraph"
            active={toolbarState.block === 'paragraph'}
            disabled={disabled}
            onClick={() => applyBlock('P')}
          >
            <Pilcrow className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 1"
            active={toolbarState.block === 'h1'}
            disabled={disabled}
            onClick={() => applyBlock('H1')}
          >
            <Heading1 className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 2"
            active={toolbarState.block === 'h2'}
            disabled={disabled}
            onClick={() => applyBlock('H2')}
          >
            <Heading2 className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Heading 3"
            active={toolbarState.block === 'h3'}
            disabled={disabled}
            onClick={() => applyBlock('H3')}
          >
            <Heading3 className="size-4" aria-hidden="true" />
          </ToolbarButton>

          <div className="mx-1 h-5 w-px bg-white/10" />

          <ToolbarButton
            label="Bold"
            active={toolbarState.bold}
            disabled={disabled}
            onClick={() => runCommand('bold')}
          >
            <Bold className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Italic"
            active={toolbarState.italic}
            disabled={disabled}
            onClick={() => runCommand('italic')}
          >
            <Italic className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Underline"
            active={toolbarState.underline}
            disabled={disabled}
            onClick={() => runCommand('underline')}
          >
            <Underline className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Highlight"
            active={toolbarState.highlight}
            disabled={disabled}
            onClick={applyHighlight}
          >
            <Highlighter className="size-4" aria-hidden="true" />
          </ToolbarButton>

          <div className="mx-1 h-5 w-px bg-white/10" />

          <ToolbarButton
            label="Bulleted list"
            active={toolbarState.unorderedList}
            disabled={disabled}
            onClick={() => runCommand('insertUnorderedList')}
          >
            <List className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Numbered list"
            active={toolbarState.orderedList}
            disabled={disabled}
            onClick={() => runCommand('insertOrderedList')}
          >
            <ListOrdered className="size-4" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            label="Insert link"
            active={toolbarState.link}
            disabled={disabled}
            onClick={insertLink}
          >
            <Link2 className="size-4" aria-hidden="true" />
          </ToolbarButton>

          <div className="mx-1 h-5 w-px bg-white/10" />

          <ToolbarButton
            label="Clear formatting"
            disabled={disabled}
            onClick={clearFormatting}
          >
            <Eraser className="size-4" aria-hidden="true" />
          </ToolbarButton>
        </div>
      </div>

      <div
        className={cn(
          'relative overflow-hidden rounded-sm border border-white/15 bg-black/30 transition',
          isFocused && 'border-bleyd-accent/50 ring-1 ring-bleyd-accent/50',
        )}
      >
        {isEmpty ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-0 px-3 py-2.5 text-sm text-white/30">
            {placeholder}
          </div>
        ) : null}

        <div
          id={editorId}
          ref={editorRef}
          role="textbox"
          aria-multiline="true"
          aria-disabled={disabled}
          contentEditable={!disabled}
          suppressContentEditableWarning
          className={cn(
            'relative z-10 w-full overflow-y-auto px-3 py-2.5 text-sm leading-6 text-white outline-none',
            'empty:before:text-white/30',
            minHeightClassName,
            editorClassName,
          )}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setIsFocused(false)
            syncEditorValue()
          }}
          onInput={syncEditorValue}
        />
      </div>
    </div>
  )
}
