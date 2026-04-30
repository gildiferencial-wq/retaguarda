"use client"
// Pagina principal do modulo de notas fiscais
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { 
  Truck, 
  FileText, 
  Send, 
  ArrowLeft,
  Printer,
  Settings
} from "lucide-react"

const modulos = [
  {
    titulo: "Romaneio",
    descricao: "Monte cargas e organize entregas",
    icone: Truck,
    rota: "/notas-fiscais/romaneio",
    cor: "bg-blue-500"
  },
  {
    titulo: "Manutencao de Romaneios",
    descricao: "Gerencie e ajuste romaneios existentes",
    icone: Settings,
    rota: "/notas-fiscais/romaneio/manutencao",
    cor: "bg-purple-500"
  },
  {
    titulo: "Manutencao de NF",
    descricao: "Gerencie notas fiscais eletronicas",
    icone: FileText,
    rota: "/notas-fiscais/manutencao",
    cor: "bg-green-500"
  },
  {
    titulo: "Emitir NF-e",
    descricao: "Emita novas notas fiscais",
    icone: Send,
    rota: "/fiscal/emitir",
    cor: "bg-orange-500"
  },
  {
    titulo: "Etiquetas",
    descricao: "Imprima etiquetas de produtos e entregas",
    icone: Printer,
    rota: "/notas-fiscais/romaneio/etiquetas",
    cor: "bg-pink-500"
  }
]

export default function NotasFiscaisPage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <header className="sticky top-0 z-10 bg-white dark:bg-gray-800 border-b shadow-sm">
        <div className="container mx-auto px-4 py-3 flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Notas Fiscais</h1>
            <p className="text-sm text-muted-foreground">Gestao de documentos fiscais e entregas</p>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {modulos.map((modulo) => {
            const Icon = modulo.icone
            return (
              <Link key={modulo.rota} href={modulo.rota}>
                <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <div className={`p-3 rounded-lg ${modulo.cor}`}>
                        <Icon className="h-6 w-6 text-white" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{modulo.titulo}</CardTitle>
                        <CardDescription>{modulo.descricao}</CardDescription>
                      </div>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            )
          })}
        </div>
      </main>
    </div>
  )
}
