/**
 * Collapse the active conversation's composer into the native add-button
 * footprint and expand it again behind a transparent mask.
 *
 * The composer stays mounted while collapsed, so the draft, attachments, and
 * editor runtime survive. Only the visible layout and interactions are hidden,
 * and the host's own `data-composer-*` markers plus theme tokens are used.
 */
import { IconPlusOutlineMedium } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { createElement, Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { NS } from './locale.js'
import { TRANSITION_MS } from './styles.js'

type Props = PropsLocale<typeof NS> & { sessionId?: string }

const SEAT = '[data-composer-seat]'
const CARD = '[data-composer-card]'
const STACK = '[data-dsh-mcc-stack]'
const SHELL_ATTR = 'data-dsh-mcc-shell'
const STACK_ATTR = 'data-dsh-mcc-stack'
const CLIP_ATTR = 'data-dsh-mcc-clip'
const STATE_ATTR = 'data-dsh-mcc-state'
const BOTTOM_VAR = '--dsh-mcc-bottom'
const STACK_HEIGHT_VAR = '--dsh-mcc-stack-height'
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

export function ComposerCollapse({ sessionId, t }: Props) {
  const anchor = useRef<HTMLSpanElement>(null)
  const [seat, setSeat] = useState<HTMLElement | null>(null)
  const [collapsed, setCollapsed] = useState(true)
  const timer = useRef<number | null>(null)
  const lastHeight = useRef<number | null>(null)
  const stackRef = useRef<HTMLElement | null>(null)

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
    if (focused instanceof HTMLElement && card?.contains(focused)) focused.blur()
    setCollapsed(true)
  }

  const expand = (): void => {
    if (!collapsed || seat === null) return
    stopTimer()
    const stack = stackRef.current
    const measured = stack === null ? 0 : measureStackHeight(stack)
    const height = measured > 0 ? measured : lastHeight.current
    if (height !== null && height > 0) seat.style.setProperty(STACK_HEIGHT_VAR, `${height}px`)
    setCollapsed(false)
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

    // Mark the thin wrappers between the card and the seat so empty composer
    // padding falls through to the mask, while the card and dock stay interactive.
    const shells: HTMLElement[] = []
    let stack: HTMLElement | null = null
    for (let node = card.parentElement; node !== null && node !== foundSeat; node = node.parentElement) {
      if (!(node instanceof HTMLElement)) break
      node.setAttribute(SHELL_ATTR, '')
      shells.push(node)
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
      for (const shell of shells) shell.removeAttribute(SHELL_ATTR)
      stack?.removeAttribute(STACK_ATTR)
      stackRef.current = null
      foundSeat.removeAttribute(CLIP_ATTR)
      foundSeat.removeAttribute(STATE_ATTR)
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
    const onSeatClick = (event: MouseEvent): void => {
      if (event.target === seat) collapse()
    }
    seat.addEventListener('click', onSeatClick)
    return () => { seat.removeEventListener('click', onSeatClick) }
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

  if (seat === null) {
    return createElement('span', { hidden: true, ref: anchor })
  }

  const button = createElement(
    'button',
    {
      type: 'button',
      className: 'dsh-mcc-button',
      'aria-label': t('expand'),
      onClick: expand,
    },
    createElement(IconPlusOutlineMedium, { size: 14 }),
  )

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
        document.body,
      ),
  )
}
