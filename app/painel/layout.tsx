import type { Metadata, Viewport } from "next"
import Script from "next/script"

export const metadata: Metadata = {
  title: "Painel Gerencial",
  description: "Painel Gerencial Mobile - Acompanhe vendas, tesouraria e pagamentos",
  manifest: "/manifest-painel.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Painel Gerencial",
  },
  icons: {
    apple: "/icons/painel-512x512.jpg",
  },
}

export const viewport: Viewport = {
  themeColor: "#10b981",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function PainelLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      {/* Força o manifest do Painel para sobrescrever o do Retaguarda */}
      <Script id="manifest-override" strategy="beforeInteractive">
        {`
          // Remove manifest do Retaguarda e adiciona o do Painel
          document.querySelectorAll('link[rel="manifest"]').forEach(el => el.remove());
          const link = document.createElement('link');
          link.rel = 'manifest';
          link.href = '/manifest-painel.json';
          document.head.appendChild(link);
        `}
      </Script>
      {children}
    </>
  )
}
