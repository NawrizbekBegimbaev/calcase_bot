import crypto from 'node:crypto'

export type TgUser = {
  id: number
  first_name?: string
  last_name?: string
  username?: string
  language_code?: string
}

export type VerifyFailure =
  | 'no_bot_token'
  | 'no_init_data'
  | 'no_hash'
  | 'bad_signature'
  | 'expired'
  | 'no_user'

export type VerifyResult = { ok: true; user: TgUser } | { ok: false; reason: VerifyFailure }

function checkStringFrom(params: URLSearchParams, keys: string[]) {
  return keys
    .filter((k) => k !== 'hash')
    .sort()
    .map((k) => `${k}=${params.get(k)}`)
    .join('\n')
}

/**
 * Validates Telegram Mini App `initData` per
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * Telegram added a separate Ed25519 `signature` field for third-party validation.
 * Clients disagree on whether it belongs in the bot-token check string, so accept
 * either variant rather than betting on one.
 */
export function verifyInitDataDetailed(
  initData: string,
  maxAgeSec = 24 * 60 * 60,
): VerifyResult {
  const botToken = process.env.TELEGRAM_BOT_TOKEN
  if (!botToken) return { ok: false, reason: 'no_bot_token' }
  if (!initData) return { ok: false, reason: 'no_init_data' }

  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  if (!hash) return { ok: false, reason: 'no_hash' }

  const keys = [...params.keys()].filter((k) => k !== 'hash')
  const candidates = [checkStringFrom(params, keys)]
  if (keys.includes('signature')) {
    candidates.push(checkStringFrom(params, keys.filter((k) => k !== 'signature')))
  }

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest()
  const expected = Buffer.from(hash, 'hex')

  const matches = candidates.some((checkString) => {
    const computed = crypto.createHmac('sha256', secret).update(checkString).digest()
    return computed.length === expected.length && crypto.timingSafeEqual(computed, expected)
  })
  if (!matches) return { ok: false, reason: 'bad_signature' }

  const authDate = Number(params.get('auth_date') ?? 0)
  if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) {
    return { ok: false, reason: 'expired' }
  }

  try {
    const user = JSON.parse(params.get('user') ?? 'null') as TgUser | null
    if (!user || typeof user.id !== 'number') return { ok: false, reason: 'no_user' }
    return { ok: true, user }
  } catch {
    return { ok: false, reason: 'no_user' }
  }
}

export function verifyInitData(initData: string, maxAgeSec?: number): TgUser | null {
  const result = verifyInitDataDetailed(initData, maxAgeSec)
  return result.ok ? result.user : null
}

export async function callTelegram(method: string, body: unknown) {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) throw new Error('TELEGRAM_BOT_TOKEN is not set')
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return res.json()
}
