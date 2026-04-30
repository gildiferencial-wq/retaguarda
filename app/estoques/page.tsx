"use client"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { 
  Package, 
  ArrowRightLeft, 
  FileText, 
  MapPin, 
  Warehouse, 
  ArrowDownToLine,
  ArrowUpFromLine,
  Tags,
  ArrowLeft
} from "lucide-react"
import Link from "next/link"

const menuItems = [
  {
    title: "Manutencao Movimentacoes",
    description: "Gerenciar entradas e saidas de mercadorias",
    icon: Package,
    href: "/estoques/movimentacoes",
    color: "text-blue-600"
  },
  {
    title: "Transferencias",
    description: "Transferir mercadorias entre filiais ou depositos",
    icon: ArrowRightLeft,
    href: "/estoques/transferencias",
    color: "text-indigo-600"
  },
  {
    title: "Posicao de Estoques",
    description: "Relatorios de posicao, entrada/saida/saldo",
    icon: FileText,
    href: "/estoques/relatorios/posicao-estoques",
    color: "text-purple-600"
  },
  {
    title: "Impressao de Etiquetas",
    description: "Gerar etiquetas com codigo de barras",
    icon: Tags,
    href: "/estoque/etiquetas",
    color: "text-green-600"
  },
  {
    title: "Locais de Deposito",
    description: "Gerenciar locais de armazenamento",
    icon: Warehouse,
    href: "/estoques/locais-deposito",
    color: "text-orange-600"
  },
  {
    title: "Enderecos de Estoque",
    description: "Gerenciar enderecamento de prateleiras",
    icon: MapPin,
    href: "/estoques/enderecos",
    color: "text-cyan-600"
  },
  {
    title: "Tipos de Movimentacao",
    description: "Configurar tipos de entrada e saida",
    icon: ArrowDownToLine,
    href: "/estoques/tipos-movimentacao",
    color: "text-amber-600"
  }
]

export default function EstoquesPage() {
  return (
    <div className="container mx-auto p-6">
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-2">
          <Link href="/dashboard">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <Package className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold">Gestão de Estoques</h1>
        </div>
        <p className="text-muted-foreground">
          Controle completo de movimentações, transferências e relatórios de estoque
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {menuItems.map((item) => (
          <Link key={item.href} href={item.href}>
            <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer hover:border-primary/50">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  <div className={`p-2 rounded-lg bg-muted ${item.color}`}>
                    <item.icon className="h-6 w-6" />
                  </div>
                  <CardTitle className="text-lg">{item.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm">
                  {item.description}
                </CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
