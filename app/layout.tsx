import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import StoreProvider from '@/components/StoreProvider'
import './globals.css'

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] })
const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

export const metadata: Metadata = {
  title: 'VinFast AI Assistant',
  description:
    'Intelligent EV assistant powered by multi-model AI — GPT, Claude, Gemini & local Qwen3',
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="h-full overflow-hidden bg-slate-900 text-slate-100 antialiased">
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  )
}
