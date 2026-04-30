import type { Metadata, Viewport } from 'next'
import { Suspense } from 'react'
import { ManifestLink } from '@/components/painel/manifest-link'

// Forcar revalidacao a cada request
export const revalidate = 0
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Painel Gerencial',
  description: 'Painel de acompanhamento gerencial em tempo real',
  // NÃO usar manifest estático - será injetado dinamicamente pelo ManifestLink
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Painel',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'black-translucent',
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#1e3a5f',
}

export default function PainelMobileLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Suspense fallback={null}>
        <ManifestLink />
      </Suspense>
      {children}
    </>
  )
}
