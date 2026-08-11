'use client'

import Link from 'next/link'
import { useMemo } from 'react'
import { CopyField } from '@/components/copy-field'
import { useApp } from '@/components/tg-provider'
import { Card, Empty, Spinner } from '@/components/ui'

export default function QuickSetupPage() {
  const { state, loading, error, haptic } = useApp()

  // Shortcuts is Apple-only; everyone else gets the bot instructions instead.
  const isApple = useMemo(() => {
    if (typeof navigator === 'undefined') return true
    return /iPhone|iPad|iPod|Macintosh/i.test(navigator.userAgent)
  }, [])

  if (loading) return <Spinner />
  if (error || !state) {
    return (
      <div className="px-4 pt-10">
        <Empty title="Не удалось загрузить" hint={error ?? undefined} />
      </div>
    )
  }

  const { shortcutUrl, videoUrl } = state.install

  return (
    <div className="px-4 pt-4 pb-10">
      <header className="mb-4 flex items-center gap-3">
        <Link href="/settings" className="text-accent text-[15px]" onClick={() => haptic('light')}>
          ‹ Назад
        </Link>
        <h1 className="text-[17px] font-semibold">Быстрый ввод</h1>
      </header>

      <Card className="p-5">
        <p className="text-[15px] leading-relaxed">
          Записывай траты, не открывая приложение: одно касание — сумма — готово.
        </p>
        <p className="text-muted mt-2 text-[14px] leading-relaxed">
          Подтверждение придёт сюда, в чат с ботом.
        </p>
      </Card>

      {videoUrl && (
        <video
          src={videoUrl}
          controls
          playsInline
          preload="metadata"
          className="mt-3 w-full rounded-2xl"
        />
      )}

      {isApple ? (
        <>
          <Step n={1} title="Установить команду">
            {shortcutUrl ? (
              <>
                <a
                  href={shortcutUrl}
                  onClick={() => haptic('medium')}
                  className="bg-accent text-accent-fg mt-2 block rounded-xl px-4 py-3.5 text-center text-[15px] font-semibold"
                >
                  📲 Установить «Calcase»
                </a>
                <p className="text-muted mt-2 text-[13px] leading-relaxed">
                  Откроется приложение «Быстрые команды» — пролистай вниз и нажми «Добавить
                  быструю команду».
                </p>
              </>
            ) : (
              <p className="text-muted text-[13px]">
                Ссылка на команду пока не настроена. Напиши боту — запишем трату текстом.
              </p>
            )}
          </Step>

          <Step n={2} title="Вставить токен">
            <p className="text-muted mb-2 text-[13px] leading-relaxed">
              При установке команда попросит ключ. Скопируй и вставь этот — он привязывает
              записи к твоему аккаунту.
            </p>
            <CopyField label="Твой токен" value={state.user.quickToken} secret />
          </Step>

          <Step n={3} title="Повесить под руку">
            <ul className="text-muted list-disc space-y-1.5 pl-4 text-[13px] leading-relaxed">
              <li>
                <b className="text-fg">На экран «Домой»</b> — в «Быстрых командах» ⋯ →
                «Поделиться» → «На экран „Домой“»
              </li>
              <li>
                <b className="text-fg">Постукивание сзади</b> — Настройки → Универсальный
                доступ → Касание → Постукивание сзади → выбери «Calcase». Запись двойным
                стуком по крышке.
              </li>
              <li>
                <b className="text-fg">Кнопка «Действие»</b> — если iPhone 15 Pro и новее
              </li>
            </ul>
          </Step>

          <Step n={4} title="Проверить">
            <p className="text-muted text-[13px] leading-relaxed">
              Запусти команду, выбери «Текст», введи сумму <b className="text-fg">11000</b> и
              описание <b className="text-fg">такси</b>. На экране ничего не появится — это
              нормально. Карточка придёт в чат с ботом.
            </p>
          </Step>
        </>
      ) : (
        <Card className="mt-3 p-5">
          <p className="text-[15px] font-semibold">У тебя не iPhone</p>
          <p className="text-muted mt-2 text-[14px] leading-relaxed">
            «Быстрые команды» — приложение Apple, на Android его нет. Но способ не медленнее:
            напиши боту прямо в чат
          </p>
          <code className="bg-surface-2 mt-3 block rounded-lg px-3 py-2 text-[14px]">
            такси 11000
          </code>
          <p className="text-muted mt-2 text-[13px] leading-relaxed">
            Категория подставится сама. Слово «доход» в тексте создаёт запись о доходе.
          </p>
        </Card>
      )}

      <Card className="mt-3 p-5">
        <p className="text-[15px] font-semibold">Что можно писать</p>
        <ul className="text-muted mt-2 space-y-1 text-[13px] leading-relaxed">
          <li>
            <code>такси 11000</code> — сумма и описание одной строкой
          </li>
          <li>
            <code>обед 42к</code> — «к» и «тыс» превращаются в тысячи
          </li>
          <li>
            <code>зарплата 5 000 000</code> — распознаётся как доход
          </li>
        </ul>
      </Card>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <Card className="mt-3 p-5">
      <div className="mb-2 flex items-center gap-2.5">
        <span className="bg-accent text-accent-fg flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[13px] font-bold">
          {n}
        </span>
        <h2 className="text-[15px] font-semibold">{title}</h2>
      </div>
      {children}
    </Card>
  )
}
