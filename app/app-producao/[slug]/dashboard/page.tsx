"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { 
  Factory, LogOut, RefreshCw, Search, Play, Square, CheckCircle2, 
  Clock, Package, ChevronRight, Edit, AlertCircle, Camera, X, Share2, ChevronLeft, Image, Eye, Check, Truck, FileText
} from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface EtapaFoto {
  id: number
  url: string
  legenda: string | null
  nome_arquivo: string | null
  ordem_exibicao: number
}

interface OrdemEtapa {
  id: string
  etapa_id: string
  etapa_nome: string
  ordem_etapa: number
  status: string
  inicio: string | null
  fim: string | null
}

interface Ordem {
  id: string
  numero: number
  sufixo?: string
  descricao: string
  status: string
  quantidade_solicitada: number
  quantidade_produzida: number
  ordens_producao_etapas?: OrdemEtapa[]
}

export default function DashboardProducaoPage() {
  const router = useRouter()
  const params = useParams()
  const slug = typeof params?.slug === 'string' ? params.slug : Array.isArray(params?.slug) ? params.slug[0] : ''
  const supabase = createClient()
  const [operador, setOperador] = useState<any>(null)
  const [ordens, setOrdens] = useState<Ordem[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [filtroStatus, setFiltroStatus] = useState<"EM_ANDAMENTO" | "CONCLUIDA" | "TODAS">("EM_ANDAMENTO")
  const [ordemSelecionada, setOrdemSelecionada] = useState<Ordem | null>(null)
  const [dialogOrdem, setDialogOrdem] = useState(false)
  const [dialogBaixa, setDialogBaixa] = useState(false)
  const [etapaBaixa, setEtapaBaixa] = useState<OrdemEtapa | null>(null)
  const [quantidadeBaixa, setQuantidadeBaixa] = useState("")
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  
  // Romaneio
  const [dialogRomaneio, setDialogRomaneio] = useState(false)
  const [fornecedores, setFornecedores] = useState<any[]>([])
  const [fornecedorRomaneio, setFornecedorRomaneio] = useState("")
  const [quantidadeRomaneio, setQuantidadeRomaneio] = useState("")
  const [valorUnitarioRomaneio, setValorUnitarioRomaneio] = useState("")
  const [etapasRomaneio, setEtapasRomaneio] = useState<string[]>([])
  
  // Fotos
  const [dialogFotos, setDialogFotos] = useState(false)
  const [etapaFotos, setEtapaFotos] = useState<OrdemEtapa | null>(null)
  const [fotos, setFotos] = useState<EtapaFoto[]>([])
  const [loadingFotos, setLoadingFotos] = useState(false)
  const [fotoExpandida, setFotoExpandida] = useState<EtapaFoto | null>(null)
  const [fotoIndex, setFotoIndex] = useState(0)
  const [uploadingFoto, setUploadingFoto] = useState(false)
  const [fotosSelecionadas, setFotosSelecionadas] = useState<string[]>([])

  useEffect(() => {
    const opStr = localStorage.getItem("operador_producao")
    if (!opStr) {
      // Redirecionar para login com slug se disponível
      if (slug) {
        router.push(`/app-producao/${slug}/login`)
      } else {
        router.push("/app-producao/login")
      }
      return
    }
const op = JSON.parse(opStr)
  setOperador(op)
  carregarOrdens(op.empresa_id)
  carregarFornecedores(op.empresa_id)
  carregarLogo(op)
  }, [router])

  const carregarLogo = async (op: any) => {
    // Primeiro tentar usar logo salvo no localStorage
    if (op.empresa_logo) {
      setLogoUrl(op.empresa_logo)
    }
    
    // Buscar logo atualizado do banco
    if (op.empresa_id) {
      const { data: empresa } = await supabase
        .from("empresas")
        .select("logo_url, logotipo, logo_producao_url")
        .eq("id", op.empresa_id)
        .single()
      
      if (empresa) {
        const novoLogo = empresa.logo_producao_url || empresa.logo_url || empresa.logotipo || null
        if (novoLogo) {
          setLogoUrl(novoLogo)
        }
      }
    }
  }

const carregarFornecedores = async (empresaId: string) => {
    const { data } = await supabase
      .from("fornecedores")
      .select("id, razao_social, nome_fantasia")
      .eq("empresa_id", empresaId)
      .eq("ativo", true)
      .order("razao_social")
    setFornecedores(data || [])
  }

  const carregarOrdens = async (empresaId: string, statusFiltro?: string) => {
  setLoading(true)
    const status = statusFiltro || filtroStatus
    
    let query = supabase
      .from("ordens_producao")
      .select(`
        *,
        ordens_producao_etapas (*)
      `)
      .eq("empresa_id", empresaId)
      .order("numero", { ascending: false })
    
    // Aplicar filtro de status
    if (status === "EM_ANDAMENTO") {
      query = query.in("status", ["PENDENTE", "EM_ANDAMENTO"])
    } else if (status === "CONCLUIDA") {
      query = query.eq("status", "CONCLUIDA")
    }
    // TODAS: não aplica filtro
    
    const { data, error } = await query

    if (error) {
      toast.error("Erro ao carregar ordens")
    } else {
      // Ordenar etapas por ordem_etapa
      const ordensComEtapasOrdenadas = (data || []).map(ordem => ({
        ...ordem,
        ordens_producao_etapas: ordem.ordens_producao_etapas?.sort((a: any, b: any) => 
          (a.ordem_etapa || 0) - (b.ordem_etapa || 0)
        )
      }))
      setOrdens(ordensComEtapasOrdenadas)
    }
    setLoading(false)
  }

  const getEtapaAtual = (ordem: Ordem): OrdemEtapa | null => {
    const etapas = ordem.ordens_producao_etapas || []
    // Retorna a primeira etapa EM_ANDAMENTO ou a primeira PENDENTE
    const emAndamento = etapas.find(e => e.status === "EM_ANDAMENTO")
    if (emAndamento) return emAndamento
    return etapas.find(e => e.status === "PENDENTE") || null
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "EM_ANDAMENTO": return "bg-amber-500"
      case "CONCLUIDA": return "bg-green-500"
      case "PENDENTE": return "bg-slate-400"
      default: return "bg-slate-400"
    }
  }

  const abrirDetalhes = async (ordem: Ordem) => {
    // Recarregar ordem com etapas atualizadas
    const { data } = await supabase
      .from("ordens_producao")
      .select(`*, ordens_producao_etapas (*)`)
      .eq("id", ordem.id)
      .single()
    
    if (data) {
      data.ordens_producao_etapas = data.ordens_producao_etapas?.sort((a: any, b: any) => 
        (a.ordem_etapa || 0) - (b.ordem_etapa || 0)
      )
      setOrdemSelecionada(data)
      setDialogOrdem(true)
    }
  }

  const iniciarEtapa = async (etapa: OrdemEtapa) => {
    // VERIFICAR: Garantir que não haja outra etapa em andamento
    const etapasEmAndamento = ordemSelecionada?.ordens_producao_etapas?.filter(
      e => e.status === "EM_ANDAMENTO" && e.id !== etapa.id
    )
    if (etapasEmAndamento && etapasEmAndamento.length > 0) {
      toast.error(`Finalize a etapa "${etapasEmAndamento[0].etapa_nome}" antes de iniciar outra.`)
      return
    }
    
    // VERIFICAR: A etapa deve ser a próxima na sequência (todas anteriores concluídas)
    const etapasOrdenadas = [...(ordemSelecionada?.ordens_producao_etapas || [])].sort(
      (a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0)
    )
    const indexEtapa = etapasOrdenadas.findIndex(e => e.id === etapa.id)
    const etapasAnteriores = etapasOrdenadas.slice(0, indexEtapa)
    const etapaNaoConcluida = etapasAnteriores.find(e => e.status !== "CONCLUIDA")
    if (etapaNaoConcluida) {
      toast.error(`Conclua a etapa "${etapaNaoConcluida.etapa_nome}" primeiro.`)
      return
    }
    
    const agora = new Date().toISOString()
    
    // Atualizar APENAS esta etapa específica
    const { error: errEtapa } = await supabase
      .from("ordens_producao_etapas")
      .update({ status: "EM_ANDAMENTO", inicio: agora })
      .eq("id", etapa.id)
    
    if (errEtapa) {
      toast.error("Erro ao iniciar etapa: " + errEtapa.message)
      return
    }
    
    // Atualizar ordem para EM_ANDAMENTO se ainda estiver PENDENTE
    if (ordemSelecionada?.status === "PENDENTE") {
      await supabase
        .from("ordens_producao")
        .update({ status: "EM_ANDAMENTO", data_inicio: agora })
        .eq("id", ordemSelecionada.id)
    }
    
    toast.success(`Etapa "${etapa.etapa_nome}" iniciada!`)
    
    // Recarregar
    if (operador) carregarOrdens(operador.empresa_id)
    if (ordemSelecionada) abrirDetalhes(ordemSelecionada)
  }

  const abrirDialogBaixa = (etapa: OrdemEtapa) => {
    setEtapaBaixa(etapa)
    setQuantidadeBaixa(String(ordemSelecionada?.quantidade_solicitada || 1))
    setDialogBaixa(true)
  }

  const confirmarBaixa = async () => {
    if (!etapaBaixa || !ordemSelecionada || !operador) return
    
    const qtd = parseInt(quantidadeBaixa) || 0
    if (qtd <= 0) {
      toast.error("Informe uma quantidade valida")
      return
    }
    
    const qtdSolicitada = ordemSelecionada.quantidade_solicitada || 0
    const fim = new Date()
    const inicio = etapaBaixa.inicio ? new Date(etapaBaixa.inicio) : fim
    const tempoReal = Math.round((fim.getTime() - inicio.getTime()) / 60000)
    
    // Finalizar etapa
    await supabase
      .from("ordens_producao_etapas")
      .update({ 
        status: "CONCLUIDA", 
        fim: fim.toISOString(), 
        tempo_real_minutos: tempoReal,
        quantidade_saida: qtd 
      })
      .eq("id", etapaBaixa.id)
    
    // Se quantidade menor, dividir ordem
    if (qtd < qtdSolicitada) {
      await dividirOrdem(ordemSelecionada, qtd, qtdSolicitada - qtd, operador.empresa_id, operador.filial_id)
    }
    
    // Recarregar etapas atualizadas do banco para verificação correta
    const { data: etapasAtualizadas } = await supabase
      .from("ordens_producao_etapas")
      .select("*")
      .eq("ordem_id", ordemSelecionada.id)
    
    // Verificar se TODAS etapas estão concluídas
    const etapasNaoConcluidas = etapasAtualizadas?.filter(e => e.status !== "CONCLUIDA") || []
    
    if (etapasNaoConcluidas.length === 0) {
      // TODAS etapas concluídas - Finalizar ordem
      await supabase
        .from("ordens_producao")
        .update({ 
          status: "CONCLUIDA", 
          data_fim: fim.toISOString(),
          quantidade_produzida: qtd 
        })
        .eq("id", ordemSelecionada.id)
      
      toast.success("Ordem finalizada com sucesso!")
      setDialogOrdem(false)
    } else {
      toast.success(`Etapa "${etapaBaixa.etapa_nome}" concluida!`)
    }
    
    setDialogBaixa(false)
    carregarOrdens(operador.empresa_id)
    if (ordemSelecionada && etapasNaoConcluidas.length > 0) abrirDetalhes(ordemSelecionada)
  }

  const abrirDialogRomaneio = () => {
    if (!ordemSelecionada) return
    // Pré-selecionar etapas pendentes
    const etapasPendentes = ordemSelecionada.ordens_producao_etapas
      ?.filter(e => e.status !== "CONCLUIDA")
      .map(e => e.id) || []
    setEtapasRomaneio(etapasPendentes)
    setQuantidadeRomaneio(String(ordemSelecionada.quantidade_solicitada || ""))
    setFornecedorRomaneio("")
    setValorUnitarioRomaneio("")
    setDialogRomaneio(true)
  }

  const gerarRomaneio = async () => {
    if (!ordemSelecionada || !fornecedorRomaneio || !quantidadeRomaneio) {
      toast.error("Preencha todos os campos obrigatorios")
      return
    }

    const fornecedor = fornecedores.find(f => f.id.toString() === fornecedorRomaneio)
    const qtd = parseInt(quantidadeRomaneio)
    const valorUnit = parseFloat(valorUnitarioRomaneio) || 0
    const etapaNomes = ordemSelecionada.ordens_producao_etapas
      ?.filter(e => etapasRomaneio.includes(e.id))
      .map(e => e.etapa_nome)
      .join(", ") || "Servico Externo"

    const { error } = await supabase
      .from("romaneios_producao")
      .insert({
        empresa_id: operador?.empresa_id,
        filial_id: operador?.filial_id || null,
        ordem_id: ordemSelecionada.id,
        fornecedor_id: parseInt(fornecedorRomaneio),
        etapa_nome: etapaNomes,
        quantidade: qtd,
        valor_unitario: valorUnit,
        valor_total: qtd * valorUnit,
        status: "ENVIADO",
        data_envio: new Date().toISOString(),
      })

    if (error) {
      toast.error("Erro ao gerar romaneio: " + error.message)
      return
    }

    toast.success("Romaneio gerado com sucesso!")
    setDialogRomaneio(false)
    setDialogOrdem(false)
  }

  const toggleEtapaRomaneio = (etapaId: string) => {
    setEtapasRomaneio(prev => 
      prev.includes(etapaId) 
        ? prev.filter(id => id !== etapaId)
        : [...prev, etapaId]
    )
  }

  const dividirOrdem = async (ordem: Ordem, qtdProduzida: number, qtdRestante: number, empresaId: string, filialId: string) => {
    if (!filialId) {
      toast.error("Filial nao encontrada. Faca login novamente.")
      return
    }
    
    // LÓGICA SIMPLIFICADA:
    // - Ordem ORIGINAL: NÃO MEXE EM NADA (fica com qtd restante, mesmas etapas, mesmo status)
    // - Nova ordem: criada com qtd PRODUZIDA, etapa atual CONCLUÍDA, próximas PENDENTES
    
    const sufixoAtual = ordem.sufixo || ""
    const proximoSufixo = sufixoAtual ? String.fromCharCode(sufixoAtual.charCodeAt(sufixoAtual.length - 1) + 1) : "A"
    const novoSufixo = sufixoAtual ? sufixoAtual.slice(0, -1) + proximoSufixo : `-${proximoSufixo}`
    
    // Criar NOVA ordem com a quantidade que FOI PRODUZIDA
    const { data: novaOrdem, error } = await supabase
      .from("ordens_producao")
      .insert({
        empresa_id: empresaId,
        filial_id: filialId,
        numero: ordem.numero,
        sufixo: novoSufixo,
        descricao: ordem.descricao,
        status: "EM_ANDAMENTO",
        quantidade_solicitada: qtdProduzida,
        quantidade_produzida: 0,
        custo_total: 0,
        ordem_mae_id: ordem.id,
        observacao: `Divisao da ordem #${ordem.numero}${sufixoAtual} - ${qtdProduzida} unidades`,
      })
      .select()
      .single()
    
    if (error || !novaOrdem || !etapaBaixa) {
      toast.error("Erro ao criar nova ordem.")
      return
    }
    
    // Copiar etapas para a NOVA ordem
    // Etapa atual e anteriores = CONCLUÍDAS, próximas = PENDENTES
    const etapasOrdenadas = [...(ordem.ordens_producao_etapas || [])].sort((a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0))
    const ordemEtapaAtual = etapaBaixa.ordem_etapa || 0
    
    const etapasParaInserir = etapasOrdenadas.map(etapa => {
      const ordemEtapa = etapa.ordem_etapa || 0
      // Etapa atual e anteriores ficam CONCLUÍDAS na nova ordem
      const deveMarcarConcluida = ordemEtapa <= ordemEtapaAtual
      
      return {
        ordem_id: novaOrdem.id,
        etapa_id: etapa.etapa_id,
        etapa_nome: etapa.etapa_nome,
        ordem_etapa: etapa.ordem_etapa,
        status: deveMarcarConcluida ? "CONCLUIDA" : "PENDENTE",
        quantidade_saida: deveMarcarConcluida ? qtdProduzida : null,
        fim: deveMarcarConcluida ? new Date().toISOString() : null,
      }
    })
    
    const { error: errEtapas } = await supabase.from("ordens_producao_etapas").insert(etapasParaInserir)
    
    if (errEtapas) {
      // Rollback: excluir ordem criada se falhou inserção das etapas
      await supabase.from("ordens_producao").delete().eq("id", novaOrdem.id)
      toast.error("Erro ao criar etapas. Divisao cancelada.")
      return
    }
    
    // ORDEM ORIGINAL: apenas atualiza a quantidade (subtrai o que foi produzido)
    // NÃO mexe nas etapas, NÃO muda sufixo - continua exatamente onde parou
    await supabase
      .from("ordens_producao")
      .update({ quantidade_solicitada: qtdRestante })
      .eq("id", ordem.id)
    
    toast.success(`Ordem dividida! Nova ordem #${ordem.numero}${novoSufixo} criada com ${qtdProduzida} un. Ordem original continua com ${qtdRestante} un.`)
  }

  const logout = () => {
    localStorage.removeItem("operador_producao")
    router.push("/app-producao")
  }

  // === FUNCOES DE FOTOS ===
  const abrirFotos = async (etapa: OrdemEtapa) => {
    setEtapaFotos(etapa)
    setDialogFotos(true)
    await carregarFotos(etapa.etapa_id)
  }

  const carregarFotos = async (etapaId: string) => {
    setLoadingFotos(true)
    // Buscar fotos da etapa do cadastro
    const { data } = await supabase
      .from("producao_etapas_fotos")
      .select("*")
      .eq("etapa_producao_id", etapaId)
      .order("ordem_exibicao")
    setFotos(data || [])
    setLoadingFotos(false)
  }

  const abrirFotoExpandida = (foto: EtapaFoto, index: number) => {
    setFotoExpandida(foto)
    setFotoIndex(index)
  }

  // Função para abrir catálogo diretamente do card da etapa
  const abrirCatalogo = async (etapa: OrdemEtapa) => {
    setEtapaFotos(etapa)
    setLoadingFotos(true)
    
    // Buscar fotos da etapa do cadastro E da ordem específica (mesma lógica de carregarFotosOrdem)
    const [{ data: fotosModelo }, { data: fotosOrdem }] = await Promise.all([
      supabase
        .from("producao_etapas_fotos")
        .select("*")
        .eq("etapa_producao_id", etapa.etapa_id)
        .order("ordem_exibicao"),
      supabase
        .from("producao_etapas_fotos")
        .select("*")
        .eq("ordem_etapa_id", etapa.id)
        .order("ordem_exibicao")
    ])
    
    const fotosCarregadas = [...(fotosModelo || []), ...(fotosOrdem || [])]
    setFotos(fotosCarregadas)
    setLoadingFotos(false)
    
    if (fotosCarregadas.length > 0) {
      setFotoExpandida(fotosCarregadas[0])
      setFotoIndex(0)
    } else {
      toast.info("Nenhuma foto cadastrada para esta etapa")
    }
  }

  const navegarFoto = (direcao: number) => {
    const novoIndex = fotoIndex + direcao
    if (novoIndex >= 0 && novoIndex < fotos.length) {
      setFotoIndex(novoIndex)
      setFotoExpandida(fotos[novoIndex])
    }
  }

  const handleCapturarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !etapaFotos || !operador) return
    
    // Limite de 5 fotos
    if (fotos.length >= 5) {
      toast.error("Limite de 5 fotos por etapa")
      return
    }

    // Pedir legenda
    const legenda = prompt("Digite uma legenda para a foto (opcional):")
    
    setUploadingFoto(true)
    try {
      const reader = new FileReader()
      reader.onload = async (ev) => {
        const base64 = ev.target?.result as string
        
        // Comprimir a imagem
        const img = document.createElement("img")
        img.src = base64
        await new Promise(r => img.onload = r)
        
        const canvas = document.createElement("canvas")
        const maxSize = 800
        let { width, height } = img
        if (width > height && width > maxSize) {
          height = (height * maxSize) / width
          width = maxSize
        } else if (height > maxSize) {
          width = (width * maxSize) / height
          height = maxSize
        }
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext("2d")
        ctx?.drawImage(img, 0, 0, width, height)
        const compressedBase64 = canvas.toDataURL("image/jpeg", 0.7)
        
        // Salvar no banco - vinculado à etapa da ORDEM específica
        const { error } = await supabase
          .from("producao_etapas_fotos")
          .insert({
            empresa_id: operador.empresa_id,
            ordem_etapa_id: etapaFotos.id,
            url: compressedBase64,
            nome_arquivo: file.name,
            legenda: legenda || null,
            tamanho_bytes: compressedBase64.length,
            tipo_mime: "image/jpeg",
            ordem_exibicao: fotos.length + 1,
          })
        
        if (error) {
          toast.error("Erro ao salvar foto: " + error.message)
        } else {
          toast.success("Foto adicionada!")
          // Recarregar fotos (da etapa do cadastro + da ordem)
          carregarFotosOrdem()
        }
        setUploadingFoto(false)
      }
      reader.readAsDataURL(file)
    } catch (err) {
      toast.error("Erro ao processar foto")
      setUploadingFoto(false)
    }
  }

  const carregarFotosOrdem = async () => {
    if (!etapaFotos) return
    
    // Buscar fotos da etapa do cadastro E da ordem específica
    const [{ data: fotosModelo }, { data: fotosOrdem }] = await Promise.all([
      supabase
        .from("producao_etapas_fotos")
        .select("*")
        .eq("etapa_producao_id", etapaFotos.etapa_id)
        .order("ordem_exibicao"),
      supabase
        .from("producao_etapas_fotos")
        .select("*")
        .eq("ordem_etapa_id", etapaFotos.id)
        .order("ordem_exibicao")
    ])
    
    setFotos([...(fotosModelo || []), ...(fotosOrdem || [])])
  }

const compartilharWhatsApp = async (fotosIds: string[]) => {
    const fotosParaEnviar = fotos.filter(f => fotosIds.includes(String(f.id)))
    if (fotosParaEnviar.length === 0) return

    // Converter base64 para blob/file
    const base64ToBlob = (base64: string): Blob => {
      const parts = base64.split(",")
      const mime = parts[0].match(/:(.*?);/)?.[1] || "image/jpeg"
      const bstr = atob(parts[1])
      const arr = new Uint8Array(bstr.length)
      for (let i = 0; i < bstr.length; i++) arr[i] = bstr.charCodeAt(i)
      return new Blob([arr], { type: mime })
    }

    // Montar legendas
    const legendas = fotosParaEnviar.map((f, i) => `${i + 1}. ${f.legenda || "Foto"}`).join("\n")
    const texto = `*Ordem #${ordemSelecionada?.numero}${ordemSelecionada?.sufixo || ""}*\n*Etapa: ${etapaFotos?.etapa_nome}*\n\n${legendas}`

    // Verificar se Web Share API com arquivos é suportada
    if (navigator.share && navigator.canShare) {
      try {
        const files = fotosParaEnviar.map((foto, idx) => {
          const blob = base64ToBlob(foto.url)
          return new File([blob], `foto_${idx + 1}.jpg`, { type: "image/jpeg" })
        })

        const shareData = { text: texto, files }
        
        if (navigator.canShare(shareData)) {
          await navigator.share(shareData)
          toast.success("Fotos compartilhadas!")
          return
        }
      } catch (err) {
        console.log("Share API falhou, usando fallback")
      }
    }

    // Fallback: abrir WhatsApp apenas com texto
    toast.info("Baixe as fotos e anexe manualmente no WhatsApp")
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank")
  }

  const ordensFiltradas = ordens.filter(o => 
    busca === "" || 
    o.numero.toString().includes(busca) ||
    o.descricao?.toLowerCase().includes(busca.toLowerCase())
  )

  return (
    <div className="min-h-screen bg-slate-900">
      {/* Header */}
      <header className="bg-slate-800 border-b border-slate-700 px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <div className="w-10 h-10 rounded-lg overflow-hidden bg-white flex items-center justify-center">
                <img src={logoUrl} alt="Logo" className="w-full h-full object-contain" />
              </div>
            ) : (
              <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <Factory className="w-5 h-5 text-white" />
              </div>
            )}
            <div>
              <h1 className="text-white font-semibold">Producao</h1>
              <p className="text-slate-400 text-xs">{operador?.nome}</p>
            </div>
          </div>
          <div className="flex gap-2">
<Button
              variant="ghost"
              size="icon"
              className="text-slate-400 hover:text-white hover:bg-slate-700"
              onClick={() => router.push("/producao/relatorios/apontamentos")}
              title="Relatórios"
            >
              <FileText className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-slate-400 hover:text-white hover:bg-slate-700"
              onClick={() => operador && carregarOrdens(operador.empresa_id)}
            >
              <RefreshCw className="w-5 h-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="text-slate-400 hover:text-white hover:bg-slate-700"
              onClick={logout}
            >
              <LogOut className="w-5 h-5" />
            </Button>
          </div>
        </div>

{/* Filtros de Status */}
        <div className="mt-3 flex gap-2">
          <Button
            size="sm"
            variant={filtroStatus === "EM_ANDAMENTO" ? "default" : "outline"}
            className={filtroStatus === "EM_ANDAMENTO" 
              ? "bg-amber-600 hover:bg-amber-700 flex-1" 
              : "border-slate-600 text-slate-300 hover:bg-slate-700 flex-1"}
            onClick={() => {
              setFiltroStatus("EM_ANDAMENTO")
              if (operador) carregarOrdens(operador.empresa_id, "EM_ANDAMENTO")
            }}
          >
            <Clock className="w-4 h-4 mr-1" /> Em Andamento
          </Button>
          <Button
            size="sm"
            variant={filtroStatus === "CONCLUIDA" ? "default" : "outline"}
            className={filtroStatus === "CONCLUIDA" 
              ? "bg-green-600 hover:bg-green-700 flex-1" 
              : "border-slate-600 text-slate-300 hover:bg-slate-700 flex-1"}
            onClick={() => {
              setFiltroStatus("CONCLUIDA")
              if (operador) carregarOrdens(operador.empresa_id, "CONCLUIDA")
            }}
          >
            <CheckCircle2 className="w-4 h-4 mr-1" /> Concluídas
          </Button>
        </div>

        {/* Busca */}
        <div className="mt-3 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <Input
            placeholder="Buscar ordem..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="pl-9 bg-slate-700 border-slate-600 text-white placeholder:text-slate-500"
          />
        </div>
      </header>

      {/* Lista de Ordens */}
      <div className="p-4 space-y-3">
        {loading ? (
          <div className="text-center text-slate-400 py-8">Carregando...</div>
        ) : ordensFiltradas.length === 0 ? (
          <div className="text-center text-slate-400 py-8">
            <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Nenhuma ordem encontrada</p>
          </div>
        ) : (
          ordensFiltradas.map((ordem) => {
            const etapaAtual = getEtapaAtual(ordem)
            const progresso = ordem.ordens_producao_etapas 
              ? (ordem.ordens_producao_etapas.filter(e => e.status === "CONCLUIDA").length / ordem.ordens_producao_etapas.length) * 100
              : 0

            return (
              <Card 
                key={ordem.id} 
                className="bg-slate-800 border-slate-700 cursor-pointer hover:bg-slate-750 transition-colors"
                onClick={() => abrirDetalhes(ordem)}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-white font-mono font-bold">
                          #{ordem.numero}{ordem.sufixo || ""}
                        </span>
                        <Badge className={`${getStatusColor(ordem.status)} text-white text-xs`}>
                          {ordem.status.replace("_", " ")}
                        </Badge>
                      </div>
                      <p className="text-slate-300 text-sm line-clamp-1">{ordem.descricao}</p>
                      <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <Package className="w-3 h-3" />
                          {ordem.quantidade_solicitada} un
                        </span>
                        {etapaAtual && (
                          <span className="flex items-center gap-1 text-blue-400">
                            <Clock className="w-3 h-3" />
                            {etapaAtual.etapa_nome}
                          </span>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-500" />
                  </div>
                  
                  {/* Barra de progresso */}
                  <div className="mt-3 h-1.5 bg-slate-700 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-blue-500 transition-all"
                      style={{ width: `${progresso}%` }}
                    />
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      {/* Dialog Detalhes da Ordem */}
      <Dialog open={dialogOrdem} onOpenChange={setDialogOrdem}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Ordem #{ordemSelecionada?.numero}{ordemSelecionada?.sufixo || ""}
              <Badge className={`${getStatusColor(ordemSelecionada?.status || "")} text-white ml-auto`}>
                {ordemSelecionada?.status?.replace("_", " ")}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-3 bg-slate-700 rounded-lg">
              <p className="text-sm text-slate-300">{ordemSelecionada?.descricao}</p>
              <p className="text-xs text-slate-400 mt-1">
                Quantidade: <span className="text-white font-medium">{ordemSelecionada?.quantidade_solicitada}</span> unidades
              </p>
            </div>

            {/* Etapas */}
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-slate-300">Etapas do Processo</h3>
              {ordemSelecionada?.ordens_producao_etapas?.map((etapa) => (
                <div 
                  key={etapa.id}
                  className="flex items-center gap-3 p-3 bg-slate-700/50 rounded-lg"
                >
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                    etapa.status === "CONCLUIDA" 
                      ? "bg-green-600 text-white" 
                      : etapa.status === "EM_ANDAMENTO"
                        ? "bg-amber-500 text-white"
                        : "bg-slate-600 text-slate-400"
                  }`}>
                    {etapa.status === "CONCLUIDA" ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      etapa.ordem_etapa || 1
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-white text-sm font-medium">{etapa.etapa_nome}</p>
                    <p className="text-xs text-slate-400">
                      {etapa.status === "CONCLUIDA" ? "Concluida" : 
                       etapa.status === "EM_ANDAMENTO" ? "Em andamento" : "Pendente"}
                    </p>
                  </div>
                  
                  {/* Botões de Foto e Ver Catálogo - lado a lado */}
                  <div className="flex items-center gap-1">
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="border-blue-500 text-blue-400 hover:bg-blue-500/20 h-8 px-2"
                      onClick={(e) => { e.stopPropagation(); abrirFotos(etapa) }}
                      title="Tirar/Adicionar Foto"
                    >
                      <Camera className="w-4 h-4" />
                    </Button>
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="border-green-500 text-green-400 hover:bg-green-500/20 h-8 px-2"
                      onClick={(e) => { e.stopPropagation(); abrirCatalogo(etapa) }}
                      title="Ver Catálogo"
                    >
                      <Eye className="w-4 h-4" />
                    </Button>
                  </div>
                  
                  {/* Botões de ação */}
                  {etapa.status === "PENDENTE" && (() => {
                    // Encontrar a próxima etapa pendente baseado em ordem_etapa (não index)
                    const etapasOrdenadas = [...(ordemSelecionada.ordens_producao_etapas || [])].sort(
                      (a, b) => (a.ordem_etapa || 0) - (b.ordem_etapa || 0)
                    )
                    const primeiraEtapaPendente = etapasOrdenadas.find(e => e.status !== "CONCLUIDA")
                    return primeiraEtapaPendente?.id === etapa.id
                  })() && (
                    <Button 
                      size="sm" 
                      className="bg-blue-600 hover:bg-blue-700"
                      onClick={(e) => { e.stopPropagation(); iniciarEtapa(etapa) }}
                    >
                      <Play className="w-3 h-3 mr-1" /> Iniciar
                    </Button>
                  )}
                  {etapa.status === "EM_ANDAMENTO" && (
                    <Button 
                      size="sm" 
                      variant="secondary"
                      onClick={(e) => { e.stopPropagation(); abrirDialogBaixa(etapa) }}
                    >
                      <Square className="w-3 h-3 mr-1" /> Baixar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
              onClick={() => setDialogOrdem(false)}
            >
              Fechar
            </Button>
<Button 
              variant="outline" 
              className="border-amber-600 text-amber-400 hover:bg-amber-600/20"
              onClick={abrirDialogRomaneio}
            >
              <Truck className="w-4 h-4 mr-2" /> Romaneio
            </Button>
            <Button variant="outline" className="border-slate-600 text-slate-300 hover:bg-slate-700">
              <Edit className="w-4 h-4 mr-2" /> Alterar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Baixa de Etapa */}
      <Dialog open={dialogBaixa} onOpenChange={setDialogBaixa}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle>Baixar Etapa: {etapaBaixa?.etapa_nome}</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <p className="text-sm text-slate-300">
              Informe a quantidade produzida nesta etapa.
            </p>
            
            <div className="p-3 bg-slate-700 rounded-lg">
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">Quantidade solicitada:</span>
                <span className="text-white font-bold">{ordemSelecionada?.quantidade_solicitada}</span>
              </div>
            </div>

            <div>
              <Label className="text-slate-300">Quantidade Produzida</Label>
              <Input
                type="number"
                value={quantidadeBaixa}
                onChange={(e) => setQuantidadeBaixa(e.target.value)}
                className="mt-2 text-2xl font-bold text-center h-14 bg-slate-700 border-slate-600 text-white"
                autoFocus
                min={1}
                max={ordemSelecionada?.quantidade_solicitada || 9999}
              />
            </div>

            {Number(quantidadeBaixa) < (ordemSelecionada?.quantidade_solicitada || 0) && Number(quantidadeBaixa) > 0 && (
              <div className="p-3 bg-amber-900/30 border border-amber-700 rounded-lg flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
                <div>
                  <p className="text-sm text-amber-300 font-medium">Divisao de Ordem</p>
                  <p className="text-xs text-amber-400 mt-1">
                    Uma nova ordem sera criada com {(ordemSelecionada?.quantidade_solicitada || 0) - Number(quantidadeBaixa)} unidades restantes
                  </p>
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
              onClick={() => setDialogBaixa(false)}
            >
              Cancelar
            </Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={confirmarBaixa}>
              Confirmar Baixa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Fotos da Etapa - Ampliado */}
      <Dialog open={dialogFotos} onOpenChange={setDialogFotos}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white max-w-[95vw] max-h-[95vh] overflow-hidden p-0">
          {/* Header */}
          <div className="p-4 border-b border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg">{etapaFotos?.etapa_nome}</h3>
                <p className="text-sm text-slate-400">{fotos.length} foto(s)</p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="icon" 
              className="text-slate-400 hover:text-white"
              onClick={() => setDialogFotos(false)}
            >
              <X className="h-6 w-6" />
            </Button>
          </div>
          
          <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(95vh-140px)]">
            {/* Botão de captura */}
            <label>
              <input 
                type="file" 
                accept="image/*" 
                capture="environment"
                onChange={handleCapturarFoto}
                className="hidden"
                disabled={uploadingFoto || fotos.length >= 5}
              />
              <div className={`border-2 border-dashed border-blue-500 rounded-xl p-6 text-center cursor-pointer bg-blue-500/10 ${fotos.length >= 5 ? "opacity-50" : ""}`}>
                {uploadingFoto ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-5 h-5 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                    <span className="text-blue-400">Enviando...</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-center gap-2 text-blue-400">
                    <Camera className="w-6 h-6" />
                    <span className="font-medium">Tirar Foto ({fotos.length}/5)</span>
                  </div>
                )}
              </div>
            </label>

            {/* Grid de fotos */}
            {loadingFotos ? (
              <div className="text-center py-12 text-slate-400">
                <div className="w-8 h-8 border-2 border-slate-400 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <p>Carregando fotos...</p>
              </div>
            ) : fotos.length === 0 ? (
              <div className="text-center py-12 text-slate-400 bg-slate-700/30 rounded-xl">
                <Camera className="w-16 h-16 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Nenhuma foto disponivel</p>
                <p className="text-sm mt-1">Use a camera para adicionar fotos</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {fotos.map((foto, idx) => (
                  <div key={foto.id} className="relative rounded-xl overflow-hidden shadow-lg">
                    <img 
                      src={foto.url} 
                      alt={foto.legenda || "Foto"} 
                      className="w-full h-36 object-cover cursor-pointer"
                      onClick={() => abrirFotoExpandida(foto, idx)}
                    />
                    {/* Número */}
                    <div className="absolute top-2 left-2 bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
                      {idx + 1}
                    </div>
                    {/* Legenda */}
                    <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 to-transparent p-2 pt-6">
                      <p className="text-white text-xs text-center truncate">{foto.legenda || `Foto ${idx + 1}`}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Visualizador de Catalogo - Tela Cheia Horizontal */}
      {fotoExpandida && (
        <div className="fixed inset-0 z-[9999] bg-black flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-3 bg-black/90 border-b border-white/10">
            <div className="text-white">
              <p className="font-bold">{etapaFotos?.etapa_nome}</p>
              <p className="text-xs text-white/60">
                Foto {fotoIndex + 1} de {fotos.length}
                {fotosSelecionadas.length > 0 && ` | ${fotosSelecionadas.length} selecionada(s)`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {fotosSelecionadas.length > 0 && (
                <Button 
                  size="sm"
                  className="bg-green-600 hover:bg-green-700 gap-1"
                  onClick={() => compartilharWhatsApp(fotosSelecionadas)}
                >
                  <Share2 className="w-4 h-4" />
                  Enviar ({fotosSelecionadas.length})
                </Button>
              )}
              <Button 
                variant="ghost" 
                size="icon" 
                className="text-white"
                onClick={() => { setFotoExpandida(null); setFotosSelecionadas([]) }}
              >
                <X className="h-6 w-6" />
              </Button>
            </div>
          </div>

          {/* Imagem Principal */}
          <div className="flex-1 flex items-center justify-center relative overflow-hidden">
            {/* Navegação Esquerda */}
            {fotos.length > 1 && fotoIndex > 0 && (
              <Button 
                variant="ghost" 
                className="absolute left-2 z-10 h-16 w-16 rounded-full bg-black/40 text-white"
                onClick={() => navegarFoto(-1)}
              >
                <ChevronLeft className="h-10 w-10" />
              </Button>
            )}

            {/* Imagem com checkbox de seleção */}
            <div className="relative">
              <img 
                src={fotoExpandida.url} 
                alt={fotoExpandida.legenda || "Foto"} 
                className="max-w-full max-h-[60vh] object-contain"
              />
              {/* Checkbox de seleção */}
              <button
                className={`absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  fotosSelecionadas.includes(String(fotoExpandida.id)) 
                    ? "bg-green-500 text-white" 
                    : "bg-white/20 text-white border-2 border-white"
                }`}
                onClick={() => {
                  if (fotosSelecionadas.includes(String(fotoExpandida.id))) {
                    setFotosSelecionadas(prev => prev.filter(id => id !== String(fotoExpandida.id)))
                  } else {
                    setFotosSelecionadas(prev => [...prev, String(fotoExpandida.id)])
                  }
                }}
              >
                {fotosSelecionadas.includes(String(fotoExpandida.id)) && <Check className="w-6 h-6" />}
              </button>
            </div>

            {/* Navegação Direita */}
            {fotos.length > 1 && fotoIndex < fotos.length - 1 && (
              <Button 
                variant="ghost" 
                className="absolute right-2 z-10 h-16 w-16 rounded-full bg-black/40 text-white"
                onClick={() => navegarFoto(1)}
              >
                <ChevronRight className="h-10 w-10" />
              </Button>
            )}
          </div>

          {/* Footer com legenda e miniaturas */}
          <div className="bg-black/90 p-3 border-t border-white/10">
            <p className="text-white text-center text-lg font-medium mb-3">{fotoExpandida.legenda || "Sem legenda"}</p>
            
            {/* Miniaturas para navegação rápida com checkbox */}
            {fotos.length > 0 && (
              <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
                {fotos.map((foto, idx) => (
                  <div 
                    key={foto.id}
                    className={`relative flex-shrink-0 w-14 h-14 rounded-lg overflow-hidden cursor-pointer border-2 transition-all ${idx === fotoIndex ? "border-blue-500 scale-110" : "border-transparent opacity-50"}`}
                    onClick={() => { setFotoExpandida(foto); setFotoIndex(idx); }}
                  >
                    <img src={foto.url} alt="" className="w-full h-full object-cover" />
                    {/* Mini checkbox */}
                    {fotosSelecionadas.includes(String(foto.id)) && (
                      <div className="absolute top-0 right-0 w-5 h-5 bg-green-500 rounded-bl-lg flex items-center justify-center">
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            
            {/* Dica */}
            <p className="text-white/50 text-xs text-center mt-2">Toque no circulo para selecionar fotos e enviar por WhatsApp</p>
          </div>
        </div>
      )}

      {/* Dialog Gerar Romaneio */}
      <Dialog open={dialogRomaneio} onOpenChange={setDialogRomaneio}>
        <DialogContent className="bg-slate-800 border-slate-700 text-white max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-amber-400" /> Gerar Romaneio
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="p-3 bg-slate-700 rounded-lg">
              <p className="text-sm text-slate-400">Ordem</p>
              <p className="text-white font-bold">#{ordemSelecionada?.numero}{ordemSelecionada?.sufixo ? `-${ordemSelecionada.sufixo}` : ""}</p>
              <p className="text-sm text-slate-300">{ordemSelecionada?.descricao}</p>
            </div>

            <div>
              <Label className="text-slate-300">Fornecedor/Prestador *</Label>
              <Select value={fornecedorRomaneio} onValueChange={setFornecedorRomaneio}>
                <SelectTrigger className="mt-1 bg-slate-700 border-slate-600 text-white">
                  <SelectValue placeholder="Selecione o fornecedor..." />
                </SelectTrigger>
                <SelectContent className="bg-slate-700 border-slate-600">
                  {fornecedores.map((f) => (
                    <SelectItem key={f.id} value={f.id.toString()} className="text-white hover:bg-slate-600">
                      {f.nome_fantasia || f.razao_social}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-slate-300">Etapas a Executar</Label>
              <div className="mt-2 space-y-2">
                {ordemSelecionada?.ordens_producao_etapas
                  ?.filter(e => e.status !== "CONCLUIDA")
                  .map((etapa) => (
                  <div 
                    key={etapa.id}
                    className={`p-2 rounded-lg border cursor-pointer flex items-center gap-2 ${
                      etapasRomaneio.includes(etapa.id)
                        ? "bg-amber-600/20 border-amber-500"
                        : "bg-slate-700 border-slate-600"
                    }`}
                    onClick={() => toggleEtapaRomaneio(etapa.id)}
                  >
                    <div className={`w-5 h-5 rounded flex items-center justify-center ${
                      etapasRomaneio.includes(etapa.id) ? "bg-amber-500" : "bg-slate-600"
                    }`}>
                      {etapasRomaneio.includes(etapa.id) && <Check className="w-3 h-3 text-white" />}
                    </div>
                    <span className="text-sm text-white">{etapa.etapa_nome}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-slate-300">Quantidade *</Label>
                <Input
                  type="number"
                  value={quantidadeRomaneio}
                  onChange={(e) => setQuantidadeRomaneio(e.target.value)}
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
              <div>
                <Label className="text-slate-300">Valor Unitario</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={valorUnitarioRomaneio}
                  onChange={(e) => setValorUnitarioRomaneio(e.target.value)}
                  placeholder="R$ 0,00"
                  className="mt-1 bg-slate-700 border-slate-600 text-white"
                />
              </div>
            </div>

            {quantidadeRomaneio && valorUnitarioRomaneio && (
              <div className="p-3 bg-green-900/30 border border-green-700 rounded-lg text-center">
                <p className="text-xs text-green-400">Valor Total do Romaneio</p>
                <p className="text-xl font-bold text-green-400">
                  R$ {(parseInt(quantidadeRomaneio) * parseFloat(valorUnitarioRomaneio)).toFixed(2)}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button 
              variant="outline" 
              className="border-slate-600 text-slate-300 hover:bg-slate-700"
              onClick={() => setDialogRomaneio(false)}
            >
              Cancelar
            </Button>
            <Button 
              className="bg-amber-600 hover:bg-amber-700"
              onClick={gerarRomaneio}
            >
              Gerar Romaneio
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
