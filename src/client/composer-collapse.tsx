/**
 * Collapse the active conversation's composer into a flat one-line preview of
 * the native input card and expand it again behind a transparent mask.
 *
 * The composer stays mounted while collapsed, so the draft, attachments, and
 * editor runtime survive. Only the visible layout and interactions are hidden,
 * and the host's own `data-composer-*` markers plus theme tokens are used.
 */
import { IconChevronUpOutlineMedium, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { createElement, Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { NS } from './locale.js'
import { TRANSITION_MS } from './styles.js'

type Props = PropsLocale<typeof NS> & { sessionId?: string }

const SEAT = '[data-composer-seat]'
const CARD = '[data-composer-card]'
const INPUT = '[data-composer-input]'
const PLACEHOLDER = '[data-composer-placeholder]'
const STACK_ATTR = 'data-dsh-mcc-stack'
const COLLAPSIBLE_ATTR = 'data-dsh-mcc-collapsible'
const CLIP_ATTR = 'data-dsh-mcc-clip'
const STATE_ATTR = 'data-dsh-mcc-state'
const KEYBOARD_ATTR = 'data-dsh-mcc-keyboard'
const KEYBOARD_INSET_VAR = '--dsh-mcc-keyboard-inset'
const BOTTOM_VAR = '--dsh-mcc-bottom'
const HEIGHT_VAR = '--dsh-mcc-height'
const SCROLL = '[data-conversation-scroll]'
const INPUT_DOCK = '[data-slot="conversation.input.dock"]'
const VOICE_ACTIVITY = '[data-voice-activity]'
const OVERLAY = '[data-shell-overlay], [role="menu"], [role="listbox"], [role="dialog"], [role="tooltip"]'
const NON_COLLAPSING = [
  CARD,
  '[data-slot="conversation.input.dock"]',
  'button',
  'a',
  'input',
  'select',
  'textarea',
  '[contenteditable="true"]',
  '[role="button"]',
  '[role="menuitem"]',
  '[role="option"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[role="dialog"]',
  '[role="tooltip"]',
].join(', ')
/** Native toolbar row's bottom padding between the message card and the add button. */
const CARD_BOTTOM_GAP = 8
/** Time reserved for the expand transition before the clip is released. */
const CLIP_RELEASE_MS = TRANSITION_MS + 40

function isMainConversation(seat: HTMLElement): boolean {
  const content = seat.closest('[data-conversation-content]')
  return content?.getAttribute('data-conversation-variant') === 'main'
}

/** Distance from the bottom of the composer seat to the native add button's bottom edge. */
function measureBottom(seat: HTMLElement, card: HTMLElement): number | null {
  const seatRect = seat.getBoundingClientRect()
  const cardRect = card.getBoundingClientRect()
  if (seatRect.height === 0 || cardRect.height === 0) return null
  return Math.max(0, Math.round((seatRect.bottom - cardRect.bottom + CARD_BOTTOM_GAP) * 100) / 100)
}

/** An element's natural height, including content clipped while collapsed. */
function measureHeight(element: HTMLElement): number {
  const rect = element.getBoundingClientRect().height
  return Math.max(Math.round(rect), element.scrollHeight)
}

/**
 * The blocks that collapse with the message field: the input card and the
 * controls docked above it. The status strip below the card (`data-composer-dock`)
 * stays visible so context and usage readings survive collapsing.
 */
function collectCollapsible(seat: HTMLElement): HTMLElement[] {
  const elements: HTMLElement[] = []
  const card = seat.querySelector<HTMLElement>(CARD)
  if (card !== null) elements.push(card)
  const dock = seat.querySelector<HTMLElement>(INPUT_DOCK)
  if (dock === null) return elements
  const visit = (parent: Element): void => {
    for (const child of parent.children) {
      if (!(child instanceof HTMLElement)) continue
      const display = window.getComputedStyle(child).display
      if (display === 'contents') visit(child)
      else if (display !== 'none' && !elements.includes(child)) elements.push(child)
    }
  }
  visit(dock)
  return elements
}

/** Mark the current collapsible blocks and release marks from elements that left. */
function syncCollapsible(seat: HTMLElement, previous: HTMLElement[]): HTMLElement[] {
  const next = collectCollapsible(seat)
  for (const element of previous) {
    if (next.includes(element)) continue
    element.removeAttribute(COLLAPSIBLE_ATTR)
    element.style.removeProperty(HEIGHT_VAR)
  }
  for (const element of next) {
    if (!element.hasAttribute(COLLAPSIBLE_ATTR)) element.setAttribute(COLLAPSIBLE_ATTR, '')
  }
  return next
}

/** Pin each collapsible block's current natural height for the max-height transition. */
function applyHeights(elements: readonly HTMLElement[], keepExisting = false): void {
  for (const element of elements) {
    if (keepExisting && element.style.getPropertyValue(HEIGHT_VAR) !== '') continue
    const height = measureHeight(element)
    if (height > 0) element.style.setProperty(HEIGHT_VAR, `${height}px`)
  }
}

/** Menus, popups, and modal dialogs own the next click or Escape before the composer collapses. */
function hasOpenPopup(): boolean {
  return [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"]')]
    .some(element => element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== 'hidden')
}

/** Active voice capture, transcription, feedback, or refinement owns Escape and keeps the composer open. */
function hasVoiceActivity(seat: HTMLElement): boolean {
  return seat.querySelector(VOICE_ACTIVITY) !== null
}

/** Backdrop clicks may collapse the composer only when no voice activity is active inside it. */
export function shouldCollapseOnMaskClick(seat: HTMLElement): boolean {
  return !hasVoiceActivity(seat)
}

/** Bind outside-click and Escape handlers for an expanded composer seat. */
export function bindExpandedInteractions(
  seat: HTMLElement,
  doc: Pick<Document, 'addEventListener' | 'removeEventListener'>,
  collapse: () => void,
  isPopupOpen: () => boolean = hasOpenPopup,
): () => void {
  const onDocumentClick = (event: MouseEvent): void => {
    const target = event.target
    if (!(target instanceof Element)) return
    if (target.closest(OVERLAY) !== null) return
    if (isPopupOpen()) return
    if (seat.contains(target) && target.closest(NON_COLLAPSING) !== null) return
    event.preventDefault()
    event.stopPropagation()
    if (hasVoiceActivity(seat)) return
    collapse()
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    if (isPopupOpen() || hasVoiceActivity(seat)) return
    event.preventDefault()
    event.stopPropagation()
    collapse()
  }
  doc.addEventListener('click', onDocumentClick, true)
  seat.addEventListener('keydown', onKeyDown)
  return () => {
    doc.removeEventListener('click', onDocumentClick, true)
    seat.removeEventListener('keydown', onKeyDown)
  }
}

/** The native placeholder text, read from the live input so the preview matches the composer. */
function readPlaceholder(seat: HTMLElement): string {
  const input = seat.querySelector<HTMLElement>(INPUT)
  const attribute = input?.getAttribute('data-placeholder')
  if (attribute !== undefined && attribute !== null && attribute !== '') return attribute
  return seat.querySelector<HTMLElement>(PLACEHOLDER)?.textContent?.trim() ?? ''
}

export function ComposerCollapse({ sessionId, t }: Props) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [seat, setSeat] = useState<HTMLElement | null>(null)
  const [collapsed, setCollapsed] = useState(true)
  const [placeholder, setPlaceholder] = useState('')
  const timer = useRef<number | null>(null)
  const collapsible = useRef<HTMLElement[]>([])
  const pendingFocus = useRef(false)

  const stopTimer = (): void => {
    if (timer.current === null) return
    window.clearTimeout(timer.current)
    timer.current = null
  }

  const collapse = (): void => {
    if (collapsed || seat === null) return
    stopTimer()
    const card = seat.querySelector<HTMLElement>(CARD)
    if (card !== null) {
      const bottom = measureBottom(seat, card)
      if (bottom !== null) seat.style.setProperty(BOTTOM_VAR, `${bottom}px`)
    }
    const elements = syncCollapsible(seat, collapsible.current)
    collapsible.current = elements
    applyHeights(elements)
    // Establish the expanded+clip max-height before switching to the zero target.
    seat.setAttribute(CLIP_ATTR, '')
    if (card !== null) void card.getBoundingClientRect()
    const focused = document.activeElement
    if (focused instanceof HTMLElement && seat.contains(focused)) {
      pendingFocus.current = true
      if (card?.contains(focused)) focused.blur()
    }
    setPlaceholder(readPlaceholder(seat))
    setCollapsed(true)
  }

  const expand = (): void => {
    if (!collapsed || seat === null) return
    stopTimer()
    const elements = syncCollapsible(seat, collapsible.current)
    collapsible.current = elements
    applyHeights(elements, true)
    // Reveal the card before moving focus so the click's user activation reaches the editor.
    seat.setAttribute(CLIP_ATTR, '')
    seat.setAttribute(STATE_ATTR, 'expanded')
    setCollapsed(false)
    const input = seat.querySelector<HTMLElement>(INPUT)
    if (input !== null && input.isContentEditable && input.closest('[inert]') === null) {
      // Let the browser scroll/pan the focused editor into the visual viewport
      // when the soft keyboard opens, matching a native tap on the field.
      input.focus()
    }
  }

  useLayoutEffect(() => {
    const foundSeat = anchor.current?.closest<HTMLElement>(SEAT) ?? null
    if (foundSeat === null || !isMainConversation(foundSeat)) {
      setSeat(null)
      return
    }
    const card = foundSeat.querySelector<HTMLElement>(CARD)
    if (card === null) {
      setSeat(null)
      return
    }
    const seatRect = foundSeat.getBoundingClientRect()
    const cardRect = card.getBoundingClientRect()
    if (seatRect.height === 0 || cardRect.height === 0) {
      setSeat(null)
      return
    }

    let stack: HTMLElement | null = null
    for (let node = card.parentElement; node !== null && node !== foundSeat; node = node.parentElement) {
      if (!(node instanceof HTMLElement)) break
      if (window.getComputedStyle(node).display !== 'contents') stack = node
    }
    if (stack !== null) stack.setAttribute(STACK_ATTR, '')
    collapsible.current = syncCollapsible(foundSeat, collapsible.current)

    const bottom = measureBottom(foundSeat, card)
    if (bottom !== null) foundSeat.style.setProperty(BOTTOM_VAR, `${bottom}px`)
    applyHeights(collapsible.current)

    foundSeat.setAttribute(CLIP_ATTR, '')
    foundSeat.setAttribute(STATE_ATTR, 'collapsed')
    setPlaceholder(readPlaceholder(foundSeat))
    setSeat(foundSeat)

    return () => {
      stopTimer()
      stack?.removeAttribute(STACK_ATTR)
      for (const element of collapsible.current) {
        element.removeAttribute(COLLAPSIBLE_ATTR)
        element.style.removeProperty(HEIGHT_VAR)
      }
      collapsible.current = []
      foundSeat.removeAttribute(CLIP_ATTR)
      foundSeat.removeAttribute(STATE_ATTR)
      foundSeat.style.removeProperty(BOTTOM_VAR)
    }
  }, [])

  useLayoutEffect(() => {
    if (seat === null) return
    stopTimer()
    seat.setAttribute(CLIP_ATTR, '')
    if (collapsed) {
      seat.setAttribute(STATE_ATTR, 'collapsed')
      if (pendingFocus.current) {
        pendingFocus.current = false
        queueMicrotask(() => {
          if (seat.isConnected) seat.querySelector<HTMLElement>('.dsh-mcc-preview')?.focus()
        })
      }
      return
    }
    seat.setAttribute(STATE_ATTR, 'expanded')
    timer.current = window.setTimeout(() => {
      timer.current = null
      if (seat.isConnected) seat.removeAttribute(CLIP_ATTR)
    }, CLIP_RELEASE_MS)
  }, [seat, collapsed])

  useEffect(() => {
    if (sessionId !== undefined && !collapsed) collapse()
    // Only a Session switch resets the composer; collapsing is also driven by the button and mask.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  useEffect(() => {
    if (seat === null || collapsed) return
    return bindExpandedInteractions(seat, document, collapse)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seat, collapsed])

  useEffect(() => {
    if (seat === null) return
    const onResize = (): void => {
      if (seat.getAttribute(STATE_ATTR) !== 'expanded') return
      const card = seat.querySelector<HTMLElement>(CARD)
      if (card === null) return
      const bottom = measureBottom(seat, card)
      if (bottom !== null) seat.style.setProperty(BOTTOM_VAR, `${bottom}px`)
    }
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('resize', onResize) }
  }, [seat])

  // Controls docked above the card can appear while the composer is already
  // collapsed (for example a goal or queued message); keep them inside the
  // collapsed range as soon as they mount.
  useEffect(() => {
    if (seat === null) return
    const observer = new MutationObserver(() => {
      if (seat.getAttribute(STATE_ATTR) !== 'collapsed') return
      collapsible.current = syncCollapsible(seat, collapsible.current)
      setPlaceholder(current => {
        const next = readPlaceholder(seat)
        return next === current ? current : next
      })
    })
    observer.observe(seat, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['data-placeholder'],
    })
    return () => { observer.disconnect() }
  }, [seat])

  // Keep the conversation above the soft keyboard even where the browser leaves
  // the layout viewport unchanged (iOS Safari). Shrinking the transcript
  // scrollport moves the composer and the messages above it together; the
  // scroll compensation preserves each item's distance from the bottom edge.
  // When the browser pans the visual viewport instead, the inset shrinks back
  // to zero in lockstep, and layout-viewport resizes (Android) are compensated
  // the same way.
  useEffect(() => {
    if (seat === null || collapsed) return
    const scrollport = seat.closest<HTMLElement>(SCROLL)
    const viewport = window.visualViewport
    if (scrollport === null) return
    let inset = 0
    let adjusting = false
    const distance = (): number => Math.max(
      0,
      scrollport.scrollHeight - scrollport.clientHeight - scrollport.scrollTop,
    )
    let anchor = distance()
    const track = (): void => {
      if (!adjusting) anchor = distance()
    }
    const place = (keep: number): void => {
      scrollport.scrollTop = Math.max(0, scrollport.scrollHeight - scrollport.clientHeight - keep)
      anchor = distance()
    }
    const apply = (next: number): void => {
      if (next === inset) return
      const keep = distance()
      inset = next
      if (next > 0) {
        scrollport.setAttribute(KEYBOARD_ATTR, '')
        scrollport.style.setProperty(KEYBOARD_INSET_VAR, `${next}px`)
      } else {
        scrollport.removeAttribute(KEYBOARD_ATTR)
        scrollport.style.removeProperty(KEYBOARD_INSET_VAR)
      }
      adjusting = true
      place(keep)
      adjusting = false
    }
    const sync = (): void => {
      const overlap = viewport === null
        ? 0
        : Math.max(0, Math.round(window.innerHeight - (viewport.offsetTop + viewport.height)))
      apply(overlap)
    }
    const observer = typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => { place(anchor) })
      : null
    observer?.observe(scrollport)
    scrollport.addEventListener('scroll', track, { passive: true })
    viewport?.addEventListener('resize', sync)
    viewport?.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
    sync()
    return () => {
      observer?.disconnect()
      scrollport.removeEventListener('scroll', track)
      viewport?.removeEventListener('resize', sync)
      viewport?.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      apply(0)
    }
  }, [seat, collapsed])

  if (seat === null) {
    return createElement('span', { hidden: true, ref: anchor })
  }

  const preview = createElement(
    Tooltip,
    {
      label: t('expand'),
      side: 'top',
      delayMs: 500,
      portal: true,
      children: createElement(
        'button',
        {
          type: 'button',
          className: 'dsh-mcc-preview',
          'aria-label': t('expand'),
          onClick: expand,
        },
        createElement(
          'span',
          { className: 'dsh-mcc-preview-field' },
          createElement('span', { className: 'dsh-mcc-preview-placeholder' }, placeholder),
          createElement(IconChevronUpOutlineMedium, { size: 14, className: 'dsh-mcc-preview-cue' }),
        ),
      ),
    },
  )

  const maskHost = seat.closest<HTMLElement>(SCROLL) ?? document.body

  return createElement(
    Fragment,
    null,
    createElement('span', { hidden: true, ref: anchor }),
    createPortal(preview, seat),
    collapsed
      ? null
      : createPortal(
        createElement('div', {
          className: 'dsh-mcc-mask',
          'aria-hidden': true,
          onClick: () => { if (shouldCollapseOnMaskClick(seat)) collapse() },
        }),
        maskHost,
      ),
  )
}
