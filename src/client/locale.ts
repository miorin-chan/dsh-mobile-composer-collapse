import type {} from '@deepseek-ai/dsh-client-ui-slots'

export const NS = 'dsh-mobile-composer-collapse'

export const LABELS = {
  en: { expand: 'Expand message field' },
  zh: { expand: '展开输入框' },
  ja: { expand: '入力欄を展開' },
  de: { expand: 'Eingabefeld ausklappen' },
  es: { expand: 'Expandir el campo de mensaje' },
  fr: { expand: 'Déployer le champ de message' },
  pt: { expand: 'Expandir o campo de mensagem' },
  ru: { expand: 'Развернуть поле ввода' },
} as const

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    [NS]: keyof typeof LABELS.en
  }
}
