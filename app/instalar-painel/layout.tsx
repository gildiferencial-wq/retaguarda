import type { Metadata, Viewport } from 'next'

export const metadata: Metadata = {
  title: 'Instalar Painel Gerencial',
  description: 'Instale o Painel Gerencial no seu celular',
  // SEM manifest - esta página é apenas para instruir a instalação
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#1e3a5f',
}

export default function InstalarPainelLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return children
}
