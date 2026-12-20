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
