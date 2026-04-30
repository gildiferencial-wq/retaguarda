"use client"

import React, { useState, useEffect } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft, Settings, CheckCircle, AlertTriangle, Save, Building2, Package, Users, Truck, ShoppingCart, DollarSign, CreditCard, Wallet, Store, Monitor } from "lucide-react"
import Link from "next/link"

interface Parametros {
  id?: number
  empresa_id: string
  estoque_compartilhado: boolean
  clientes_compartilhado: boolean
  fornecedores_compartilhado: boolean
  vendedores_compartilhado: boolean
  compras_compartilhado: boolean
  vendas_compartilhado: boolean
  contas_pagar_compartilhado: boolean
  contas_receber_compartilhado: boolean
  tesouraria_compartilhado: boolean
  caixa_pdv_compartilhado: boolean
  formas_pagamento_compartilhado: boolean
  tabelas_precos_compartilhado: boolean
  condicoes_faturamento_compartilhado: boolean
  despesas_compartilhado: boolean
  locais_cobranca_compartilhado: boolean
  atalho_caixa_pdv: boolean
  usa_comanda: boolean
  usa_producao: boolean
  usar_despesas_padrao: boolean
}

interface Empresa {
  id: string
  razao_social: string
  nome_fantasia: string
}

const parametrosCompartilhamentoConfig = [
  { key: 'estoque_compartilhado', label: 'Estoque Compartilhado', icon: Package, description: 'Se NAO, cada filial tera seu proprio estoque' },
  { key: 'clientes_compartilhado', label: 'Clientes Compartilhado', icon: Users, description: 'Se NAO, cada filial tera seu proprio cadastro de clientes' },
  { key: 'fornecedores_compartilhado', label: 'Fornecedores Compartilhado', icon: Truck, description: 'Se NAO, cada filial tera seu proprio cadastro de fornecedores' },
  { key: 'vendedores_compartilhado', label: 'Vendedores Compartilhado', icon: Users, description: 'Se NAO, cada filial tera seus proprios vendedores/representantes' },
  { key: 'compras_compartilhado', label: 'Compras Compartilhado', icon: ShoppingCart, description: 'Se NAO, cada filial tera suas proprias compras' },
  { key: 'vendas_compartilhado', label: 'Vendas Compartilhado', icon: DollarSign, description: 'Se NAO, cada filial tera suas proprias vendas' },
  { key: 'contas_pagar_compartilhado', label: 'Contas a Pagar Compartilhado', icon: CreditCard, description: 'Se NAO, cada filial tera suas proprias contas a pagar' },
  { key: 'contas_receber_compartilhado', label: 'Contas a Receber Compartilhado', icon: Wallet, description: 'Se NAO, cada filial tera suas proprias contas a receber' },
  { key: 'tesouraria_compartilhado', label: 'Tesouraria Compartilhada', icon: DollarSign, description: 'Se NAO, cada filial tera sua propria tesouraria' },
  { key: 'caixa_pdv_compartilhado', label: 'Caixa/PDV/Vendas Balcao', icon: Store, description: 'Se NAO, cada filial tera seu proprio caixa e PDV' },
  { key: 'formas_pagamento_compartilhado', label: 'Formas de Pagamento Compartilhado', icon: CreditCard, description: 'Se NAO, cada filial tera suas proprias formas de pagamento' },
  { key: 'tabelas_precos_compartilhado', label: 'Tabelas de Precos Compartilhado', icon: DollarSign, description: 'Se NAO, cada filial tera suas proprias tabelas de precos' },
  { key: 'condicoes_faturamento_compartilhado', label: 'Condicoes de Faturamento Compartilhado', icon: CreditCard, description: 'Se NAO, cada filial tera suas proprias condicoes de faturamento' },
  { key: 'despesas_compartilhado', label: 'Tipos de Despesa Compartilhado', icon: CreditCard, description: 'Se NAO, cada filial tera seus proprios tipos de despesa' },
  { key: 'locais_cobranca_compartilhado', label: 'Locais de Cobranca Compartilhado', icon: Building2, description: 'Se NAO, cada filial tera seus proprios locais de cobranca' },
]

const parametrosAtalhosConfig = [
  { key: 'atalho_caixa_pdv', label: 'Atalho para o Caixa (PDV)', icon: Monitor, description: 'Se SIM, apos login o sistema abre direto o PDV' },
  { key: 'usa_comanda', label: 'Habilitar Comanda (Alt+C no PDV)', icon: Store, description: 'Se SIM, habilita o sistema de comandas no PDV' },
  { key: 'usa_producao', label: 'Habilitar Producao no Menu', icon: Package, description: 'Se SIM, mostra o card de Producao no menu principal' },
  { key: 'usar_despesas_padrao', label: 'Usar Tipos de Despesa Padrao', icon: CreditCard, description: 'Se SIM, mostra os tipos de despesa padrao do sistema alem dos proprios' },
]

export default function ParametrosCompartilhamentoPage() {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const [empresa, setEmpresa] = useState<Empresa | null>(null)
  const [parametros, setParametros] = useState<Parametros | null>(null)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState("")
  const [sucesso, setSucesso] = useState("")

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    setLoading(true)
    
    // Buscar usuario logado e sua empresa
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) {
      setLoading(false)
      return
    }

    // Buscar operador para pegar empresa_id
    const { data: operador } = await supabase
      .from("operadores")
      .select("empresa_id")
      .eq("id", session.user.id)
      .maybeSingle()

    if (!operador?.empresa_id) {
      setLoading(false)
      return
    }

    // Buscar dados da empresa
    const { data: empresaData } = await supabase
      .from("empresas")
      .select("id, razao_social, nome_fantasia")
      .eq("id", operador.empresa_id)
      .single()

    if (empresaData) {
      setEmpresa(empresaData)
      
      // Buscar parametros da empresa
      const { data: parametrosData } = await supabase
        .from("parametros_compartilhamento")
        .select("*")
        .eq("empresa_id", empresaData.id)
        .single()

      if (parametrosData) {
        setParametros(parametrosData)
      } else {
        // Criar parametros padrao
        setParametros({
          empresa_id: empresaData.id,
          estoque_compartilhado: true,
          clientes_compartilhado: true,
          fornecedores_compartilhado: true,
          vendedores_compartilhado: true,
          compras_compartilhado: true,
          vendas_compartilhado: true,
          contas_pagar_compartilhado: true,
          contas_receber_compartilhado: true,
          tesouraria_compartilhado: true,
          caixa_pdv_compartilhado: true,
          formas_pagamento_compartilhado: true,
          tabelas_precos_compartilhado: true,
          condicoes_faturamento_compartilhado: true,
          despesas_compartilhado: true,
          locais_cobranca_compartilhado: true,
          atalho_caixa_pdv: false,
          usa_comanda: false,
          usa_producao: false,
          usar_despesas_padrao: false,
        })
      }
    }
    
    setLoading(false)
  }

  async function salvarParametros() {
    if (!parametros || !empresa) return

    setSalvando(true)
    setErro("")
    setSucesso("")

    try {
      const dadosParaSalvar = {
        ...parametros,
        empresa_id: empresa.id,
        updated_at: new Date().toISOString()
      }

      if (parametros.id) {
        const { error } = await supabase
          .from("parametros_compartilhamento")
          .update(dadosParaSalvar)
          .eq("id", parametros.id)

        if (error) throw error
      } else {
        const { data, error } = await supabase
          .from("parametros_compartilhamento")
          .insert(dadosParaSalvar)
          .select()
          .single()

        if (error) throw error
        if (data) setParametros(data)
      }

      setSucesso("Parametros salvos com sucesso!")
      setTimeout(() => setSucesso(""), 3000)
    } catch (error: any) {
      setErro(error.message || "Erro ao salvar parametros")
    }

    setSalvando(false)
  }

  function handleChange(key: string, value: boolean) {
    if (!parametros) return
    setParametros({
      ...parametros,
      [key]: value
    })
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard?module=8">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Parametros de Compartilhamento</h1>
            <p className="text-sm text-slate-500">Configure o compartilhamento de dados entre filiais</p>
          </div>
        </div>
        <Button 
          onClick={salvarParametros} 
          disabled={salvando || !parametros}
          className="bg-blue-600 hover:bg-blue-700"
        >
          <Save className="h-4 w-4 mr-2" />
          {salvando ? "Salvando..." : "Salvar Parametros"}
        </Button>
      </div>

      <div className="p-6 max-w-4xl mx-auto space-y-6">
        {erro && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}

        {sucesso && (
          <Alert className="bg-emerald-50 border-emerald-200">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <AlertDescription className="text-emerald-800">{sucesso}</AlertDescription>
          </Alert>
        )}

        {/* Empresa Logada - Somente Exibicao */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="h-5 w-5 text-blue-600" />
              Empresa
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-slate-500">Carregando...</div>
            ) : empresa ? (
              <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="font-semibold text-blue-900">{empresa.nome_fantasia || empresa.razao_social}</p>
                {empresa.nome_fantasia && (
                  <p className="text-sm text-blue-700">{empresa.razao_social}</p>
                )}
              </div>
            ) : (
              <div className="text-slate-500">Nenhuma empresa encontrada</div>
            )}
          </CardContent>
        </Card>

        {/* Explicacao */}
        <Alert className="bg-amber-50 border-amber-200">
          <Settings className="h-4 w-4 text-amber-600" />
          <AlertDescription className="text-amber-900">
            <strong>Como funciona:</strong> Se um parametro esta como <strong>SIM</strong>, todas as filiais compartilham os mesmos dados.
            Se esta como <strong>NAO</strong>, cada filial tera seus proprios dados separados.
            <br /><br />
            <strong>Exemplo:</strong> Se "Estoque Compartilhado" = NAO, a filial A tera estoque de 100 unidades do produto X e a filial B tera 50 unidades do mesmo produto.
          </AlertDescription>
        </Alert>

        {/* Parametros */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-slate-600" />
              Configuracoes de Compartilhamento
            </CardTitle>
            <CardDescription>
              Defina quais dados serao compartilhados entre todas as filiais desta empresa
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-slate-500">Carregando...</div>
            ) : parametros ? (
              <div className="space-y-4">
                {parametrosCompartilhamentoConfig.map((param) => {
                  const Icon = param.icon
                  const value = parametros[param.key as keyof Parametros] as boolean
                  
                  return (
                    <div key={param.key} className="flex items-center gap-4 p-3 border rounded-lg hover:bg-slate-50">
                      <div className="w-9 h-9 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Icon className="h-4 w-4 text-slate-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Label className="text-sm font-medium">{param.label}</Label>
                        <p className="text-xs text-slate-500 truncate">{param.description}</p>
                      </div>
                      <RadioGroup
                        value={value ? "sim" : "nao"}
                        onValueChange={(v) => handleChange(param.key, v === "sim")}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-1">
                          <RadioGroupItem value="sim" id={`${param.key}-sim`} />
                          <Label htmlFor={`${param.key}-sim`} className="font-normal cursor-pointer text-sm">
                            Sim
                          </Label>
                        </div>
                        <div className="flex items-center space-x-1">
                          <RadioGroupItem value="nao" id={`${param.key}-nao`} />
                          <Label htmlFor={`${param.key}-nao`} className="font-normal cursor-pointer text-sm">
                            Nao
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>
                  )
                })}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Atalhos e Comportamentos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="h-5 w-5 text-blue-600" />
              Atalhos e Comportamentos
            </CardTitle>
            <CardDescription>
              Configure comportamentos especiais do sistema
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-center py-8 text-slate-500">Carregando...</div>
            ) : parametros ? (
              <div className="space-y-4">
                {parametrosAtalhosConfig.map((param) => {
                  const Icon = param.icon
                  const value = parametros[param.key as keyof Parametros] as boolean
                  
                  return (
                    <div key={param.key} className="flex items-center gap-4 p-3 border border-blue-200 bg-blue-50 rounded-lg hover:bg-blue-100">
                      <div className="w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Icon className="h-4 w-4 text-blue-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <Label className="text-sm font-medium text-blue-900">{param.label}</Label>
                        <p className="text-xs text-blue-700">{param.description}</p>
                      </div>
                      <RadioGroup
                        value={value ? "sim" : "nao"}
                        onValueChange={(v) => handleChange(param.key, v === "sim")}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-1">
                          <RadioGroupItem value="sim" id={`${param.key}-sim`} />
                          <Label htmlFor={`${param.key}-sim`} className="font-normal cursor-pointer text-sm">
                            Sim
                          </Label>
                        </div>
                        <div className="flex items-center space-x-1">
                          <RadioGroupItem value="nao" id={`${param.key}-nao`} />
                          <Label htmlFor={`${param.key}-nao`} className="font-normal cursor-pointer text-sm">
                            Nao
                          </Label>
                        </div>
                      </RadioGroup>
                    </div>
                  )
                })}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Resumo */}
        {parametros && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg">Resumo da Configuracao</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
                {parametrosCompartilhamentoConfig.map((param) => {
                  const value = parametros[param.key as keyof Parametros] as boolean
                  return (
                    <div 
                      key={param.key} 
                      className={`p-2 rounded text-xs text-center ${value ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}
                    >
                      <span className="font-medium block truncate">
                        {param.label.replace(' Compartilhado', '').replace(' Compartilhada', '')}
                      </span>
                      <span>{value ? 'Compartilhado' : 'Por Filial'}</span>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
