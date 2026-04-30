export const metadata = {
  title: "PDV Mobile",
  description: "Ponto de Venda Mobile",
}

export default function PDVMobileLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="min-h-screen bg-background">
      {children}
    </div>
  )
}
