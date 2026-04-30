"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  ArrowLeft, 
  Package, 
  Barcode, 
  Plus, 
  Minus, 
  Check, 
  Search,
  Trash2,
  Send,
  LogOut,
  ClipboardList,
  QrCode,
  Building2,
  X,
  CheckCircle2,
  AlertCircle,
  Camera,
  Loader2
} from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { toast } from "sonner"
import Image from "next/image"
import QRCode from "qrcode"

interface ProdutoContagem {
  id: string
  codigo: string
  codigo_barras: string
  descricao: string
  quantidade_sistema: number
  quantidade_contada: number
  unidade: string
  registro_id?: number // ID único para cada lançamento (permite mesmo produto várias vezes)
}

interface Produto {
  id: string
  codigo: string
  codigo_barras?: string
  descricao: string
  estoque_atual: number
  unidade?: string
}

interface Filial {
  id: string
  nome: string
  codigo: string
}

interface TipoMovimentacao {
  id: number
  codigo: number
  descricao: string
  tipo: string
}

export default function BalancoContagemPage() {
  const router = useRouter()
  const [usuario, setUsuario] = useState<any>(null)
  const [empresa, setEmpresa] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [codigoBusca, setCodigoBusca] = useState("")
  const [produtosContados, setProdutosContados] = useState<ProdutoContagem[]>([])
  const [produtoAtual, setProdutoAtual] = useState<ProdutoContagem | null>(null)
  const [quantidadeInput, setQuantidadeInput] = useState("")
  const [buscando, setBuscando] = useState(false)
  
  // Estados para busca de produtos (igual BuscaProdutoDialog)
  const [todosProdutos, setTodosProdutos] = useState<Produto[]>([])
  const [produtosFiltrados, setProdutosFiltrados] = useState<Produto[]>([])
  const [showBuscaDialog, setShowBuscaDialog] = useState(false)
  const [indiceFocado, setIndiceFocado] = useState(-1)
  
  // Estados para finalização
  const [showFinalizarDialog, setShowFinalizarDialog] = useState(false)
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [tiposMovimentacao, setTiposMovimentacao] = useState<TipoMovimentacao[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [tipoMovimentoSelecionado, setTipoMovimentoSelecionado] = useState<string>("")
  const [enviando, setEnviando] = useState(false)
  
  // QR Code
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("")
  const [showQrDialog, setShowQrDialog] = useState(false)
  
  // Upload de foto do produto
  const [uploadandoFoto, setUploadandoFoto] = useState(false)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  
  const inputRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLDivElement>(null)

  // Carregar dados iniciais
  useEffect(() => {
    const carregarDados = async () => {
      const usuarioData = localStorage.getItem("inventario_usuario")
      if (!usuarioData) {
        router.push("/app-inventario/login")
        return
      }
      
      const user = JSON.parse(usuarioData)
      setUsuario(user)
      
      const supabase = createClient()
      
      // Carregar dados da empresa (logo, slug)
      const { data: empresaData } = await supabase
        .from("empresas")
        .select("id, razao_social, nome_fantasia, logo_url, slug")
        .eq("id", user.empresa_id)
        .single()
      
      if (empresaData) {
        setEmpresa(empresaData)
        
        // Gerar QR Code com slug
        const baseUrl = typeof window !== "undefined" ? window.location.origin : ""
        const appUrl = empresaData.slug 
          ? `${baseUrl}/${empresaData.slug}/app-inventario/Balanco`
          : `${baseUrl}/app-inventario/Balanco`
        
        try {
          const qr = await QRCode.toDataURL(appUrl, { width: 256, margin: 2 })
          setQrCodeUrl(qr)
        } catch (err) {
          console.error("Erro ao gerar QR Code:", err)
        }
      }
      
      // Carregar filiais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, nome, codigo")
        .eq("empresa_id", user.empresa_id)
        .eq("ativa", true)
        .order("codigo")
      
      if (filiaisData) setFiliais(filiaisData)
      
      // Carregar TODOS os tipos de movimentação ativos
      const { data: tiposData, error: tiposError } = await supabase
        .from("tipos_movimentacao")
        .select("id, codigo, descricao, tipo, operacao")
        .eq("ativo", true)
        .order("codigo")
      
      console.log("[v0] Tipos de movimentação carregados:", tiposData?.length, tiposError)
      
      if (tiposData && tiposData.length > 0) {
        setTiposMovimentacao(tiposData)
        
        // Pré-selecionar automaticamente o tipo de AJUSTE DE INVENTÁRIO se existir
        const tipoAjuste = tiposData.find(t => 
          t.descricao?.toUpperCase().includes("INVENTARIO") ||
          t.descricao?.toUpperCase().includes("AJUSTE") ||
          t.codigo === 6
        )
        if (tipoAjuste) {
          setTipoMovimentoSelecionado(tipoAjuste.id.toString())
        }
      }
      
      // Carregar TODOS os produtos para busca local
      let todosProdutosCarregados: Produto[] = []
      let offset = 0
      const pageSize = 1000
      let hasMore = true
      
      while (hasMore) {
        const { data } = await supabase
          .from("produtos")
          .select("id, codigo, codigo_barras, descricao, estoque_atual, unidade")
          .eq("empresa_id", user.empresa_id)
          .eq("ativo", true)
          .order("codigo", { ascending: true })
          .range(offset, offset + pageSize - 1)
        
        if (data && data.length > 0) {
          todosProdutosCarregados = [...todosProdutosCarregados, ...data]
          offset += pageSize
          hasMore = data.length === pageSize
        } else {
          hasMore = false
        }
      }
      
      setTodosProdutos(todosProdutosCarregados)
      
      // Carregar contagens salvas localmente
      const contagensSalvas = localStorage.getItem("inventario_contagens")
      if (contagensSalvas) {
        setProdutosContados(JSON.parse(contagensSalvas))
      }
      
      setLoading(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
    
    carregarDados()
  }, [router])

  // Salvar contagens no localStorage sempre que mudar
  useEffect(() => {
    if (produtosContados.length > 0) {
      localStorage.setItem("inventario_contagens", JSON.stringify(produtosContados))
    }
  }, [produtosContados])

  // Filtrar produtos LOCALMENTE enquanto digita (igual BuscaProdutoDialog)
  useEffect(() => {
    if (codigoBusca.length >= 1) {
      const termo = codigoBusca.toLowerCase().trim()
      
      // Primeiro buscar correspondência EXATA (código ou código de barras)
      const exatos = todosProdutos.filter(
        (p) =>
          p.codigo?.toLowerCase() === termo ||
          p.codigo_barras?.toLowerCase() === termo
      )
      
      // Se encontrou exato, retornar apenas ele
      if (exatos.length > 0) {
        setProdutosFiltrados(exatos)
        setIndiceFocado(0)
        return
      }
      
      // Caso contrário, fazer busca parcial
      const filtrados = todosProdutos.filter(
        (p) =>
          p.codigo?.toLowerCase().includes(termo) ||
          p.codigo_barras?.toLowerCase().includes(termo) ||
          p.descricao?.toLowerCase().includes(termo)
      )
      
      setProdutosFiltrados(filtrados.slice(0, 50))
      setIndiceFocado(filtrados.length > 0 ? 0 : -1)
    } else {
      setProdutosFiltrados([])
      setIndiceFocado(-1)
    }
  }, [codigoBusca, todosProdutos])

  const selecionarProduto = (produto: Produto) => {
    // SEMPRE criar um novo registro para contagem
    // O mesmo produto pode estar em vários lugares diferentes
    // Cada leitura é um novo lançamento, na hora de finalizar soma tudo
    setProdutoAtual({
      id: produto.id,
      codigo: produto.codigo,
      codigo_barras: produto.codigo_barras || "",
      descricao: produto.descricao,
      quantidade_sistema: produto.estoque_atual || 0,
      quantidade_contada: 0,
      unidade: produto.unidade || "UN",
      registro_id: Date.now() // ID único para cada registro/lançamento
    })
    setQuantidadeInput("")
    
    setCodigoBusca("")
    setShowBuscaDialog(false)
  }

  // Efeito para scroll automático quando o índice focado muda
  useEffect(() => {
    if (indiceFocado >= 0 && listaRef.current) {
      const item = listaRef.current.children[indiceFocado] as HTMLElement
      if (item) {
        item.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      }
    }
  }, [indiceFocado])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (produtosFiltrados.length === 0) return
    
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setIndiceFocado(prev => Math.min(prev + 1, produtosFiltrados.length - 1))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setIndiceFocado(prev => Math.max(prev - 1, 0))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (indiceFocado >= 0 && produtosFiltrados[indiceFocado]) {
        selecionarProduto(produtosFiltrados[indiceFocado])
      }
    }
  }

  const confirmarContagem = () => {
    if (!produtoAtual) return
    
    const qtd = parseFloat(quantidadeInput) || 0
    const produtoAtualizado = { 
      ...produtoAtual, 
      quantidade_contada: qtd,
      registro_id: produtoAtual.registro_id || Date.now() // Garantir ID único
    }
    
    // SEMPRE adiciona como NOVO registro na lista
    // O mesmo produto pode estar em vários lugares diferentes
    // A soma será feita apenas no momento do envio/finalização
    setProdutosContados([produtoAtualizado, ...produtosContados])
    
    toast.success("Contagem registrada!")
    setProdutoAtual(null)
    setQuantidadeInput("")
    inputRef.current?.focus()
  }

  const removerContagem = (registroId: number) => {
    // Remove pelo registro_id único (não pelo id do produto)
    setProdutosContados(produtosContados.filter(p => p.registro_id !== registroId))
    toast.info("Contagem removida")
  }

  // Função para tirar/enviar foto do produto
  const handleFotoCapture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file || !produtoAtual) return
    
    setUploadandoFoto(true)
    
    try {
      const formData = new FormData()
      formData.append("file", file)
      formData.append("produto_id", produtoAtual.id)
      formData.append("empresa_id", usuario?.empresa_id || "")
      
      const response = await fetch("/api/produtos/upload-imagem", {
        method: "POST",
        body: formData
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Erro ao enviar imagem")
      }
      
      const data = await response.json()
      toast.success("Foto adicionada ao produto!")
      
    } catch (error: any) {
      console.error("[v0] Erro upload foto:", error)
      toast.error(error.message || "Erro ao enviar foto")
    } finally {
      setUploadandoFoto(false)
      // Limpar input para permitir enviar a mesma foto novamente
      if (cameraInputRef.current) {
        cameraInputRef.current.value = ""
      }
    }
  }

  // Calcular totais agrupados por produto (para envio)
  const produtosAgrupados = useMemo(() => {
    const grupos: { [key: string]: ProdutoContagem } = {}
    
    produtosContados.forEach(p => {
      if (grupos[p.id]) {
        grupos[p.id].quantidade_contada += p.quantidade_contada
      } else {
        grupos[p.id] = { ...p }
      }
    })
    
    return Object.values(grupos)
  }, [produtosContados])

  const finalizarInventario = async () => {
    if (!filialSelecionada) {
      toast.error("Selecione uma filial")
      return
    }
    
    if (!tipoMovimentoSelecionado) {
      toast.error("Selecione o tipo de movimento")
      return
    }
    
    if (produtosAgrupados.length === 0) {
      toast.error("Nenhum produto contado")
      return
    }
    
    setEnviando(true)
    const supabase = createClient()
    
    try {
      // Gerar nome do balanço
      const dataAtual = new Date()
      const nomeBalanco = `BALANCO_${dataAtual.toISOString().split('T')[0]}_${usuario?.nome?.toUpperCase().replace(/\s/g, '_') || 'OPERADOR'}`
      const codigoInventario = `INV-${Date.now()}`
      
      console.log("[v0] Iniciando finalização do inventário", {
        nomeBalanco,
        codigoInventario,
        totalProdutos: produtosAgrupados.length,
        filialId: filialSelecionada,
        tipoMovimento: tipoMovimentoSelecionado
      })
      
      // Criar registro de inventário - apenas campos confirmados na tabela
      const inventarioData = {
        codigo: codigoInventario,
        data_inicio: dataAtual.toISOString(),
        status: "EM_ANDAMENTO",
        descricao: `Balanço ${nomeBalanco}`,
        nome_balanco: nomeBalanco,
        total_itens: produtosAgrupados.length,
        total_produtos: produtosAgrupados.length,
        responsavel_app: usuario?.nome || "Operador",
        observacoes: `Inventário via App. Filial: ${filiais.find(f => f.id === filialSelecionada)?.nome || ''}`
      }
      
      console.log("[v0] Inserindo inventário:", JSON.stringify(inventarioData))
      
      const { data: inventario, error: errInv } = await supabase
        .from("inventarios")
        .insert(inventarioData)
        .select()
        .single()
      
      if (errInv) {
        console.error("[v0] ERRO inventário:", errInv.message, errInv.details, errInv.hint)
        toast.error(`Erro: ${errInv.message}`)
        throw errInv
      }
      
      console.log("[v0] Inventário criado:", inventario)
      
      // Inserir itens do inventário (agrupados)
      const itens = produtosAgrupados.map(p => ({
        inventario_id: inventario.id,
        produto_id: p.id,
        codigo_produto: p.codigo,
        quantidade_sistema: p.quantidade_sistema,
        quantidade_contada: p.quantidade_contada,
        divergencia: p.quantidade_contada - p.quantidade_sistema,
        data_contagem: dataAtual.toISOString()
      }))
      
      console.log("[v0] Itens do inventário:", itens)
      
      const { error: errItens } = await supabase
        .from("inventarios_itens")
        .insert(itens)
      
      if (errItens) {
        console.error("[v0] ERRO itens:", errItens.message, errItens.details)
        toast.error(`Erro itens: ${errItens.message}`)
        throw errItens
      }
      
      console.log("[v0] Itens inseridos com sucesso")
      
      // Registrar no histórico de estoque para cada produto
      for (const produto of produtosAgrupados) {
        const diferenca = produto.quantidade_contada - produto.quantidade_sistema
        
        // Só registra histórico se houver diferença
        if (diferenca !== 0) {
          const historicoData: Record<string, any> = {
            empresa_id: usuario.empresa_id,
            filial_id: filialSelecionada,
            produto_id: produto.id,
            tipo_movimento_id: parseInt(tipoMovimentoSelecionado),
            tipo: diferenca >= 0 ? "ENTRADA" : "SAIDA",
            quantidade: Math.abs(diferenca),
            saldo_anterior: produto.quantidade_sistema,
            saldo_posterior: produto.quantidade_contada,
            origem: "INVENTARIO",
            nome_balanco: nomeBalanco,
            numero_documento: codigoInventario,
            observacao: `Ajuste de inventário - Operador: ${usuario?.nome || 'App'}`
          }
          
          // Adiciona usuario_id apenas se for um UUID válido (do auth)
          if (usuario?.auth_user_id) {
            historicoData.usuario_id = usuario.auth_user_id
          }
          
          console.log("[v0] Inserindo histórico para produto:", produto.codigo, historicoData)
          
          const { error: errHist } = await supabase.from("estoque_historico").insert(historicoData)
          
          if (errHist) {
            console.error("[v0] Erro ao inserir histórico:", errHist)
            // Continua mesmo com erro no histórico
          }
        }
        
        // Atualizar estoque do produto
        const { error: errUpdate } = await supabase
          .from("produtos")
          .update({ 
            estoque_atual: produto.quantidade_contada,
            updated_at: dataAtual.toISOString()
          })
          .eq("id", produto.id)
        
        if (errUpdate) {
          console.error("[v0] Erro ao atualizar estoque:", errUpdate)
        }
      }
      
      // Atualizar status do inventário
      await supabase
        .from("inventarios")
        .update({ 
          status: "CONCLUIDO",
          data_conclusao: dataAtual.toISOString()
        })
        .eq("id", inventario.id)
      
      console.log("[v0] Inventário finalizado com sucesso!")
      
      // Limpar contagens locais
      localStorage.removeItem("inventario_contagens")
      setProdutosContados([])
      setShowFinalizarDialog(false)
      
      toast.success(`Inventario finalizado com sucesso! ${produtosAgrupados.length} produtos atualizados.`)
    } catch (err: any) {
      console.error("Erro ao finalizar inventário:", err)
      toast.error("Erro ao finalizar: " + (err.message || "Tente novamente"))
    } finally {
      setEnviando(false)
    }
  }

  const handleLogout = () => {
    localStorage.removeItem("inventario_usuario")
    localStorage.removeItem("inventario_contagens")
    router.push("/app-inventario/login")
  }

  const handleVoltar = () => {
    router.push("/dashboard")
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header com Logo da Empresa */}
      <header className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {empresa?.logo_url ? (
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-white">
                <Image 
                  src={empresa.logo_url} 
                  alt={empresa.nome_fantasia || "Logo"} 
                  width={40} 
                  height={40}
                  className="object-contain"
                />
              </div>
            ) : (
              <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                <ClipboardList className="w-6 h-6" />
              </div>
            )}
            <div>
              <h1 className="font-bold">Balanco/Inventario</h1>
              <p className="text-xs text-purple-200">{usuario?.nome || "Usuario"}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => setShowQrDialog(true)} 
              className="text-white hover:bg-white/20" 
              title="QR Code do App"
            >
              <QrCode className="w-4 h-4" />
            </Button>
            <span className="text-sm bg-white/20 px-3 py-1 rounded-full">
              {produtosContados.length} itens
            </span>
            <Button variant="ghost" size="sm" onClick={handleVoltar} className="text-white hover:bg-white/20" title="Voltar ao sistema">
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={handleLogout} className="text-white hover:bg-white/20" title="Sair">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-4 max-w-2xl">
        {/* Busca de Produto */}
        <Card className="mb-4">
          <CardContent className="pt-4">
            <div className="relative">
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Input
                    ref={inputRef}
                    placeholder="Codigo, codigo de barras ou descricao..."
                    value={codigoBusca}
                    onChange={(e) => setCodigoBusca(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onFocus={() => codigoBusca.length > 0 && setShowBuscaDialog(true)}
                    className="text-lg h-12"
                    autoFocus
                  />
                </div>
                <Button 
                  onClick={() => setShowBuscaDialog(true)} 
                  className="h-12 px-6 bg-purple-600 hover:bg-purple-700"
                >
                  <Search className="w-5 h-5" />
                </Button>
              </div>
              
              {/* Lista de resultados (dropdown) */}
              {codigoBusca.length > 0 && produtosFiltrados.length > 0 && (
                <div 
                  ref={listaRef}
                  className="absolute top-full left-0 right-0 mt-1 bg-white border rounded-lg shadow-lg z-40 max-h-64 overflow-y-auto"
                >
                  {produtosFiltrados.map((produto, index) => (
                    <button
                      key={produto.id}
                      type="button"
                      onClick={() => selecionarProduto(produto)}
                      className={`w-full text-left px-4 py-3 border-b last:border-b-0 hover:bg-purple-50 transition-colors ${
                        index === indiceFocado ? "bg-purple-100" : ""
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{produto.descricao}</p>
                          <p className="text-xs text-gray-500">
                            Cod: {produto.codigo} | Barras: {produto.codigo_barras || "N/A"}
                          </p>
                        </div>
                        <div className="text-right ml-2">
                          <p className="text-sm font-semibold text-purple-600">{produto.estoque_atual || 0}</p>
                          <p className="text-xs text-gray-400">{produto.unidade || "UN"}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Produto Atual para Contagem */}
        {produtoAtual && (
          <Card className="mb-4 border-2 border-purple-500 bg-purple-50">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg flex items-center gap-2">
                <Package className="w-5 h-5 text-purple-600" />
                {produtoAtual.descricao}
              </CardTitle>
              <CardDescription>
                Codigo: {produtoAtual.codigo} | Barras: {produtoAtual.codigo_barras || "N/A"}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-white rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Estoque Sistema</p>
                  <p className="text-2xl font-bold text-gray-700">{produtoAtual.quantidade_sistema}</p>
                  <p className="text-xs text-gray-400">{produtoAtual.unidade}</p>
                </div>
                <div className="bg-white rounded-lg p-3 text-center">
                  <p className="text-xs text-gray-500">Quantidade Contada</p>
                  <Input
                    type="number"
                    value={quantidadeInput}
                    onChange={(e) => setQuantidadeInput(e.target.value)}
                    className="text-2xl font-bold text-center h-auto py-1 border-2 border-purple-300"
                    placeholder="0"
                    autoFocus
                  />
                  <p className="text-xs text-gray-400">{produtoAtual.unidade}</p>
                </div>
              </div>
              
              {/* Botões de incremento rápido */}
              <div className="flex gap-2 mb-4">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setQuantidadeInput((prev) => Math.max(0, parseFloat(prev || "0") - 1).toString())}
                >
                  <Minus className="w-5 h-5" />
                </Button>
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setQuantidadeInput((prev) => (parseFloat(prev || "0") + 1).toString())}
                >
                  <Plus className="w-5 h-5" />
                </Button>
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setQuantidadeInput((prev) => (parseFloat(prev || "0") + 10).toString())}
                >
                  +10
                </Button>
                {/* Botão Câmera */}
                <Button 
                  variant="outline" 
                  className="flex-1 border-purple-300 text-purple-600 hover:bg-purple-100"
                  onClick={() => cameraInputRef.current?.click()}
                  disabled={uploadandoFoto}
                  title="Tirar foto do produto"
                >
                  {uploadandoFoto ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Camera className="w-5 h-5" />
                  )}
                </Button>
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFotoCapture}
                  className="hidden"
                />
              </div>
              
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => {
                    setProdutoAtual(null)
                    setQuantidadeInput("")
                    inputRef.current?.focus()
                  }}
                >
                  Cancelar
                </Button>
                <Button 
                  className="flex-1 bg-green-600 hover:bg-green-700"
                  onClick={confirmarContagem}
                >
                  <Check className="w-5 h-5 mr-2" />
                  Confirmar
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Lista de Produtos Contados */}
        {produtosContados.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Produtos Contados ({produtosContados.length})</CardTitle>
                <Button 
                  onClick={() => setShowFinalizarDialog(true)} 
                  className="bg-green-600 hover:bg-green-700"
                >
                  <Send className="w-4 h-4 mr-2" />
                  Finalizar Inventario
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y max-h-[400px] overflow-y-auto">
                {produtosContados.map((produto, index) => {
                  const diferenca = produto.quantidade_contada - produto.quantidade_sistema
                  return (
                    <div 
                      key={produto.registro_id || `${produto.id}-${index}`} 
                      className="p-3 flex items-center justify-between hover:bg-gray-50"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{produto.descricao}</p>
                        <p className="text-xs text-gray-500">{produto.codigo}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="font-bold">{produto.quantidade_contada}</p>
                          <p className={`text-xs ${diferenca === 0 ? 'text-green-600' : diferenca > 0 ? 'text-blue-600' : 'text-red-600'}`}>
                            {diferenca === 0 ? 'OK' : diferenca > 0 ? `+${diferenca}` : diferenca}
                          </p>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removerContagem(produto.registro_id!)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Mensagem quando não há contagens */}
        {produtosContados.length === 0 && !produtoAtual && (
          <Card className="text-center py-12">
            <CardContent>
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Barcode className="w-8 h-8 text-gray-400" />
              </div>
              <h3 className="font-medium text-gray-700 mb-2">Nenhum produto contado</h3>
              <p className="text-sm text-gray-500">
                Digite o codigo, codigo de barras ou descricao para buscar produtos
              </p>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Dialog de QR Code */}
      <Dialog open={showQrDialog} onOpenChange={setShowQrDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="w-5 h-5 text-purple-600" />
              QR Code do App
            </DialogTitle>
            <DialogDescription>
              Escaneie este codigo com seu celular para acessar o aplicativo de inventario
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center py-4">
            {empresa?.logo_url && (
              <div className="mb-4">
                <Image 
                  src={empresa.logo_url} 
                  alt={empresa.nome_fantasia || "Logo"} 
                  width={80} 
                  height={80}
                  className="rounded-lg"
                />
              </div>
            )}
            {qrCodeUrl && (
              <Image 
                src={qrCodeUrl} 
                alt="QR Code" 
                width={256} 
                height={256}
                className="rounded-lg border"
              />
            )}
            <p className="text-sm text-center text-gray-500 mt-4">
              {empresa?.nome_fantasia || empresa?.razao_social || "Empresa"}
            </p>
            <p className="text-xs text-center text-gray-400">
              {empresa?.slug ? `/${empresa.slug}/app-inventario/Balanco` : "/app-inventario/Balanco"}
            </p>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de Finalização */}
      <Dialog open={showFinalizarDialog} onOpenChange={setShowFinalizarDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-green-600" />
              Finalizar Inventario
            </DialogTitle>
            <DialogDescription>
              Configure as opcoes para finalizar o inventario e atualizar o estoque
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {/* Resumo */}
            <div className="bg-purple-50 p-4 rounded-lg">
              <p className="text-sm text-gray-600 mb-2">Resumo do Inventario</p>
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-purple-600">{produtosAgrupados.length}</p>
                  <p className="text-xs text-gray-500">Produtos diferentes</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-purple-600">
                    {produtosAgrupados.reduce((acc, p) => acc + p.quantidade_contada, 0)}
                  </p>
                  <p className="text-xs text-gray-500">Total contado</p>
                </div>
              </div>
            </div>
            
            {/* Seleção de Filial */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <Building2 className="w-4 h-4" />
                Filial
              </Label>
              <Select value={filialSelecionada} onValueChange={setFilialSelecionada}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione a filial" />
                </SelectTrigger>
                <SelectContent>
                  {filiais.map(filial => (
                    <SelectItem key={filial.id} value={filial.id}>
                      {filial.codigo} - {filial.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Tipo de Movimento */}
            <div className="space-y-2">
              <Label className="flex items-center gap-2">
                <ClipboardList className="w-4 h-4" />
                Tipo de Movimento
              </Label>
              <Select value={tipoMovimentoSelecionado} onValueChange={setTipoMovimentoSelecionado}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent>
                  {tiposMovimentacao.map(tipo => (
                    <SelectItem key={tipo.id} value={tipo.id.toString()}>
                      {tipo.codigo} - {tipo.descricao}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Aviso */}
            <div className="flex items-start gap-2 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
              <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-yellow-800">
                <p className="font-medium">Atencao!</p>
                <p>Esta acao ira atualizar o estoque dos produtos conforme as quantidades contadas. Esta acao nao pode ser desfeita.</p>
              </div>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFinalizarDialog(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={finalizarInventario} 
              disabled={enviando || !filialSelecionada || !tipoMovimentoSelecionado}
              className="bg-green-600 hover:bg-green-700"
            >
              {enviando ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  Finalizando...
                </>
              ) : (
                <>
                  <Check className="w-4 h-4 mr-2" />
                  Finalizar e Atualizar Estoque
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
