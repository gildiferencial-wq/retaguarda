import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ArrowLeft, Check, X, Settings } from "lucide-react"
import Link from "next/link"

export default function IntegracoesPage() {
  const integracoes = [
    {
      nome: "Supabase",
      descricao: "Banco de dados e autenticação",
      status: "Conectado",
      ativo: true,
      icone: "🗄️",
    },
    {
      nome: "Vercel",
      descricao: "Hospedagem e deploy",
      status: "Conectado",
      ativo: true,
      icone: "▲",
    },
    {
      nome: "WhatsApp Business API",
      descricao: "Envio de mensagens aos clientes",
      status: "Não configurado",
      ativo: false,
      icone: "💬",
    },
    {
      nome: "Mercado Pago",
      descricao: "Gateway de pagamento",
      status: "Não configurado",
      ativo: false,
      icone: "💳",
    },
    {
      nome: "Nota Fiscal Eletrônica",
      descricao: "Emissão de NF-e",
      status: "Não configurado",
      ativo: false,
      icone: "📄",
    },
    {
      nome: "Correios",
      descricao: "Cálculo de frete",
      status: "Não configurado",
      ativo: false,
      icone: "📦",
    },
  ]

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <div className="border-b">
        <div className="flex h-16 items-center px-6">
          <Link href="/configuracoes">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Voltar
            </Button>
          </Link>
          <div className="ml-4">
            <h1 className="text-2xl font-bold">Integrações</h1>
            <p className="text-sm text-muted-foreground">Gerencie as integrações com serviços externos</p>
          </div>
        </div>
      </div>

      <div className="flex-1 space-y-6 p-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {integracoes.map((integracao) => (
            <Card key={integracao.nome}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="text-3xl">{integracao.icone}</div>
                    <div>
                      <CardTitle className="text-lg">{integracao.nome}</CardTitle>
                      <CardDescription className="text-xs">{integracao.descricao}</CardDescription>
                    </div>
                  </div>
                  {integracao.ativo ? (
                    <Badge variant="default" className="bg-green-500">
                      <Check className="mr-1 h-3 w-3" />
                      {integracao.status}
                    </Badge>
                  ) : (
                    <Badge variant="secondary">
                      <X className="mr-1 h-3 w-3" />
                      {integracao.status}
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <Button variant={integracao.ativo ? "outline" : "default"} size="sm" className="w-full">
                  <Settings className="mr-2 h-4 w-4" />
                  {integracao.ativo ? "Configurar" : "Conectar"}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sobre as Integrações</CardTitle>
            <CardDescription>As integrações permitem conectar o sistema com serviços externos</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              • <strong>Supabase:</strong> Já está integrado e gerencia banco de dados e autenticação
            </p>
            <p>
              • <strong>WhatsApp Business API:</strong> Permite enviar pedidos e notificações via WhatsApp
            </p>
            <p>
              • <strong>Gateways de Pagamento:</strong> Aceite pagamentos online de seus clientes
            </p>
            <p>
              • <strong>Nota Fiscal Eletrônica:</strong> Emita NF-e automaticamente após venda
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
