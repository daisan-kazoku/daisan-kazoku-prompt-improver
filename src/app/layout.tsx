import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Data Swipe',
  description: 'Built with Next.js and Supabase',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  )
}
