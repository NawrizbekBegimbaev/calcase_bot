import { userFromQuickToken } from '@/lib/auth'
import { CopyField } from '@/components/copy-field'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * Since iOS 15 there is no way to import an unsigned shortcut — Apple only trusts
 * shortcuts signed at iCloud publish time. So this page either points at the
 * published iCloud build or explains how to assemble it by hand.
 */
export default async function ShortcutPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const token = typeof params.token === 'string' ? params.token : null
  const user = await userFromQuickToken(token)

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-6 py-16 text-center">
        <h1 className="text-[20px] font-semibold">Ссылка недействительна</h1>
        <p className="text-muted mt-2 text-[15px]">
          Отправьте боту команду <code>/shortcut</code>, чтобы получить свежую ссылку.
        </p>
      </main>
    )
  }

  const base = process.env.NEXT_PUBLIC_APP_URL ?? ''
  const icloud = process.env.SHORTCUT_ICLOUD_URL
  const icloudVoice = process.env.SHORTCUT_ICLOUD_URL_VOICE

  return (
    <main className="mx-auto max-w-md px-6 py-12">
      <h1 className="text-[22px] font-semibold">Быстрая команда Calcase</h1>

      {icloud ? (
        <>
          <p className="text-muted mt-2 text-[15px] leading-relaxed">
            Установите команду и вставьте свой токен, когда она его попросит.
          </p>
          <a
            href={icloud}
            className="bg-accent text-accent-fg mt-6 block rounded-xl px-4 py-4 text-center text-[16px] font-semibold"
          >
            ⌨️ Установить — ввод текстом
          </a>
          {icloudVoice && (
            <a
              href={icloudVoice}
              className="bg-surface-2 text-fg mt-2 block rounded-xl px-4 py-4 text-center text-[16px] font-semibold"
            >
              🎙 Установить — ввод голосом
            </a>
          )}
          <div className="mt-6">
            <CopyField label="Ваш токен" value={user.quickToken} secret />
          </div>
          <p className="text-muted mt-4 text-[13px] leading-relaxed">
            После установки повесьте команду на экран «Домой», в виджет или на{' '}
            <b className="text-fg">Постукивание сзади</b> — тогда запись будет в одно
            движение.
          </p>
        </>
      ) : (
        <>
          <p className="text-muted mt-2 text-[15px] leading-relaxed">
            Готовой ссылки пока нет — соберите команду один раз вручную, это пять действий.
            Начиная с iOS 15 Apple принимает только команды, подписанные при публикации в
            iCloud, поэтому скачать готовый файл нельзя.
          </p>

          <div className="mt-6 space-y-3">
            <CopyField label="Ваш токен" value={user.quickToken} secret />
            <CopyField label="Адрес запроса" value={`${base}/api/quick`} />
          </div>

          <ol className="mt-8 list-decimal space-y-4 pl-5 text-[14px] leading-relaxed">
            <li>
              <b>Текст</b> — вставьте сюда токен. Он будет храниться прямо в команде.
            </li>
            <li>
              <b>Запросить ввод</b> — тип «Текст», вопрос «Что и сколько?». Для голосового
              варианта вместо этого возьмите <b>Надиктовать текст</b>.
            </li>
            <li>
              <b>Получить содержимое URL</b> — адрес выше, метод <code>POST</code>, тело{' '}
              <code>JSON</code>, два поля:
              <ul className="text-muted mt-1 list-disc space-y-0.5 pl-5">
                <li>
                  <code>token</code> → результат шага 1
                </li>
                <li>
                  <code>text</code> → «Указанный текст» из шага 2
                </li>
              </ul>
            </li>
            <li>
              <b>Значение для ключа</b> — ключ <code>message</code>.
            </li>
            <li>
              <b>Показать уведомление</b> — тело: результат шага 4.
            </li>
          </ol>

          <p className="text-muted mt-6 text-[13px] leading-relaxed">
            Чтобы раздать команду другим: перед публикацией сотрите свой токен из первого
            действия, затем ⋯ → «Поделиться» → «Скопировать ссылку iCloud».
          </p>
        </>
      )}
    </main>
  )
}
