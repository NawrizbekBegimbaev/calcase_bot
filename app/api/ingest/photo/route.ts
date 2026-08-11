import { userFromQuickToken } from '@/lib/auth'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/**
 * The photo branch of the compatible shortcut. Receipt recognition would need
 * server-side OCR, which this project deliberately does not have — so answer
 * honestly and let the shortcut surface the message.
 */
export async function POST(req: Request) {
  const user = await userFromQuickToken(req.headers.get('x-api-key')?.trim() ?? null)

  if (!user) {
    return Response.json({ status: 'rejected', code: 'authentication_error' })
  }

  return Response.json({
    status: 'rejected',
    code: 'photo_not_supported',
    message: 'Фото чеков пока не поддерживается — запишите текстом или голосом.',
  })
}
