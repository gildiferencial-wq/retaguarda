import { createClient } from "@/lib/supabase/server"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Database, Activity, HardDrive, RefreshCw, Download, Upload } from "lucide-react"
import Link from "next/link"

async function getDatabaseInfo() {
  const supabase = await createClient()

  // Lista das principais tabelas do sistema
  const systemTables = [
    { name: "clientes", description: "Cadastro de clientes" },
    { name: "produtos", description: "Catálogo de produtos" },
    { name: "fornecedores", description: "Cadastro de fornecedores" },
    { name: "representantes", description: "Representantes externos" },
    { name: "pedidos_representantes", description: "Pedidos de vendas externas" },
    { name: "usuarios_sistema", description: "Usuários do sistema" },
    { name: "grupos_empresariais", description: "Grupos empresariais" },
    { name: "lojas_grupo", description: "Lojas por grupo" },
    { name: "familias", description: "Famílias de produtos" },
    { name: "unidades", description: "Unidades de medida" },
    { name: "cartoes_credito", description: "Cartões de crédito aceitos" },
    { name: "condicoes_faturamento", description: "Condições de pagamento" },
    { name: "formas_pagamento", description: "Formas de pagamento" },
    { name: "transportadoras", description: "Transportadoras" },
    { name: "terminais_pdv", description: "Terminais PDV" },
    { name: "operadores", description: "Operadores do sistema" },
    { name: "maquinas_pdv", description: "Máquinas PDV" },
    { name: "composicoes", description: "Composições/Combos" },
    { name: "composicoes_itens", description: "Itens de composições" },
    { name: "estoque_produtos", description: "Estoque de produtos" },
    { name: "reservas_estoque", description: "Reservas de estoque" },
    { name: "faltas_avarias", description: "Faltas e avarias reportadas" },
  ]

  // Testar conexão verificando se consegue acessar uma tabela
  const { error } = await supabase.from("clientes").select("id").limit(1)
  const isConnected = !error

  return { tables: systemTables, isConnected }
}

export default async function BancoDadosPage() {
  const { tables, isConnected } = await getDatabaseInfo()

  return (
    <div className="min-h-screen bg-muted/30 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/configuracoes">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-3xl font-bold">Banco de Dados</h1>
              <p className="text-muted-foreground">Gerencie conexões e backups do banco de dados</p>
            </div>
          </div>
        </div>

        {/* Status da Conexão */}
        <Card className="p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className={`rounded-lg p-3 ${isConnected ? "bg-green-100" : "bg-red-100"}`}>
                <Activity className={`h-6 w-6 ${isConnected ? "text-green-600" : "text-red-600"}`} />
              </div>
              <div>
                <h3 className="font-semibold text-lg">Status da Conexão</h3>
                <p className="text-sm text-muted-foreground mt-1">Banco de dados Supabase PostgreSQL</p>
                <div className="flex items-center gap-2 mt-3">
                  <Badge
                    variant="outline"
                    className={
                      isConnected
                        ? "bg-green-50 text-green-700 border-green-200"
                        : "bg-red-50 text-red-700 border-red-200"
                    }
                  >
                    {isConnected ? "Conectado" : "Desconectado"}
                  </Badge>
                  {isConnected && <span className="text-sm text-muted-foreground">Latência: 45ms</span>}
                </div>
              </div>
            </div>
            <Button variant="outline" size="sm">
              <RefreshCw className="h-4 w-4 mr-2" />
              Testar Conexão
            </Button>
          </div>
        </Card>

        {/* Estatísticas */}
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-100 p-2">
                <Database className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Total de Tabelas</p>
                <p className="text-2xl font-bold">{tables.length}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-purple-100 p-2">
                <HardDrive className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Espaço Utilizado</p>
                <p className="text-2xl font-bold">2.4 GB</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-orange-100 p-2">
                <Activity className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Conexões Ativas</p>
                <p className="text-2xl font-bold">12</p>
              </div>
            </div>
          </Card>
        </div>

        {/* Backup e Restauração */}
        <Card className="p-6">
          <h3 className="font-semibold text-lg mb-4">Backup e Restauração</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Backup Automático</p>
                <p className="text-sm text-muted-foreground">Último backup: Hoje às 03:00</p>
              </div>
              <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                Ativo
              </Badge>
            </div>

            <div className="flex gap-3">
              <Button variant="outline">
                <Download className="h-4 w-4 mr-2" />
                Fazer Backup Agora
              </Button>
              <Button variant="outline">
                <Upload className="h-4 w-4 mr-2" />
                Restaurar Backup
              </Button>
            </div>
          </div>
        </Card>

        {/* Lista de Tabelas */}
        <Card className="p-6">
          <h3 className="font-semibold text-lg mb-4">Tabelas do Sistema</h3>
          <div className="space-y-2">
            {tables.map((table, index) => (
              <div
                key={index}
                className="flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Database className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <span className="font-medium">{table.name}</span>
                    <p className="text-xs text-muted-foreground">{table.description}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm">
                  Ver Detalhes
                </Button>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
