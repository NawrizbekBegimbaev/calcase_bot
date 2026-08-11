# Calcase

Учёт расходов и доходов как Telegram Mini App. Быстрый ввод — через iOS Shortcut,
сообщение боту или сам Mini App.

Экраны: **Главная** (баланс, круговая диаграмма, разбивка по категориям),
**Записи** (лента, сгруппированная по дням), **Категории**, **Настройки**.

## Стек

- Next.js 16 (App Router) + React 19 + Tailwind v4
- Neon Postgres через Vercel Marketplace, Drizzle ORM
- Авторизация — подпись `initData` Telegram (HMAC-SHA256), без своих паролей

## Запуск

### 1. База

```bash
vercel link --project calcase
vercel integration add neon      # принять условия в браузере при первом запуске
vercel env pull .env.local --yes
npm run db:push                  # создаст таблицы
```

### 2. Бот

Создать бота в [@BotFather](https://t.me/BotFather) → `/newbot`, затем:

```bash
vercel env add TELEGRAM_BOT_TOKEN
vercel env add TELEGRAM_WEBHOOK_SECRET   # любая случайная строка
vercel env add NEXT_PUBLIC_APP_URL       # https://<домен деплоя>
vercel deploy --prod
vercel env pull .env.local --yes
npm run tg:setup                 # webhook + кнопка меню + команды
```

`tg:setup` перезапускать после каждой смены домена.

### 3. Локальная разработка

Mini App вне Telegram не отдаёт `initData`, поэтому для локалки есть обход:

```bash
echo 'DEV_TG_ID=123456789' >> .env.local   # любой ID, создаст отдельного пользователя
npm run dev
```

Обход работает только при `NODE_ENV !== 'production'`.

## Быстрый ввод

`POST /api/quick` — единственный эндпоинт, который не требует Telegram-сессии.
Авторизация — токен из **Настроек** (или команда `/token` боту).

```json
{ "token": "…", "amount": 11000, "note": "такси" }
```

Ответ:

```json
{ "ok": true, "message": "🚕 такси · −11 000 UZS", "transaction": { … } }
```

- `amount` можно не слать, если в `text` есть сумма: `{"text": "такси 11к"}`
- слово «доход» в описании создаёт запись о доходе
- категория подбирается по ключевым словам из таблицы `categories`
- после записи бот присылает подтверждение в чат

Сборка шортката описана прямо в **Настройках** приложения.

## Полезные команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | локальный запуск |
| `npm run db:push` | применить схему к Neon |
| `npm run db:studio` | Drizzle Studio |
| `npm run tg:setup` | webhook, menu button, команды бота |
| `npm run typecheck` | `tsc --noEmit` |

## Схема

`users` → `accounts` (счета) → `transactions`; `categories` привязаны к пользователю
и содержат `keywords` для автоподстановки. Удаление категории не трогает историю —
у транзакции просто обнуляется ссылка.
