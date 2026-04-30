"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { PDVMobileInterface } from "@/components/pdv/pdv-mobile-interface"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, ShoppingCart, QrCode, Copy, Check, ArrowLeft } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"

function PDVMobileContent() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [loginLoading, setLoginLoading] = useState(false)
  const [operador, setOperador] = useState<any>(null)
  const [empresa, setEmpresa] = useState<any>(null)
  const [formasPagamento, setFormasPagamento] = useState<any[]>([])
  const [nomeOperador, setNomeOperador] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState("")
  const [empresaLogada, setEmpresaLogada] = useState<any>(null)
  const [empresasDisponiveis, setEmpresasDisponiveis] = useState<any[]>([])
  const [copiado, setCopiado] = useState(false)

  const supabase = createClient()
  
  // Obter empresa_id, slug e filial_id da URL
  const empresaIdUrl = searchParams.get("empresa_id")
  const slugUrl = searchParams.get("slug")
  const filialIdUrl = searchParams.get("filial_id")

  useEffect(() => {
    carregarEmpresa()
  }, [empresaIdUrl, slugUrl]) // Re-executar quando empresaIdUrl ou slugUrl mudar

  async function carregarEmpresa() {
    try {
      // 1. PRIORIDADE: Verificar slug na URL (ex: /pdv-mobile?slug=pizzaria-estrela)
      if (slugUrl) {
        const { data: empresaSlug } = await supabase
          .from("empresas")
          .select("id, razao_social, nome_fantasia, slug")
          .eq("slug", slugUrl)
          .maybeSingle()
        
        if (empresaSlug) {
          setEmpresaLogada(empresaSlug)
          if (typeof window !== "undefined") {
            // Limpar localStorage anterior e salvar novo
            localStorage.removeItem("empresa_atual_id")
            localStorage.setItem("empresa_atual_id", empresaSlug.id)
            localStorage.setItem("empresa_slug", slugUrl)
          }
          setLoading(false)
          return
        }
      }
      
      // 2. Verificar empresa_id na URL (ex: /pdv-mobile?empresa_id=xxx)
      if (empresaIdUrl) {
        const { data: empresaUrl } = await supabase
          .from("empresas")
          .select("id, razao_social, nome_fantasia, slug")
          .eq("id", empresaIdUrl)
          .maybeSingle()
        
        if (empresaUrl) {
          setEmpresaLogada(empresaUrl)
          if (typeof window !== "undefined") {
            localStorage.removeItem("empresa_atual_id")
            localStorage.setItem("empresa_atual_id", empresaUrl.id)
            if (empresaUrl.slug) localStorage.setItem("empresa_slug", empresaUrl.slug)
          }
          setLoading(false)
          return
        }
      }
      
      // 3. Verificar localStorage (somente se NAO veio parametro na URL)
      if (typeof window !== "undefined" && !empresaIdUrl && !slugUrl) {
        const empresaIdSessao = localStorage.getItem("empresa_atual_id")
        if (empresaIdSessao) {
          const { data: empresaSessao } = await supabase
            .from("empresas")
            .select("id, razao_social, nome_fantasia, slug")
            .eq("id", empresaIdSessao)
            .maybeSingle()
          
          if (empresaSessao) {
            setEmpresaLogada(empresaSessao)
            setLoading(false)
            return
          }
        }
      }
      
      // 3. Verificar usuario logado no Supabase Auth e buscar empresa via usuarios_sistema
      const { data: { user } } = await supabase.auth.getUser()
      if (user?.email) {
        const { data: usuarioSistema } = await supabase
          .from("usuarios_sistema")
          .select("empresa_id, empresas:empresa_id(id, razao_social, nome_fantasia)")
          .eq("email", user.email.toLowerCase())
          .eq("ativo", true)
          .maybeSingle()
        
        if (usuarioSistema?.empresas) {
          const emp = usuarioSistema.empresas as any
          setEmpresaLogada(emp)
          if (typeof window !== "undefined") {
            localStorage.setItem("empresa_atual_id", emp.id)
          }
          setLoading(false)
          return
        }
      }
      
      // Se nao conseguiu identificar a empresa, buscar todas disponiveis para selecao
      const { data: todasEmpresas } = await supabase
        .from("empresas")
        .select("id, razao_social, nome_fantasia")
        .eq("ativo", true)
        .order("nome_fantasia")
      
      setEmpresasDisponiveis(todasEmpresas || [])
      setEmpresaLogada(null)
      setLoading(false)
    } catch (error) {
      console.error("Erro ao carregar empresa:", error)
      setEmpresaLogada(null)
      setLoading(false)
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setErro("")
    setLoginLoading(true)

    if (!empresaLogada?.id) {
      setErro("Empresa nao identificada")
      setLoginLoading(false)
      return
    }

    try {
      // Buscar operador pelo nome OU email e empresa logada
      const identificador = nomeOperador.trim().toLowerCase()
      const isEmail = identificador.includes("@")
      
      // Primeiro buscar todos os operadores ativos da empresa que correspondam ao identificador
      let query = supabase
        .from("operadores")
        .select("*, empresas(*), filiais(*)")
        .eq("empresa_id", empresaLogada.id)
        .eq("ativo", true)
      
      if (isEmail) {
        query = query.ilike("email", identificador)
      } else {
        query = query.ilike("nome", nomeOperador.trim())
      }
      
      const { data: operadores, error } = await query
      
      if (error || !operadores || operadores.length === 0) {
        setErro("Operador nao encontrado nesta empresa")
        setLoginLoading(false)
        return
      }
      
      // Filtrar por filial se especificada na URL
      // Operador pode acessar se: filial_id é null (acessa todas) OU filial_id bate com a URL
      let op = operadores[0] // Default: primeiro encontrado
      
      if (filialIdUrl) {
        // Se filial especificada na URL, buscar operador que pode acessar essa filial
        const opFilial = operadores.find(o => 
          o.filial_id === null || // Pode acessar todas
          o.filial_id === filialIdUrl // Ou é da filial especificada
        )
        
        if (!opFilial) {
          setErro("Operador nao tem acesso a esta filial")
          setLoginLoading(false)
          return
        }
        op = opFilial
      }

      if (!op) {
        setErro("Operador nao encontrado nesta empresa")
        setLoginLoading(false)
        return
      }

      // Verificar senha (usa senha_pdv que e o campo correto)
      if (op.senha_pdv !== senha) {
        setErro("Senha incorreta")
        setLoginLoading(false)
        return
      }

      // Buscar formas de pagamento
      const { data: formas } = await supabase
        .from("formas_pagamento")
        .select("*")
        .eq("empresa_id", empresaLogada.id)
        .eq("ativo", true)
        .or("ocultar_pdv.is.null,ocultar_pdv.eq.false")
        .order("descricao")

      // Definir a filial - prioridade: URL > operador > unica filial da empresa
      let filialFinal = filialIdUrl || op.filial_id
      let filialCompleta = op.filiais || null
      
      // Se nao tem filial definida, buscar filiais da empresa
      if (!filialFinal) {
        const { data: filiaisEmpresa } = await supabase
          .from("filiais")
          .select("id, nome, codigo, cnpj, inscricao_estadual, logradouro, numero, complemento, bairro, cidade, uf, cep, telefone")
          .eq("empresa_id", empresaLogada.id)
          .eq("ativa", true)
        
        // Se empresa tem apenas uma filial, usar automaticamente
        if (filiaisEmpresa && filiaisEmpresa.length === 1) {
          filialFinal = filiaisEmpresa[0].id
          filialCompleta = filiaisEmpresa[0]
        } else if (filiaisEmpresa && filiaisEmpresa.length > 1) {
          // Se tem multiplas filiais, usar a primeira como padrao (operador pode trocar depois)
          filialFinal = filiaisEmpresa[0].id
          filialCompleta = filiaisEmpresa[0]
        }
      }
      
      // Buscar dados completos da filial se ainda nao temos
      if (filialFinal && !filialCompleta) {
        const { data: filialData } = await supabase
          .from("filiais")
          .select("id, nome, codigo, cnpj, inscricao_estadual, logradouro, numero, complemento, bairro, cidade, uf, cep, telefone")
          .eq("id", filialFinal)
          .maybeSingle()
        
        if (filialData) {
          filialCompleta = filialData
        }
      }
      
      setOperador({
        ...op,
        filial_id: filialFinal, // Usar filial da URL ou do operador
        filial: filialCompleta  // Dados completos da filial
      })
      setEmpresa(op.empresas)
      setFormasPagamento(formas || [])
      
      // Salvar filial no localStorage para uso posterior
      if (filialFinal) {
        localStorage.setItem("pdv_filial_id", filialFinal)
      }
    } catch (err) {
      setErro("Erro ao fazer login")
    }

    setLoginLoading(false)
  }

  function handleSair() {
    setOperador(null)
    setEmpresa(null)
    setFormasPagamento([])
    setNomeOperador("")
    setSenha("")
    
    if (window.opener) {
      window.close()
    } else {
      alert("Voce pode fechar esta janela agora.")
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  // Se empresa nao foi identificada, mostra tela de selecao com QR Code
  if (!empresaLogada) {
    const baseUrl = typeof window !== "undefined" ? window.location.origin : ""
    
    const selecionarEmpresa = (emp: any) => {
      setEmpresaLogada(emp)
      if (typeof window !== "undefined") {
        localStorage.setItem("empresa_atual_id", emp.id)
      }
    }
    
    const copiarLink = (empresaId: string) => {
      const link = `${baseUrl}/pdv-mobile?empresa_id=${empresaId}`
      navigator.clipboard.writeText(link)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-primary text-white">
              <ShoppingCart className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl">Caixa Mobile</CardTitle>
            <CardDescription>
              Selecione uma empresa para acessar o PDV Mobile
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {empresasDisponiveis.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {empresasDisponiveis.map((emp) => (
                  <div key={emp.id} className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      className="flex-1 justify-start text-left h-auto py-3"
                      onClick={() => selecionarEmpresa(emp)}
                    >
                      <div>
                        <p className="font-medium">{emp.nome_fantasia || emp.razao_social}</p>
                        {emp.nome_fantasia && (
                          <p className="text-xs text-muted-foreground">{emp.razao_social}</p>
                        )}
                      </div>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => copiarLink(emp.id)}
                      title="Copiar link"
                    >
                      {copiado ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground">
                Nenhuma empresa disponivel
              </p>
            )}
            
            {empresasDisponiveis.length > 0 && (
              <div className="pt-4 border-t">
                <p className="text-sm text-center text-muted-foreground mb-3">
                  <QrCode className="inline h-4 w-4 mr-1" />
                  QR Code para acesso rapido
                </p>
                <div className="flex justify-center">
                  <div className="bg-white p-3 rounded-lg shadow-sm">
                    <QRCodeSVG
                      value={`${baseUrl}/pdv-mobile?empresa_id=${empresasDisponiveis[0]?.id}`}
                      size={150}
                      level="M"
                    />
                  </div>
                </div>
                <p className="text-xs text-center text-muted-foreground mt-2">
                  {empresasDisponiveis[0]?.nome_fantasia || empresasDisponiveis[0]?.razao_social}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  if (operador && empresa) {
    return (
      <PDVMobileInterface
        operadorInicial={operador}
        empresaInicial={empresa}
        formasPagamento={formasPagamento}
        onSair={handleSair}
      />
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-blue-50 to-indigo-100 p-4">
      {/* Botao Voltar no topo */}
      <div className="flex justify-start mb-4">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => router.push("/")}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 mr-1" />
          Voltar
        </Button>
      </div>
      
      <div className="flex-1 flex items-center justify-center">
        <Card className="w-full max-w-sm">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShoppingCart className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl">PDV Mobile</CardTitle>
            <CardDescription>Entre com suas credenciais de operador</CardDescription>
            {empresaLogada && (
              <p className="text-sm font-medium text-primary mt-2">
                {empresaLogada.nome_fantasia || empresaLogada.razao_social}
              </p>
            )}
          </CardHeader>
          <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="operador">Operador</Label>
              <Input
                id="operador"
                type="text"
                placeholder="Digite seu nome"
                value={nomeOperador}
                onChange={(e) => setNomeOperador(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="senha">Senha</Label>
              <Input
                id="senha"
                type="password"
                placeholder="Digite sua senha"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
              />
            </div>

            {erro && (
              <p className="text-sm text-destructive text-center">{erro}</p>
            )}

            <Button type="submit" className="w-full" disabled={loginLoading}>
              {loginLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Entrando...
                </>
              ) : (
                "Entrar"
              )}
            </Button>
          </form>
        </CardContent>
        </Card>
      </div>
    </div>
  )
}

export default function PDVMobilePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    }>
      <PDVMobileContent />
    </Suspense>
  )
}
