"use client"

import { useEffect, useState, Suspense } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { 
  Building2, 
  Key, 
  Clock, 
  Plus, 
  Users, 
  Shield,
  ArrowLeft,
  Copy,
  Check,
  AlertCircle,
  Code2,
  BookOpen,
  CheckCircle2,
  CircleDot,
  KeyRound,
  Trash2,
  MoreVertical,
  Database
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CorrecaoDados } from "@/components/developer/correcao-dados"

interface Empresa {
  id: string
  nome_fantasia: string
  razao_social: string
  cnpj: string
  ativo: boolean
  empresa_desenvolvedora: boolean
  created_at: string
}

interface Licenca {
  id: string
  empresa_id: string
  chave_licenca: string
  data_inicio: string
  data_validade: string
  plano: string
  ativo: boolean
  empresas?: {
    nome_fantasia: string
  }
}

function DesenvolvedorPage() {
  const [empresas, setEmpresas] = useState<Empresa[]>([])
  const [licencas, setLicencas] = useState<Licenca[]>([])
  const [loading, setLoading] = useState(true)
  const [isDevEmpresa, setIsDevEmpresa] = useState(false)
  const [copiado, setCopiado] = useState<string | null>(null)
  const [novaEmpresa, setNovaEmpresa] = useState({
    nome_fantasia: "",
    razao_social: "",
    cnpj: ""
  })
  const [novaLicenca, setNovaLicenca] = useState({
    empresa_id: "",
    plano: "BASICO",
    dias_validade: 30
  })
  const [novoUsuario, setNovoUsuario] = useState({
    empresa_id: "",
    nome: "",
    email: "",
    senha: "",
    funcao: "Administrador"
  })
  const [usuariosMaster, setUsuariosMaster] = useState<any[]>([])
  const [criandoUsuario, setCriandoUsuario] = useState(false)
  const [showAlterarSenhaDialog, setShowAlterarSenhaDialog] = useState(false)
  const [showExcluirDialog, setShowExcluirDialog] = useState(false)
  const [usuarioSelecionado, setUsuarioSelecionado] = useState<any>(null)
  const [novaSenha, setNovaSenha] = useState("")
  const [alterandoSenha, setAlterandoSenha] = useState(false)
  const [excluindoUsuario, setExcluindoUsuario] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  useEffect(() => {
    verificarAcessoECarregarDados()
  }, [searchParams])

  async function verificarAcessoECarregarDados() {
    try {
      // ACESSO TEMPORARIAMENTE LIBERADO - Salvar sessão da Masystem
      const masystemEmpresaId = "dd087007-8e7e-43ff-ad80-0a232a74fec1"
      localStorage.setItem("operador", JSON.stringify({
        id: "dev-access",
        nome: "Desenvolvedor",
        empresa_id: masystemEmpresaId,
        empresa_desenvolvedora: true,
        empresas: { empresa_desenvolvedora: true }
      }))
      localStorage.setItem("empresa", JSON.stringify({
        id: masystemEmpresaId,
        razao_social: "Masystem"
      }))
      setIsDevEmpresa(true)

      // Carregar empresas
      const { data: empresasData } = await supabase
        .from("empresas")
        .select("*")
        .order("created_at", { ascending: true })

      if (empresasData) setEmpresas(empresasData)

      // Carregar licenças
      const { data: licencasData } = await supabase
        .from("licencas_clientes")
        .select("*, empresas(nome_fantasia)")
        .order("created_at", { ascending: false })

      if (licencasData) setLicencas(licencasData)

      // Carregar usuários master (company_users com role = ADMIN)
      const { data: usuariosData } = await supabase
        .from("company_users")
        .select("*, empresas:empresa_id(nome_fantasia)")
        .eq("role", "ADMIN")
        .order("created_at", { ascending: false })

      if (usuariosData) setUsuariosMaster(usuariosData)

    } catch (error) {
      console.error("Erro ao carregar dados:", error)
    } finally {
      setLoading(false)
    }
  }

  function gerarChaveLicenca(): string {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    const partes: string[] = []
    for (let i = 0; i < 4; i++) {
      let parte = ""
      for (let j = 0; j < 4; j++) {
        parte += chars.charAt(Math.floor(Math.random() * chars.length))
      }
      partes.push(parte)
    }
    return `RET-${partes.join("-")}`
  }

  async function criarEmpresa() {
    if (!novaEmpresa.nome_fantasia || !novaEmpresa.razao_social || !novaEmpresa.cnpj) {
      alert("Preencha todos os campos")
      return
    }

    const { data, error } = await supabase
      .from("empresas")
      .insert({
        nome_fantasia: novaEmpresa.nome_fantasia,
        razao_social: novaEmpresa.razao_social,
        cnpj: novaEmpresa.cnpj,
        ativo: true,
        empresa_desenvolvedora: false
      })
      .select()
      .single()

    if (error) {
      alert("Erro ao criar empresa: " + error.message)
      return
    }

    setEmpresas([...empresas, data])
    setNovaEmpresa({ nome_fantasia: "", razao_social: "", cnpj: "" })
    alert("Empresa criada com sucesso!")
  }

  async function criarLicenca() {
    if (!novaLicenca.empresa_id) {
      alert("Selecione uma empresa")
      return
    }

    const dataInicio = new Date()
    const dataValidade = new Date()
    dataValidade.setDate(dataValidade.getDate() + novaLicenca.dias_validade)

    const chave = gerarChaveLicenca()

    const { data, error } = await supabase
      .from("licencas_clientes")
      .insert({
        empresa_id: novaLicenca.empresa_id,
        chave_licenca: chave,
        data_inicio: dataInicio.toISOString().split("T")[0],
        data_validade: dataValidade.toISOString().split("T")[0],
        plano: novaLicenca.plano,
        ativo: true
      })
      .select("*, empresas(nome_fantasia)")
      .single()

    if (error) {
      alert("Erro ao criar licença: " + error.message)
      return
    }

    setLicencas([data, ...licencas])
    setNovaLicenca({ empresa_id: "", plano: "BASICO", dias_validade: 30 })
    alert(`Licença criada com sucesso!\n\nChave: ${chave}`)
  }

  async function copiarChave(chave: string) {
    await navigator.clipboard.writeText(chave)
    setCopiado(chave)
    setTimeout(() => setCopiado(null), 2000)
  }

  function gerarSenhaAleatoria(): string {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"
    let senha = ""
    for (let i = 0; i < 8; i++) {
      senha += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return senha
  }

  async function criarUsuarioMaster() {
    if (!novoUsuario.empresa_id || !novoUsuario.nome || !novoUsuario.email) {
      alert("Preencha todos os campos obrigatórios")
      return
    }

    setCriandoUsuario(true)

    try {
      // Gerar senha se não foi informada
      const senhaFinal = novoUsuario.senha || gerarSenhaAleatoria()

      // Chamar API que usa service role para criar usuário confirmado
      const response = await fetch("/api/dev/criar-usuario-master", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          empresa_id: novoUsuario.empresa_id,
          nome: novoUsuario.nome,
          email: novoUsuario.email,
          senha: senhaFinal
        })
      })

      const result = await response.json()

      if (!response.ok) {
        alert(result.error || "Erro ao criar usuário")
        setCriandoUsuario(false)
        return
      }

      // Buscar nome da empresa para exibir
      const empresa = empresas.find(e => e.id === novoUsuario.empresa_id)

      // Mostrar credenciais geradas
      alert(`Usuário Master criado com sucesso!\n\nEmpresa: ${empresa?.nome_fantasia}\nEmail: ${novoUsuario.email}\nSenha: ${senhaFinal}\n\nGuarde essas informações para enviar ao cliente.`)

      // Adicionar à lista
      setUsuariosMaster([
        { ...result.operador, email: novoUsuario.email, empresas: { nome_fantasia: empresa?.nome_fantasia } },
        ...usuariosMaster
      ])

      // Limpar formulário
      setNovoUsuario({
        empresa_id: "",
        nome: "",
        email: "",
        senha: "",
        funcao: "Administrador"
      })

    } catch (error) {
      console.error("Erro ao criar usuário:", error)
      alert("Erro ao criar usuário. Verifique o console.")
    } finally {
      setCriandoUsuario(false)
    }
  }

  function calcularDiasRestantes(dataValidade: string): number {
    const hoje = new Date()
    const validade = new Date(dataValidade)
    const diff = validade.getTime() - hoje.getTime()
    return Math.ceil(diff / (1000 * 60 * 60 * 24))
  }

  async function alterarSenhaUsuario() {
    if (!usuarioSelecionado || !novaSenha) {
      alert("Informe a nova senha")
      return
    }

    setAlterandoSenha(true)

    try {
      const response = await fetch("/api/dev/alterar-senha-master", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          user_id: usuarioSelecionado.user_id,
          nova_senha: novaSenha
        })
      })

      const result = await response.json()

      if (!response.ok) {
        alert(result.error || "Erro ao alterar senha")
        return
      }

      alert(`Senha alterada com sucesso!\n\nUsuario: ${usuarioSelecionado.nome}\nNova Senha: ${novaSenha}\n\nGuarde essas informacoes para enviar ao cliente.`)
      
      setShowAlterarSenhaDialog(false)
      setUsuarioSelecionado(null)
      setNovaSenha("")

    } catch (error) {
      console.error("Erro ao alterar senha:", error)
      alert("Erro ao alterar senha. Verifique o console.")
    } finally {
      setAlterandoSenha(false)
    }
  }

  async function excluirUsuario() {
    if (!usuarioSelecionado) return

    setExcluindoUsuario(true)

    try {
      const response = await fetch("/api/dev/excluir-usuario-master", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          user_id: usuarioSelecionado.auth_user_id,
          operador_id: usuarioSelecionado.id
        })
      })

      const result = await response.json()

      if (!response.ok) {
        alert(result.error || "Erro ao excluir usuario")
        return
      }

      // Remover da lista
      setUsuariosMaster(usuariosMaster.filter(u => u.id !== usuarioSelecionado.id))
      
      alert("Usuario excluido com sucesso!")
      
      setShowExcluirDialog(false)
      setUsuarioSelecionado(null)

    } catch (error) {
      console.error("Erro ao excluir usuario:", error)
      alert("Erro ao excluir usuario. Verifique o console.")
    } finally {
      setExcluindoUsuario(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  if (!isDevEmpresa) {
    return null
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-gradient-to-r from-amber-500 to-orange-500">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard">
                <Button variant="ghost" size="icon" className="text-white hover:bg-white/20">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/20 rounded-lg">
                  <Code2 className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-white">Painel do Desenvolvedor</h1>
                  <p className="text-white/80 text-sm">Gerenciamento de empresas e licenças</p>
                </div>
              </div>
            </div>
            <Badge className="bg-white/20 text-white border-white/30">
              <Shield className="h-3 w-3 mr-1" />
              Modo Desenvolvedor
            </Badge>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-6">
        {/* Cards de Estatísticas */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg">
                  <Building2 className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Empresas</p>
                  <p className="text-2xl font-bold">{empresas.length}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <Key className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Licenças Ativas</p>
                  <p className="text-2xl font-bold">
                    {licencas.filter(l => l.ativo && calcularDiasRestantes(l.data_validade) > 0).length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-amber-100 rounded-lg">
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Vencendo em 7 dias</p>
                  <p className="text-2xl font-bold">
                    {licencas.filter(l => {
                      const dias = calcularDiasRestantes(l.data_validade)
                      return dias > 0 && dias <= 7
                    }).length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Licenças Vencidas</p>
                  <p className="text-2xl font-bold">
                    {licencas.filter(l => calcularDiasRestantes(l.data_validade) <= 0).length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="roteiro" className="space-y-4">
          <TabsList>
            <TabsTrigger value="roteiro">
              <BookOpen className="h-4 w-4 mr-2" />
              Roteiro
            </TabsTrigger>
            <TabsTrigger value="empresas">
              <Building2 className="h-4 w-4 mr-2" />
              Empresas
            </TabsTrigger>
            <TabsTrigger value="licencas">
              <Key className="h-4 w-4 mr-2" />
              Licenças
            </TabsTrigger>
            <TabsTrigger value="usuarios">
              <Users className="h-4 w-4 mr-2" />
              Usuários Master
            </TabsTrigger>
            <TabsTrigger value="correcao">
              <Database className="h-4 w-4 mr-2" />
              Correção de Dados
            </TabsTrigger>
          </TabsList>

          {/* Tab Roteiro */}
          <TabsContent value="roteiro" className="space-y-4">
            <Card>
              <CardHeader className="bg-gradient-to-r from-amber-50 to-orange-50 border-b">
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5 text-amber-600" />
                  Roteiro de Liberação de Licença
                </CardTitle>
                <CardDescription>
                  Passo a passo completo para cadastrar uma nova empresa e gerar a chave de licença
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-6">
                  {/* Passo 1 */}
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold">
                        1
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Cadastrar a Empresa Cliente</h3>
                      <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                        <p className="text-sm text-muted-foreground">Na aba <strong>Empresas</strong>:</p>
                        <ul className="list-disc list-inside text-sm space-y-1 text-muted-foreground">
                          <li>Preencha o <strong>Nome Fantasia</strong> da empresa</li>
                          <li>Preencha a <strong>Razão Social</strong> completa</li>
                          <li>Informe o <strong>CNPJ</strong> no formato 00.000.000/0000-00</li>
                          <li>Clique em <strong>Criar Empresa</strong></li>
                        </ul>
                        <div className="mt-3 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800">
                          <strong>Importante:</strong> A empresa será criada com status "Ativa" automaticamente.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Linha conectora */}
                  <div className="ml-5 w-0.5 h-6 bg-slate-200"></div>

                  {/* Passo 2 */}
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold">
                        2
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Gerar a Chave de Licença</h3>
                      <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                        <p className="text-sm text-muted-foreground">Na aba <strong>Licenças</strong>:</p>
                        <ul className="list-disc list-inside text-sm space-y-1 text-muted-foreground">
                          <li>Selecione a <strong>Empresa</strong> recém-cadastrada</li>
                          <li>Escolha o <strong>Plano</strong> contratado (Básico, Profissional ou Premium)</li>
                          <li>Defina a <strong>Validade</strong> em dias (30, 90, 180, 365...)</li>
                          <li>Clique em <strong>Gerar Licença</strong></li>
                        </ul>
                        <div className="mt-3 p-2 bg-green-50 border border-green-200 rounded text-xs text-green-800">
                          <strong>Resultado:</strong> Uma chave no formato <code className="bg-green-100 px-1 rounded">RET-XXXX-XXXX-XXXX-XXXX</code> será gerada.
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Linha conectora */}
                  <div className="ml-5 w-0.5 h-6 bg-slate-200"></div>

                  {/* Passo 3 */}
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold">
                        3
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Copiar e Enviar a Chave</h3>
                      <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                        <p className="text-sm text-muted-foreground">Na lista de <strong>Licenças Geradas</strong>:</p>
                        <ul className="list-disc list-inside text-sm space-y-1 text-muted-foreground">
                          <li>Localize a licença da empresa</li>
                          <li>Clique no ícone de <strong>Copiar</strong> ao lado da chave</li>
                          <li>Envie a chave para o cliente via e-mail ou WhatsApp</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Linha conectora */}
                  <div className="ml-5 w-0.5 h-6 bg-slate-200"></div>

                  {/* Passo 4 */}
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 rounded-full bg-amber-500 text-white flex items-center justify-center font-bold">
                        4
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Criar Usuário Master (Operador)</h3>
                      <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                        <p className="text-sm text-muted-foreground">No <strong>Cadastro de Operadores</strong> do sistema:</p>
                        <ul className="list-disc list-inside text-sm space-y-1 text-muted-foreground">
                          <li>Acesse <strong>Cadastros &gt; Operadores</strong></li>
                          <li>Clique em <strong>Novo Operador</strong></li>
                          <li>Vincule o operador à empresa do cliente</li>
                          <li>Defina como <strong>Administrador</strong> com todas as permissões</li>
                          <li>Informe o e-mail do cliente como login</li>
                          <li>Gere uma senha temporária e envie junto com a licença</li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* Linha conectora */}
                  <div className="ml-5 w-0.5 h-6 bg-slate-200"></div>

                  {/* Passo 5 */}
                  <div className="flex gap-4">
                    <div className="flex-shrink-0">
                      <div className="w-10 h-10 rounded-full bg-green-500 text-white flex items-center justify-center font-bold">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                    </div>
                    <div className="flex-1">
                      <h3 className="font-semibold text-lg mb-2">Cliente Pronto para Usar</h3>
                      <div className="bg-green-50 rounded-lg p-4 space-y-2 border border-green-200">
                        <p className="text-sm text-green-800">O cliente agora pode:</p>
                        <ul className="list-disc list-inside text-sm space-y-1 text-green-700">
                          <li>Acessar o sistema com o e-mail e senha informados</li>
                          <li>Completar o cadastro da empresa (dados fiscais, endereço, etc.)</li>
                          <li>Cadastrar seus próprios operadores</li>
                          <li>Começar a usar o sistema normalmente</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Informações adicionais */}
                <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card className="bg-blue-50 border-blue-200">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CircleDot className="h-4 w-4 text-blue-600" />
                        <span className="font-semibold text-blue-800">Plano Básico</span>
                      </div>
                      <ul className="text-xs text-blue-700 space-y-1">
                        <li>1 usuário</li>
                        <li>PDV + Retaguarda</li>
                        <li>Suporte por e-mail</li>
                      </ul>
                    </CardContent>
                  </Card>

                  <Card className="bg-purple-50 border-purple-200">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CircleDot className="h-4 w-4 text-purple-600" />
                        <span className="font-semibold text-purple-800">Plano Profissional</span>
                      </div>
                      <ul className="text-xs text-purple-700 space-y-1">
                        <li>5 usuários</li>
                        <li>PDV + Retaguarda + App Vendas</li>
                        <li>Suporte por WhatsApp</li>
                      </ul>
                    </CardContent>
                  </Card>

                  <Card className="bg-amber-50 border-amber-200">
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <CircleDot className="h-4 w-4 text-amber-600" />
                        <span className="font-semibold text-amber-800">Plano Premium</span>
                      </div>
                      <ul className="text-xs text-amber-700 space-y-1">
                        <li>Usuários ilimitados</li>
                        <li>Todos os módulos</li>
                        <li>Suporte prioritário 24h</li>
                      </ul>
                    </CardContent>
                  </Card>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab Empresas */}
          <TabsContent value="empresas" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Cadastrar Nova Empresa</CardTitle>
                <CardDescription>Adicione uma nova empresa ao sistema</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Label>Nome Fantasia</Label>
                    <Input
                      value={novaEmpresa.nome_fantasia}
                      onChange={(e) => setNovaEmpresa({ ...novaEmpresa, nome_fantasia: e.target.value })}
                      placeholder="Nome fantasia"
                    />
                  </div>
                  <div>
                    <Label>Razão Social</Label>
                    <Input
                      value={novaEmpresa.razao_social}
                      onChange={(e) => setNovaEmpresa({ ...novaEmpresa, razao_social: e.target.value })}
                      placeholder="Razão social"
                    />
                  </div>
                  <div>
                    <Label>CNPJ</Label>
                    <Input
                      value={novaEmpresa.cnpj}
                      onChange={(e) => setNovaEmpresa({ ...novaEmpresa, cnpj: e.target.value })}
                      placeholder="00.000.000/0000-00"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={criarEmpresa} className="w-full">
                      <Plus className="h-4 w-4 mr-2" />
                      Criar Empresa
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Empresas Cadastradas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {empresas.map((empresa) => (
                    <div
                      key={empresa.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <Building2 className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">{empresa.nome_fantasia}</p>
                          <p className="text-sm text-muted-foreground">{empresa.cnpj}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {empresa.empresa_desenvolvedora && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                            <Code2 className="h-3 w-3 mr-1" />
                            Desenvolvedora
                          </Badge>
                        )}
                        <Badge variant={empresa.ativo ? "default" : "secondary"}>
                          {empresa.ativo ? "Ativa" : "Inativa"}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab Licenças */}
          <TabsContent value="licencas" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Gerar Nova Licença</CardTitle>
                <CardDescription>Crie uma chave de licença para uma empresa</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Label>Empresa</Label>
                    <select
                      className="w-full h-10 px-3 border rounded-md"
                      value={novaLicenca.empresa_id}
                      onChange={(e) => setNovaLicenca({ ...novaLicenca, empresa_id: e.target.value })}
                    >
                      <option value="">Selecione...</option>
                      {empresas.map((empresa) => (
                        <option key={empresa.id} value={empresa.id}>
                          {empresa.nome_fantasia || empresa.razao_social}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Plano</Label>
                    <select
                      className="w-full h-10 px-3 border rounded-md"
                      value={novaLicenca.plano}
                      onChange={(e) => setNovaLicenca({ ...novaLicenca, plano: e.target.value })}
                    >
                      <option value="BASICO">Básico</option>
                      <option value="PROFISSIONAL">Profissional</option>
                      <option value="PREMIUM">Premium</option>
                    </select>
                  </div>
                  <div>
                    <Label>Validade (dias)</Label>
                    <Input
                      type="number"
                      value={novaLicenca.dias_validade}
                      onChange={(e) => setNovaLicenca({ ...novaLicenca, dias_validade: parseInt(e.target.value) || 30 })}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={criarLicenca} className="w-full">
                      <Key className="h-4 w-4 mr-2" />
                      Gerar Licença
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Licenças Geradas</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {licencas.map((licenca) => {
                    const diasRestantes = calcularDiasRestantes(licenca.data_validade)
                    return (
                      <div
                        key={licenca.id}
                        className="flex items-center justify-between p-3 border rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <Key className="h-5 w-5 text-muted-foreground" />
                          <div>
                            <p className="font-medium font-mono">{licenca.chave_licenca}</p>
                            <p className="text-sm text-muted-foreground">
                              {licenca.empresas?.nome_fantasia} - {licenca.plano}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => copiarChave(licenca.chave_licenca)}
                          >
                            {copiado === licenca.chave_licenca ? (
                              <Check className="h-4 w-4 text-green-500" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </Button>
                          <Badge
                            variant={diasRestantes > 7 ? "default" : diasRestantes > 0 ? "secondary" : "destructive"}
                          >
                            {diasRestantes > 0 ? `${diasRestantes} dias` : "Vencida"}
                          </Badge>
                        </div>
                      </div>
                    )
                  })}
                  {licencas.length === 0 && (
                    <p className="text-center text-muted-foreground py-4">
                      Nenhuma licença gerada ainda
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab Usuários Master */}
          <TabsContent value="usuarios" className="space-y-4">
            <Card>
              <CardHeader className="bg-gradient-to-r from-green-50 to-emerald-50 border-b">
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-green-600" />
                  Criar Usuário Master
                </CardTitle>
                <CardDescription>
                  Crie o usuário administrador principal para cada empresa cliente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                  <div>
                    <Label>Empresa *</Label>
                    <select
                      className="w-full h-10 px-3 border rounded-md bg-background"
                      value={novoUsuario.empresa_id}
                      onChange={(e) => setNovoUsuario({ ...novoUsuario, empresa_id: e.target.value })}
                    >
                      <option value="">Selecione...</option>
                      {empresas.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.nome_fantasia}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Nome Completo *</Label>
                    <Input
                      value={novoUsuario.nome}
                      onChange={(e) => setNovoUsuario({ ...novoUsuario, nome: e.target.value })}
                      placeholder="Nome do administrador"
                    />
                  </div>
                  <div>
                    <Label>E-mail *</Label>
                    <Input
                      type="email"
                      value={novoUsuario.email}
                      onChange={(e) => setNovoUsuario({ ...novoUsuario, email: e.target.value })}
                      placeholder="email@empresa.com"
                    />
                  </div>
                  <div>
                    <Label>Senha (opcional)</Label>
                    <Input
                      type="text"
                      value={novoUsuario.senha}
                      onChange={(e) => setNovoUsuario({ ...novoUsuario, senha: e.target.value })}
                      placeholder="Auto-gerada se vazio"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button 
                      onClick={criarUsuarioMaster} 
                      className="w-full bg-green-600 hover:bg-green-700"
                      disabled={criandoUsuario}
                    >
                      <Plus className="h-4 w-4 mr-2" />
                      {criandoUsuario ? "Criando..." : "Criar Usuário"}
                    </Button>
                  </div>
                </div>
                <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                  <strong>Importante:</strong> O usuário master terá acesso total ao sistema da empresa e será responsável por criar os demais usuários. Guarde as credenciais para enviar ao cliente.
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Usuários Master Cadastrados</CardTitle>
                <CardDescription>
                  Lista de todos os administradores criados para as empresas
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {usuariosMaster.map((usuario) => (
                    <div
                      key={usuario.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                          <Shield className="h-5 w-5 text-green-600" />
                        </div>
                        <div>
                          <p className="font-medium">{usuario.nome}</p>
                          <p className="text-sm text-muted-foreground">{usuario.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-sm font-medium">{usuario.empresas?.nome_fantasia || "Sem empresa"}</p>
                          <p className="text-xs text-muted-foreground">{usuario.role === "admin" ? "Administrador" : usuario.role}</p>
                        </div>
                        <Badge variant={usuario.ativo ? "default" : "secondary"}>
                          {usuario.ativo ? "Ativo" : "Inativo"}
                        </Badge>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setUsuarioSelecionado(usuario)
                                setNovaSenha(gerarSenhaAleatoria())
                                setShowAlterarSenhaDialog(true)
                              }}
                            >
                              <KeyRound className="h-4 w-4 mr-2" />
                              Alterar Senha
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setUsuarioSelecionado(usuario)
                                setShowExcluirDialog(true)
                              }}
                              className="text-red-600 focus:text-red-600"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Excluir Usuario
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  ))}
                  {usuariosMaster.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>Nenhum usuário master cadastrado</p>
                      <p className="text-sm">Crie o primeiro usuário usando o formulário acima</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tab Correção de Dados */}
          <TabsContent value="correcao" className="space-y-4">
            <CorrecaoDados />
          </TabsContent>
        </Tabs>
      </div>

      {/* Dialog Alterar Senha */}
      <Dialog open={showAlterarSenhaDialog} onOpenChange={setShowAlterarSenhaDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-600" />
              Alterar Senha do Usuario
            </DialogTitle>
            <DialogDescription>
              Defina uma nova senha para o usuario <strong>{usuarioSelecionado?.nome}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div>
              <Label>Usuario</Label>
              <Input value={usuarioSelecionado?.nome || ""} disabled className="bg-slate-100" />
            </div>
            <div>
              <Label>E-mail</Label>
              <Input value={usuarioSelecionado?.email || ""} disabled className="bg-slate-100" />
            </div>
            <div>
              <Label>Nova Senha</Label>
              <div className="flex gap-2">
                <Input
                  type="text"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="Digite a nova senha"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNovaSenha(gerarSenhaAleatoria())}
                >
                  Gerar
                </Button>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAlterarSenhaDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={alterarSenhaUsuario}
              disabled={alterandoSenha || !novaSenha}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {alterandoSenha ? "Alterando..." : "Alterar Senha"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Excluir Usuario */}
      <Dialog open={showExcluirDialog} onOpenChange={setShowExcluirDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              Excluir Usuario
            </DialogTitle>
            <DialogDescription>
              Tem certeza que deseja excluir o usuario <strong>{usuarioSelecionado?.nome}</strong>?
              Esta acao nao pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">
                <strong>Atencao:</strong> Ao excluir este usuario, ele perdera acesso ao sistema permanentemente.
                Todos os dados relacionados a este usuario serao mantidos, mas ele nao podera mais fazer login.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExcluirDialog(false)}>
              Cancelar
            </Button>
            <Button
              onClick={excluirUsuario}
              disabled={excluindoUsuario}
              variant="destructive"
            >
              {excluindoUsuario ? "Excluindo..." : "Excluir Usuario"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// Wrapper com Suspense para useSearchParams
export default function DesenvolvedorPageWrapper() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-900 flex items-center justify-center text-white">Carregando...</div>}>
      <DesenvolvedorPage />
    </Suspense>
  )
}
