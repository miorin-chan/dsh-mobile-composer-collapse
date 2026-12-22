import { byLabel, bySel, chatNode, fixtureText, sendDraft, type Pilot } from '@miorin/dsh-plugin-shots'

const preview = bySel('.dsh-mcc-preview')

export default {
  viewport: { width: 390, height: 600, mobile: true, deviceScaleFactor: 2 },
  locales: ['zh', 'en'],
  scenes: [{
    id: 'main',
    async capture(page, { locale, pick }) {
      const { prompt, reply } = fixtureText(locale)
      if (!await page.eval(`Boolean(${chatNode(reply)})`)) {
        await sendDraft(page, prompt)
        await page.waitFor(`Boolean(${chatNode(reply)}) && !(${byLabel(pick('停止', 'Stop'))})`)
        await page.eval('document.activeElement instanceof HTMLElement && document.activeElement.blur()')
      }
      const witness = await page.waitFor(`(() => {
        const bar = ${preview}
        const box = bar?.getBoundingClientRect()
        if (!box || box.height > 48 || box.bottom > innerHeight) return false
        return { label: bar.getAttribute('aria-label'), placeholder: bar.querySelector('.dsh-mcc-preview-placeholder')?.innerText.trim() }
      })()`)
      return { finder: 'document.documentElement', padding: 0, witness }
    },
  }],
} satisfies Pilot
