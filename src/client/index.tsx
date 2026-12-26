/**
 * Browser half of `dsh-mobile-composer-collapse`.
 *
 * Collapses the active main conversation's composer into the native add-button
 * footprint and expands it behind a transparent mask. The plugin has no mobile
 * check: enabling this bundle is the only condition.
 *
 * The DSH composer has no public slot for changing its shell's layout, so the
 * component uses the host's stable `data-composer-*` hooks and public theme
 * tokens. It stays fail-safe: when the main composer is absent, nothing is
 * rendered or attached.
 */
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-slots'
import { bindExpandedInteractions, ComposerCollapse, shouldCollapseOnMaskClick } from './composer-collapse.js'
import { LABELS, NS } from './locale.js'
import { STYLES } from './styles.js'

const SLOT = 'conversation.composer.dock'

export const inject = ['locale', 'slots']
export const __test = { bindExpandedInteractions, shouldCollapseOnMaskClick }

export function apply(ctx: Context): void {
  ctx.effect(() => ctx.locale.register(NS, LABELS), `${NS}: locale`)

  ctx.effect(() => {
    const style = document.createElement('style')
    style.dataset.plugin = NS
    style.textContent = STYLES
    document.head.appendChild(style)
    return () => { style.remove() }
  }, `${NS}: styles`)

  ctx.effect(() => ctx.slots.inject(SLOT, () => ctx.slots.register({
    name: SLOT,
    id: NS,
    order: 40,
    locale: NS,
  }, ComposerCollapse)), `${NS}: composer dock`)
}
