"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import Link from "next/link"
import { Building2 } from "lucide-react"

export default function EmpresaPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [empresa, setEmpresa] = useState<any>(null)
  const [operador, setOperador] = useState<any>(null)

  useEffect(() => {
    carregarDados()
  }, [])

  const carregarDados = async () => {
    try {
      const supabase = createBrowserClient()

      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser()

      if (userError || !user) {
        console.error("[v0] Erro ao carregar usuário:", userError)
        setLoading(false)
        return
      }

      const { data: operadorData } = await supabase
        .from("operadores")
        .select("*")
        .eq("id", user.id)
        .maybeSingle()

      if (operadorData) {
        setOperador(operadorData)
        
        // Buscar apenas a empresa do operador logado
        if (operadorData.empresa_id) {
          const { data: empresaData } = await supabase
            .from("empresas")
            .select("*")
            .eq("id", operadorData.empresa_id)
            .maybeSingle()

          if (empresaData) {
            setEmpresa(empresaData)
          }
        }
      }
    } catch (error) {
      console.error("[v0] Erro ao carregar dados:", error)
    } finally {
      setLoading(false)
    }
  }

  const formatarRegime = (regime: string) => {
    if (!regime) return "-"
    return regime.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-gray-600">Carregando...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Cadastro de Empresa</h1>
            <p className="text-sm text-gray-600">Gerenciar dados da empresa</p>
          </div>
          <Button asChild variant="outline">
            <Link href="/dashboard?module=0&level=submenus&submenu=18">Voltar</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Dados da Empresa</h2>
            <p className="text-gray-600">Configure os dados fiscais e operacionais</p>
          </div>
          <Button asChild>
            <Link href="/cadastros/empresa/editar">
              <Building2 className="mr-2 h-4 w-4" />
              Editar Empresa
            </Link>
          </Button>
        </div>

        {empresa ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Dados Cadastrais</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-gray-500">Razão Social</p>
                  <p className="text-gray-900">{empresa.razao_social}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Nome Fantasia</p>
                  <p className="text-gray-900">{empresa.nome_fantasia || "-"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">CNPJ</p>
                  <p className="text-gray-900">{empresa.cnpj}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Inscrição Estadual</p>
                    <p className="text-gray-900">{empresa.inscricao_estadual || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Inscrição Municipal</p>
                    <p className="text-gray-900">{empresa.inscricao_municipal || "-"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Dados Fiscais</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-gray-500">Regime Tributario</p>
                  <p className="text-gray-900">
                    {empresa.regime_tributario === "simples_nacional"
                      ? "Simples Nacional"
                      : empresa.regime_tributario === "lucro_presumido"
                        ? "Lucro Presumido"
                        : empresa.regime_tributario === "lucro_real"
                          ? "Lucro Real"
                          : empresa.regime_tributario === "mei"
                            ? "MEI"
                            : formatarRegime(empresa.regime_tributario)}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">CRT</p>
                  <p className="text-gray-900">
                    {empresa.crt === "1"
                      ? "1 - Simples Nacional"
                      : empresa.crt === "2"
                        ? "2 - Simples Nacional - Excesso"
                        : empresa.crt === "3"
                          ? "3 - Regime Normal"
                          : empresa.crt || "-"}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Custo Operacional (%)</p>
                  <p className="text-gray-900">{empresa.custo_operacional ? `${empresa.custo_operacional}%` : "0%"}</p>
                  <p className="text-xs text-muted-foreground">Incide sobre o custo de compra dos produtos</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Ambiente NFCe</p>
                  <p className="text-gray-900">{empresa.ambiente_nfce || "HOMOLOGACAO"}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Serie NFCe</p>
                    <p className="text-gray-900">{empresa.serie_nfce || 1}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Proximo Numero</p>
                    <p className="text-gray-900">{(empresa.numero_nfce_atual || 0) + 1}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Endereço</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-gray-500">CEP</p>
                  <p className="text-gray-900">{empresa.cep || "-"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Logradouro</p>
                  <p className="text-gray-900">
                    {empresa.logradouro}, {empresa.numero}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Bairro</p>
                  <p className="text-gray-900">{empresa.bairro || "-"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Cidade/UF</p>
                  <p className="text-gray-900">
                    {empresa.cidade}/{empresa.uf}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Contato</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <p className="text-sm font-medium text-gray-500">Telefone</p>
                  <p className="text-gray-900">{empresa.telefone || "-"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-500">Email</p>
                  <p className="text-gray-900">{empresa.email || "-"}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Horário Abertura</p>
                    <p className="text-gray-900">{empresa.horario_abertura || "-"}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Horário Fechamento</p>
                    <p className="text-gray-900">{empresa.horario_fechamento || "-"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="p-12 text-center">
              <Building2 className="mx-auto mb-4 h-12 w-12 text-gray-400" />
              <h3 className="mb-2 text-lg font-semibold">Nenhuma empresa cadastrada</h3>
              <p className="mb-4 text-gray-600">Clique no botão abaixo para cadastrar sua empresa</p>
              <Button asChild>
                <Link href="/cadastros/empresa/editar">Cadastrar Empresa</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}
