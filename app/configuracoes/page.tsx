import { Settings, Server, Users, Shield, Database, Bell, Palette, Zap, Upload, ArrowLeft, FileText, KeyRound, Package } from "lucide-react"
import Link from "next/link"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

export default function ConfiguracoesPage() {
  const configuracoes = [
    {
      titulo: "Configuracoes Fiscais (NFCe)",
      descricao: "CSC, ambiente, serie e parametros para emissao de NFCe",
      icone: FileText,
      href: "/configuracoes/fiscal",
      cor: "bg-emerald-500",
    },
    {
      titulo: "Certificado Digital",
      descricao: "Configurar certificado A1 para emissao de documentos fiscais",
      icone: KeyRound,
      href: "/configuracoes/certificado-digital",
      cor: "bg-amber-500",
    },
    {
      titulo: "Conexao Remota",
      descricao: "Gerenciar terminais e sessoes remotas",
      icone: Server,
      href: "/configuracoes/conexao-remota",
      cor: "bg-blue-500",
    },
    {
      titulo: "Usuarios e Permissoes",
      descricao: "Gerenciar usuarios do sistema e niveis de acesso",
      icone: Users,
      href: "/cadastros/usuarios",
      cor: "bg-purple-500",
    },
    {
      titulo: "Seguranca",
      descricao: "Configuracoes de autenticacao e politicas de senha",
      icone: Shield,
      href: "/configuracoes/seguranca",
      cor: "bg-red-500",
    },
    {
      titulo: "Banco de Dados",
      descricao: "Backup, restauração e manutenção",
      icone: Database,
      href: "/configuracoes/banco-dados",
      cor: "bg-green-500",
    },
    {
      titulo: "Notificações",
      descricao: "Configurar alertas e avisos do sistema",
      icone: Bell,
      href: "/configuracoes/notificacoes",
      cor: "bg-yellow-500",
    },
    {
      titulo: "Aparência",
      descricao: "Personalizar tema e layout do sistema",
      icone: Palette,
      href: "/configuracoes/aparencia",
      cor: "bg-pink-500",
    },
    {
      titulo: "Integrações",
      descricao: "Configurar integrações com outros sistemas",
      icone: Zap,
      href: "/configuracoes/integracoes",
      cor: "bg-orange-500",
    },
    {
      titulo: "Importação",
      descricao: "Importar dados de planilhas e outros sistemas",
      icone: Upload,
      href: "/configuracoes/importacao",
      cor: "bg-teal-500",
    },
    {
      titulo: "Estoque",
      descricao: "Tipos de movimento e correcao de estoque",
      icone: Package,
      href: "/configuracoes/estoque",
      cor: "bg-cyan-500",
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-8">
          <Link href="/dashboard?module=9&level=submenus">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
              <Settings className="h-8 w-8 text-slate-600" />
              Configurações
            </h1>
            <p className="text-slate-600 mt-1">Gerencie as configurações do sistema</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {configuracoes.map((config, index) => (
            <Link key={index} href={config.href}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer h-full">
                <CardHeader>
                  <div className={`w-12 h-12 rounded-lg ${config.cor} flex items-center justify-center mb-2`}>
                    <config.icone className="h-6 w-6 text-white" />
                  </div>
                  <CardTitle className="text-lg">{config.titulo}</CardTitle>
                  <CardDescription>{config.descricao}</CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
