import assert from 'node:assert/strict'
import { test } from 'node:test'

/** Capture the module registration the browser module loader would receive. */
let registration
globalThis.window = {
  __ModuleLoader__: {
    load(entry) {
      registration = entry
    },
  },
}
await import('../client.js')

assert.equal(registration.id, '@miorin/dsh-mobile-composer-collapse')
const plugin = registration.factory((id) => {
  if (id === 'react') {
    return {
      Fragment: Symbol('Fragment'),
      createElement: () => null,
      useEffect() {},
      useLayoutEffect() {},
      useRef: () => ({ current: null }),
      useState: () => [null, () => {}],
    }
  }
  if (id === 'react-dom') return { createPortal: () => null }
  if (id === '@deepseek-ai/dsh-client-ui-primitives') {
    return { IconChevronUpOutlineMedium: () => null, Tooltip: () => null }
  }
  throw new Error(`unexpected module import: ${id}`)
})

/** A minimal host: recorded effects, a locale service, slots, and a style target. */
function fakeContext() {
  const effects = []
  const registered = new Map()
  const slots = new Map()
  const styles = []
  let styleRemoved = false
  globalThis.document = {
    createElement(tag) {
      return {
        tag,
        dataset: {},
        textContent: '',
        remove() {
          styleRemoved = true
        },
      }
    },
    head: {
      appendChild(element) {
        styles.push(element)
      },
    },
  }
  const ctx = {
    effect(install, label) {
      const dispose = install()
      effects.push({ label, dispose })
      return dispose
    },
    locale: {
      register(namespace, labels) {
        registered.set(namespace, labels)
        return () => {
          registered.delete(namespace)
        }
      },
    },
    slots: {
      inject(name, install) {
        const dispose = install()
        return () => { dispose?.() }
      },
      register(options, component) {
        slots.set(options.name, { options, component })
        return () => { slots.delete(options.name) }
      },
    },
  }
  return { ctx, effects, registered, slots, styles, styleRemoved: () => styleRemoved }
}

test('declares the services it injects', () => {
  assert.ok(Array.isArray(plugin.inject), 'inject must be an array')
  assert.ok(plugin.inject.includes('locale'), 'the plugin registers locale labels')
  assert.ok(plugin.inject.includes('slots'), 'the plugin registers a composer slot entry')
})

test('registers locale labels, styles, and the composer dock, then releases them', () => {
  const { ctx, effects, registered, slots, styles, styleRemoved } = fakeContext()
  plugin.apply(ctx)

  assert.equal(effects.length, 3, 'apply registers locale, styles, and the slot')
  assert.ok(registered.has('dsh-mobile-composer-collapse'), 'locale labels are registered under the plugin id')
  assert.equal(Object.keys(registered.get('dsh-mobile-composer-collapse')).length, 8, 'every locale has labels')
  assert.equal(styles.length, 1, 'one plugin stylesheet is mounted')
  assert.match(styles[0].textContent, /data-dsh-mcc-state/, 'the stylesheet targets the collapse state')
  assert.match(styles[0].textContent, /data-dsh-mcc-collapsible/, 'the stylesheet collapses only the marked blocks')
  assert.match(styles[0].textContent, /dsh-mcc-preview/, 'the stylesheet styles the flat input preview')
  assert.match(styles[0].textContent, /data-dsh-mcc-keyboard/, 'the stylesheet shrinks the transcript above the keyboard')
  assert.match(styles[0].textContent, /transition:/, 'the stylesheet carries transitions')
  assert.equal(registered.get('dsh-mobile-composer-collapse').zh.expand, '展开输入框')
  assert.deepEqual(slots.get('conversation.composer.dock')?.options, {
    name: 'conversation.composer.dock',
    id: 'dsh-mobile-composer-collapse',
    order: 40,
    locale: 'dsh-mobile-composer-collapse',
  })

  for (const effect of effects) effect.dispose()
  assert.equal(registered.has('dsh-mobile-composer-collapse'), false, 'disposing removes the locale namespace')
  assert.equal(slots.has('conversation.composer.dock'), false, 'disposing removes the slot entry')
  assert.equal(styleRemoved(), true, 'disposing removes the stylesheet')
})

test('expanded interactions collapse normally, yet keep composer open during voice activity', () => {
  class FakeElement {
    constructor(opts = {}) {
      this.matchesVoice = Boolean(opts.voice)
      this.matchesOverlay = Boolean(opts.overlay)
      this.matchesNonCollapsing = Boolean(opts.nonCollapsing)
      this.containsTarget = Boolean(opts.contains)
    }
    querySelector(selector) {
      if (selector === '[data-voice-activity]') return this.matchesVoice ? this : null
      return null
    }
    closest(selector) {
      if (selector.includes('[role="dialog"]') && this.matchesOverlay) return this
      if (selector.includes('[data-composer-card]') && this.matchesNonCollapsing) return this
      return null
    }
    contains(target) {
      return this.containsTarget || target === this
    }
    addEventListener(type, fn) { this.listeners.set(type, fn) }
    removeEventListener(type, fn) { if (this.listeners.get(type) === fn) this.listeners.delete(type) }
    listeners = new Map()
  }

  const prevElement = globalThis.Element
  globalThis.Element = FakeElement
  try {
    const docListeners = new Map()
    const doc = {
      addEventListener(type, fn, capture) { docListeners.set(`${type}:${capture}`, fn) },
      removeEventListener(type, fn, capture) {
        if (docListeners.get(`${type}:${capture}`) === fn) docListeners.delete(`${type}:${capture}`)
      },
    }
    const makeEvent = (extra = {}) => ({
      prevented: false,
      stopped: false,
      defaultPrevented: false,
      preventDefault() { this.prevented = true; this.defaultPrevented = true },
      stopPropagation() { this.stopped = true },
      ...extra,
    })

    const seat = new FakeElement({ voice: false })
    let collapsed = 0
    const dispose = plugin.__test.bindExpandedInteractions(seat, doc, () => { collapsed += 1 }, () => false)
    const onClick = docListeners.get('click:true')
    const onKeyDown = seat.listeners.get('keydown')

    assert.equal(plugin.__test.shouldCollapseOnMaskClick(seat), true)
    const escNormal = makeEvent({ key: 'Escape' })
    onKeyDown(escNormal)
    assert.equal(escNormal.prevented, true)
    assert.equal(escNormal.stopped, true)
    assert.equal(collapsed, 1)

    const outsideNormal = makeEvent({ target: new FakeElement() })
    onClick(outsideNormal)
    assert.equal(outsideNormal.prevented, true)
    assert.equal(outsideNormal.stopped, true)
    assert.equal(collapsed, 2)

    seat.matchesVoice = true
    assert.equal(plugin.__test.shouldCollapseOnMaskClick(seat), false)

    const escVoice = makeEvent({ key: 'Escape' })
    onKeyDown(escVoice)
    assert.equal(escVoice.prevented, false, 'voice controls receive Escape while active')
    assert.equal(escVoice.stopped, false, 'Escape propagates to document-level voice listeners')
    assert.equal(collapsed, 2)

    const outsideVoice = makeEvent({ target: new FakeElement() })
    onClick(outsideVoice)
    assert.equal(outsideVoice.prevented, true, 'outside click is swallowed behind active voice row')
    assert.equal(outsideVoice.stopped, true, 'outside click does not trigger background controls')
    assert.equal(collapsed, 2)

    const overlayClick = makeEvent({ target: new FakeElement({ overlay: true }) })
    onClick(overlayClick)
    assert.equal(overlayClick.prevented, false)
    assert.equal(overlayClick.stopped, false)
    assert.equal(collapsed, 2)

    seat.matchesVoice = false
    assert.equal(plugin.__test.shouldCollapseOnMaskClick(seat), true)
    dispose()
    assert.equal(docListeners.size, 0)
    assert.equal(seat.listeners.size, 0)
  } finally {
    if (prevElement === undefined) delete globalThis.Element
    else globalThis.Element = prevElement
  }
})
