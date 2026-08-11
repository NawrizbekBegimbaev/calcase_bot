import type { Metadata, Viewport } from 'next'
import Script from 'next/script'
import { Geist } from 'next/font/google'
import './globals.css'
import { TelegramProvider } from '@/components/tg-provider'
import { TabBar } from '@/components/tab-bar'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin', 'cyrillic'] })

export const metadata: Metadata = {
  title: 'Calcase',
  description: 'Быстрый учёт расходов и доходов',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ru" className={`${geistSans.variable} h-full antialiased`}>
      <body className="bg-bg text-fg min-h-full">
        {/* Must load before hydration so window.Telegram is available on mount. */}
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        <TelegramProvider>
          <div className="mx-auto flex min-h-dvh w-full max-w-lg flex-col">
            <main className="flex-1 pb-28">{children}</main>
            <TabBar />
          </div>
        </TelegramProvider>
      </body>
    </html>
  )
}
