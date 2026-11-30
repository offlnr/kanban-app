import { useTranslation } from 'react-i18next'
import { IconX } from './icons'

interface Props {
  onClose: () => void
}

export default function HelpModal({ onClose }: Props) {
  const { t } = useTranslation()
  const columns: string[] = t('help.columns_example', { returnObjects: true }) as string[]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-950/40 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-elevated border border-gray-200/80 dark:border-white/10 animate-scale-in w-full max-w-lg max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 bg-white dark:bg-gray-900 border-b border-gray-100 dark:border-white/10 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div className="flex items-center gap-2">
            <span className="text-xl">📋</span>
            <h2 className="font-semibold text-gray-900 dark:text-gray-100">{t('help.title')}</h2>
          </div>
          <button onClick={onClose} className="icon-btn-sm" aria-label="Close"><IconX size={16} /></button>
        </div>

        <div className="px-6 py-5 space-y-6">
          {[
            { titleKey: 'help.step1_title', content: (
              <>
                <p className="text-sm text-gray-600 dark:text-gray-400 ml-8">{t('help.step1_desc')}</p>
                <ul className="mt-2 ml-8 space-y-1.5 text-sm text-gray-600 dark:text-gray-400">
                  <li className="flex gap-2"><span className="text-indigo-500 dark:text-indigo-400 font-bold shrink-0">{t('help.step1_phase')}</span><span>{t('help.step1_phase_desc')}</span></li>
                  <li className="flex gap-2"><span className="text-indigo-500 dark:text-indigo-400 font-bold shrink-0">{t('help.step1_wp')}</span><span>{t('help.step1_wp_desc')}</span></li>
                </ul>
                <p className="mt-2 ml-8 text-xs text-gray-400 dark:text-gray-500">{t('help.step1_hint')}</p>
              </>
            )},
            { titleKey: 'help.step2_title', content: (
              <>
                <p className="text-sm text-gray-600 dark:text-gray-400 ml-8">{t('help.step2_desc')}</p>
                <div className="mt-2 ml-8 flex gap-2 flex-wrap">
                  {columns.map((s) => <span key={s} className="text-xs bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 px-2 py-1 rounded-lg">{s}</span>)}
                </div>
                <p className="mt-2 ml-8 text-xs text-gray-400 dark:text-gray-500">{t('help.step2_hint')}</p>
              </>
            )},
            { titleKey: 'help.step3_title', content: <p className="text-sm text-gray-600 dark:text-gray-400 ml-8">{t('help.step3_desc')}</p> },
            { titleKey: 'help.step4_title', content: <p className="text-sm text-gray-600 dark:text-gray-400 ml-8">{t('help.step4_desc')}</p> },
          ].map(({ titleKey, content }, i) => (
            <section key={titleKey}>
              <div className="flex items-center gap-2 mb-2">
                <span className="w-6 h-6 bg-gradient-to-b from-indigo-500 to-indigo-600 text-white shadow-glow text-xs font-bold rounded-full flex items-center justify-center shrink-0">{i + 1}</span>
                <h3 className="font-semibold text-gray-900 dark:text-gray-100">{t(titleKey)}</h3>
              </div>
              {content}
            </section>
          ))}

          <section className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4">
            <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">{t('help.tips_title')}</p>
            <ul className="space-y-1 text-sm text-gray-600 dark:text-gray-300">
              {['tip1','tip2','tip3','tip4'].map((k) => <li key={k}>• {t(`help.${k}`)}</li>)}
            </ul>
          </section>
        </div>

        <div className="px-6 pb-5">
          <button onClick={onClose} className="w-full bg-gradient-to-b from-indigo-500 to-indigo-600 hover:to-violet-600 shadow-glow text-white font-medium rounded-xl py-2.5 text-sm transition-colors">
            {t('help.got_it')}
          </button>
        </div>
      </div>
    </div>
  )
}
