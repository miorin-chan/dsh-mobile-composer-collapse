/**
 * Collapse the active conversation's composer into the native add-button
 * footprint and expand it again behind a transparent mask.
 *
 * The composer stays mounted while collapsed, so the draft, attachments, and
 * editor runtime survive. Only the visible layout and interactions are hidden,
 * and the host's own `data-composer-*` markers plus theme tokens are used.
 */
import { IconPlusOutlineMedium, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { createElement, Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { NS } from './locale.js'
import { TRANSITION_MS } from './styles.js'

type Props = PropsLocale<typeof NS> & { sessionId?: string }

const SEAT = '[data-composer-seat]'
const CARD = '[data-composer-card]'
const STACK_ATTR = 'data-dsh-mcc-stack'
const CLIP_ATTR = 'data-dsh-mcc-clip'
const STATE_ATTR = 'data-dsh-mcc-state'
const BOTTOM_VAR = '--dsh-mcc-bottom'
const STACK_HEIGHT_VAR = '--dsh-mcc-stack-height'
const SCROLL = '[data-conversation-scroll]'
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

/** The composer stack's natural height, including content clipped while collapsed. */
function measureStackHeight(stack: HTMLElement): number {
  const rect = stack.getBoundingClientRect().height
  return Math.max(Math.round(rect), stack.scrollHeight)
}

/** Menus, popups, and modal dialogs own the next click or Escape before the composer collapses. */
function hasOpenPopup(): boolean {
  return [...document.querySelectorAll('[role="menu"], [role="listbox"], [role="dialog"][aria-modal="true"]')]
    .some(element => element.getClientRects().length > 0 && window.getComputedStyle(element).visibility !== 'hidden')
}

export function ComposerCollapse({ sessionId, t }: Props) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [seat, setSeat] = useState<HTMLElement | null>(null)
  const [collapsed, setCollapsed] = useState(true)
  const timer = useRef<number | null>(null)
  const lastHeight = useRef<number | null>(null)
  const stackRef = useRef<HTMLElement | null>(null)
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
    const stack = stackRef.current
    if (stack !== null) {
      const height = measureStackHeight(stack)
      if (height > 0) {
        lastHeight.current = height
        seat.style.setProperty(STACK_HEIGHT_VAR, `${height}px`)
      }
    }
    // Establish the expanded+clip max-height before switching to the zero target.
    seat.setAttribute(CLIP_ATTR, '')
    if (stack !== null) void stack.getBoundingClientRect()
    const focused = document.activeElement
    if (focused instanceof HTMLElement && seat.contains(focused)) {
      pendingFocus.current = true
      if (card?.contains(focused)) focused.blur()
    }
    seat.style.removeProperty('bottom')
    setCollapsed(true)
  }

  const expand = (): void => {
    if (!collapsed || seat === null) return
    stopTimer()
    const stack = stackRef.current
    const measured = stack === null ? 0 : measureStackHeight(stack)
    const height = measured > 0 ? measured : lastHeight.current
    if (height !== null && height > 0) seat.style.setProperty(STACK_HEIGHT_VAR, `${height}px`)
    // Reveal the card before moving focus so the click's user activation reaches the editor.
    seat.setAttribute(CLIP_ATTR, '')
    seat.setAttribute(STATE_ATTR, 'expanded')
    setCollapsed(false)
    const input = seat.querySelector<HTMLElement>('[data-composer-input]')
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
    stackRef.current = stack

    const bottom = measureBottom(foundSeat, card)
    if (bottom !== null) foundSeat.style.setProperty(BOTTOM_VAR, `${bottom}px`)
    if (stack !== null) {
      const height = measureStackHeight(stack)
      if (height > 0) {
        lastHeight.current = height
        foundSeat.style.setProperty(STACK_HEIGHT_VAR, `${height}px`)
      }
    }

    foundSeat.setAttribute(CLIP_ATTR, '')
    foundSeat.setAttribute(STATE_ATTR, 'collapsed')
    setSeat(foundSeat)

    return () => {
      stopTimer()
      stack?.removeAttribute(STACK_ATTR)
      stackRef.current = null
      foundSeat.removeAttribute(CLIP_ATTR)
      foundSeat.removeAttribute(STATE_ATTR)
      foundSeat.style.removeProperty('bottom')
      foundSeat.style.removeProperty(BOTTOM_VAR)
      foundSeat.style.removeProperty(STACK_HEIGHT_VAR)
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
          if (seat.isConnected) seat.querySelector<HTMLElement>('.dsh-mcc-button')?.focus()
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
    const onDocumentClick = (event: MouseEvent): void => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest(OVERLAY) !== null) return
      if (hasOpenPopup()) return
      if (seat.contains(target) && target.closest(NON_COLLAPSING) !== null) return
      event.preventDefault()
      event.stopPropagation()
      collapse()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (hasOpenPopup()) return
      event.preventDefault()
      event.stopPropagation()
      collapse()
    }
    document.addEventListener('click', onDocumentClick, true)
    seat.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('click', onDocumentClick, true)
      seat.removeEventListener('keydown', onKeyDown)
    }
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

  // Keep the composer above the soft keyboard even where the browser leaves the
  // layout viewport unchanged (iOS Safari): track the visual viewport's uncovered
  // bottom and lift the sticky seat by exactly that amount. When the browser pans
  // the visual viewport instead, the offset shrinks back to zero in lockstep.
  useEffect(() => {
    if (seat === null || collapsed) return
    const viewport = window.visualViewport
    if (viewport === null) return
    let previous = ''
    const sync = (): void => {
      const overlap = Math.max(0, Math.round(window.innerHeight - (viewport.offsetTop + viewport.height)))
      const next = overlap > 0 ? `${overlap}px` : ''
      if (next === previous) return
      previous = next
      if (next === '') seat.style.removeProperty('bottom')
      else seat.style.bottom = next
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    window.addEventListener('resize', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
      window.removeEventListener('resize', sync)
      seat.style.removeProperty('bottom')
    }
  }, [seat, collapsed])

  if (seat === null) {
    return createElement('span', { hidden: true, ref: anchor })
  }

  const button = createElement(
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
          className: 'dsh-mcc-button',
          'aria-label': t('expand'),
          onClick: expand,
        },
        createElement(
          'span',
          { className: 'dsh-mcc-button-face' },
          createElement(IconPlusOutlineMedium, { size: 14 }),
        ),
      ),
    },
  )

  const maskHost = seat.closest<HTMLElement>(SCROLL) ?? document.body

  return createElement(
    Fragment,
    null,
    createElement('span', { hidden: true, ref: anchor }),
    createPortal(button, seat),
    collapsed
      ? null
      : createPortal(
        createElement('div', {
          className: 'dsh-mcc-mask',
          'aria-hidden': true,
          onClick: collapse,
        }),
        maskHost,
      ),
  )
}
