/**
 * Registers the webhook, the "open app" menu button and the command list.
 * Run after every deploy that changes NEXT_PUBLIC_APP_URL:
 *   npm run tg:setup
 */
export {}

const token = process.env.TELEGRAM_BOT_TOKEN
const appUrl = process.env.NEXT_PUBLIC_APP_URL
const secret = process.env.TELEGRAM_WEBHOOK_SECRET

if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not set')
if (!appUrl) throw new Error('NEXT_PUBLIC_APP_URL is not set')

async function call(method: string, body: unknown) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  const json = (await res.json()) as { ok: boolean; description?: string }
  if (!json.ok) throw new Error(`${method}: ${json.description}`)
  console.log(`✓ ${method}`)
}

await call('setWebhook', {
  url: `${appUrl}/api/telegram/webhook`,
  secret_token: secret || undefined,
  allowed_updates: ['message', 'callback_query'],
  drop_pending_updates: true,
})

await call('setChatMenuButton', {
  menu_button: { type: 'web_app', text: 'Calcase', web_app: { url: appUrl } },
})

await call('setMyCommands', {
  commands: [
    { command: 'start', description: 'Открыть приложение' },
    { command: 'shortcut', description: 'Скачать быструю команду для iPhone' },
    { command: 'token', description: 'Токен для быстрого ввода' },
  ],
})

console.log(`\nГотово. Mini App: ${appUrl}`)
