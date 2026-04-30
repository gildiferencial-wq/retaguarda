"use client"

import React, { useState, useEffect, useRef } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ArrowLeft, Search, Tag, Printer, Trash2, Plus, Save, Eye, Package, Bell, RefreshCw, Pencil } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { buscarPrecosOfertaPDV } from "@/lib/preco-oferta"
import { getEmpresaId } from "@/lib/get-empresa-id"

interface Produto {
  id: string
  codigo: string
  codigo_barras: string
  descricao: string
  preco_venda: number
  preco_oferta?: number | null
}

interface ItemEtiqueta {
  produto: Produto
  quantidade: number
}

interface ModeloEtiqueta {
  id: string
  nome: string
  largura: number
  altura: number
  colunas: number
  linhas: number
  tipo: string
  gapHorizontal?: number
  gapVertical?: number
  margemEsquerda?: number
  margemDireita?: number
  margemSuperior?: number
  paddingInterno?: number
}

// ============================================
// MODELOS PARA ROLOS / BOBINAS (Impressoras térmicas - SEM quebra de página)
// ============================================
const MODELOS_ROLOS: ModeloEtiqueta[] = [
  // Bobinas Termicas
  { id: "bobina-40x25", nome: "[ROLO] Bobina 40x25mm", largura: 40, altura: 25, colunas: 1, linhas: 1, tipo: "rolo" },
  { id: "bobina-40x30", nome: "[ROLO] Bobina 40x30mm", largura: 40, altura: 30, colunas: 1, linhas: 1, tipo: "rolo" },
  { id: "bobina-40x40", nome: "[ROLO] Bobina 40x40mm", largura: 40, altura: 40, colunas: 1, linhas: 1, tipo: "rolo" },
  { id: "bobina-50x30", nome: "[ROLO] Bobina 50x30mm", largura: 50, altura: 30, colunas: 1, linhas: 1, tipo: "rolo" },
  { id: "bobina-60x40", nome: "[ROLO] Bobina 60x40mm", largura: 60, altura: 40, colunas: 1, linhas: 1, tipo: "rolo" },
  { id: "bobina-80x40", nome: "[ROLO] Bobina 80x40mm", largura: 80, altura: 40, colunas: 1, linhas: 1, tipo: "rolo" },
  { id: "bobina-100x50", nome: "[ROLO] Bobina 100x50mm", largura: 100, altura: 50, colunas: 1, linhas: 1, tipo: "rolo" },
  // PIMACO 34x23mm para rolo continuo - 3 colunas
  { id: "pimaco-4320", nome: "[ROLO] PIMACO 34x23mm (3 colunas)", largura: 34, altura: 23, colunas: 3, linhas: 1, tipo: "rolo" },
  // Gondola 102x30mm para rolo/bobina térmica
  { id: "gondola-102x30", nome: "[ROLO] Gondola 102x30mm", largura: 102, altura: 30, colunas: 1, linhas: 1, tipo: "rolo" },
]

// ============================================
// MODELOS PARA FOLHA A4 (Impressoras laser/jato de tinta - COM quebra de página)
// ============================================
const MODELOS_A4: ModeloEtiqueta[] = [
  // Gôndola / Prateleira para A4
  { id: "a4-gondola-65x30", nome: "[A4] Gondola 65x30mm", largura: 65, altura: 30, colunas: 3, linhas: 9, tipo: "a4" },
  { id: "a4-gondola-80x40", nome: "[A4] Gondola 80x40mm", largura: 80, altura: 40, colunas: 2, linhas: 7, tipo: "a4" },
  { id: "a4-gondola-90x38", nome: "[A4] Gondola 90x38mm", largura: 90, altura: 38, colunas: 2, linhas: 7, tipo: "a4" },
  { id: "a4-prateleira-30x20", nome: "[A4] Prateleira 30x20mm", largura: 30, altura: 20, colunas: 6, linhas: 14, tipo: "a4" },
  { id: "a4-prateleira-50x25", nome: "[A4] Prateleira 50x25mm", largura: 50, altura: 25, colunas: 4, linhas: 11, tipo: "a4" },
  // Etiqueta Grande 102x70mm - Layout Lojas Caraibeiras (cabe 2 por linha em A4)
  { id: "etiqueta-105x70", nome: "[A4] Etiqueta 102x70mm (Lojas Caraibeiras)", largura: 102, altura: 70, colunas: 2, linhas: 4, tipo: "a4-especial" },
  // Gondola 102x30mm para A4 - cabe 2 por linha
  { id: "a4-gondola-102x30", nome: "[A4] Gondola 102x30mm", largura: 102, altura: 30, colunas: 2, linhas: 9, tipo: "a4" },
]

// Todos os modelos especiais combinados
const MODELOS_ESPECIAIS: ModeloEtiqueta[] = [
  ...MODELOS_ROLOS,
  ...MODELOS_A4,
]

export default function EtiquetasPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const supabase = createBrowserClient()
  const inputBuscaRef = useRef<HTMLInputElement>(null)

  // Estados
  const [query, setQuery] = useState("")
  const [produtos, setProdutos] = useState<Produto[]>([])
  const [produtoSelecionado, setProdutoSelecionado] = useState<number>(-1)
  const [loading, setLoading] = useState(false)
  const [itensEtiqueta, setItensEtiqueta] = useState<ItemEtiqueta[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [filiais, setFiliais] = useState<any[]>([])
  const [filialFiltro, setFilialFiltro] = useState<string>("todas")
  
  // Modelo e opcoes
  const [modeloSelecionado, setModeloSelecionado] = useState<string>("bobina-40x25")
  const [modelosPersonalizados, setModelosPersonalizados] = useState<ModeloEtiqueta[]>([])
  const [impressora, setImpressora] = useState<string>("padrao")
  
  // Opcoes de exibicao
  const [mostrarNome, setMostrarNome] = useState(true)
  const [mostrarCodigoBarras, setMostrarCodigoBarras] = useState(true)
  const [mostrarEan, setMostrarEan] = useState(true)
  const [mostrarPreco, setMostrarPreco] = useState(true)
  const [mostrarCodigoInterno, setMostrarCodigoInterno] = useState(false)
  const [mostrarLogotipo, setMostrarLogotipo] = useState(false)

  // Alteracoes do dia
  const [produtosAlterados, setProdutosAlterados] = useState<any[]>([])
  const [mostrarAlteracoes, setMostrarAlteracoes] = useState(false)
  const [carregandoAlteracoes, setCarregandoAlteracoes] = useState(false)
  const [dataAlteracoes, setDataAlteracoes] = useState(() => new Date().toISOString().split("T")[0])
  const [filtroOrigemAlteracao, setFiltroOrigemAlteracao] = useState<string>("todos")

  // Dialogs
  const [showDialogQuantidade, setShowDialogQuantidade] = useState(false)
  const [produtoParaAdicionar, setProdutoParaAdicionar] = useState<Produto | null>(null)
  const [quantidadeInput, setQuantidadeInput] = useState("1")
  const [showDialogSalvar, setShowDialogSalvar] = useState(false)
  const [nomeModeloSalvar, setNomeModeloSalvar] = useState("")
  
  // Dialog Novo Modelo Personalizado
  const [showDialogNovoModelo, setShowDialogNovoModelo] = useState(false)
  const [novoModelo, setNovoModelo] = useState({
    nome: "",
    largura: 40,
    altura: 25,
    colunas: 1,
    linhas: 1,
    gapHorizontal: 0,
    gapVertical: 0,
    margemEsquerda: 0,
    margemDireita: 0,
    margemSuperior: 0,
    paddingInterno: 0
  })
  const [editandoModelo, setEditandoModelo] = useState<string | null>(null)

  useEffect(() => {
    carregarDadosIniciais()
  }, [])

  // Carregar produtos da URL (vindos da movimentacao de entrada)
  useEffect(() => {
    async function carregarProdutosUrl() {
      const produtosParam = searchParams.get("produtos")
      if (!produtosParam || !empresaId) return

      // Formato: "id1:qtd1,id2:qtd2,..."
      const itensUrl = produtosParam.split(",").map(item => {
        const [id, qtd] = item.split(":")
        return { id, quantidade: parseInt(qtd) || 1 }
      }).filter(item => item.id)

      if (itensUrl.length === 0) return

      // Buscar produtos no banco
      const ids = itensUrl.map(i => i.id)
      const { data: produtosData } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_venda")
        .in("id", ids)

      if (produtosData) {
        const novosItens: ItemEtiqueta[] = []
        for (const item of itensUrl) {
          const prod = produtosData.find(p => p.id === item.id)
          if (prod) {
            novosItens.push({
              produto: prod,
              quantidade: item.quantidade
            })
          }
        }
        setItensEtiqueta(novosItens)
      }
    }
    carregarProdutosUrl()
  }, [empresaId, searchParams])

  useEffect(() => {
    if (query.length >= 1 && empresaId) {
      buscarProdutos()
    } else {
      setProdutos([])
    }
  }, [query, empresaId])

  async function carregarDadosIniciais() {
    // Usar funcao centralizada que valida usuario e limpa cache invalido
    const { empresaId: empId, error } = await getEmpresaId()
    
    if (!empId || error) {
      console.error("[v0] Erro ao obter empresa:", error)
      return
    }

    setEmpresaId(empId)

    // Carregar filiais
    const { data: filiaisData } = await supabase
      .from("filiais")
      .select("id, codigo, nome")
      .eq("empresa_id", empId)
      .eq("ativa", true)
      .order("codigo")
    if (filiaisData) setFiliais(filiaisData)

      // Carregar modelos personalizados
    const { data: modelos } = await supabase
      .from("modelos_etiqueta")
      .select("*")
      .eq("ativo", true)
      
  if (modelos) {
      setModelosPersonalizados(modelos.map(m => ({
        id: `custom-${m.id}`,
        nome: m.nome,
        largura: Number(m.largura_mm),
        altura: Number(m.altura_mm),
        colunas: m.colunas || 1,
        linhas: m.linhas || 1,
        tipo: "Personalizado",
        gapHorizontal: Number(m.espacamento_horizontal_mm) || 0,
        gapVertical: Number(m.espacamento_vertical_mm) || 0,
        margemEsquerda: Number(m.margem_esquerda_mm) || 0,
        margemDireita: Number(m.margem_direita_mm) || 0,
        margemSuperior: Number(m.margem_superior_mm) || 0,
        paddingInterno: Number(m.padding_interno_mm) || 0
      })))
    }
  }

  async function carregarAlteracoesDoDia(dataSelecionada?: string) {
    if (!empresaId) return
    setCarregandoAlteracoes(true)
    try {
      const dataFiltro = dataSelecionada || dataAlteracoes
      const inicioDia = `${dataFiltro}T00:00:00.000Z`
      const fimDia = `${dataFiltro}T23:59:59.999Z`

      // 1. Buscar produtos com preco alterado no dia (updated_at mudou)
      const { data: alterados } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, updated_at")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .gte("updated_at", inicioDia)
        .lte("updated_at", fimDia)
        .order("updated_at", { ascending: false })
        .limit(500)

      // 2. Buscar produtos que entraram por NFe no mesmo dia (estoque_historico com origem ENTRADA_NOTA)
      const { data: entradasNfe } = await supabase
        .from("estoque_historico")
        .select("produto_id")
        .eq("empresa_id", empresaId)
        .eq("origem", "ENTRADA_NOTA")
        .gte("created_at", inicioDia)
        .lte("created_at", fimDia)
        .limit(500)

      // 3. Buscar tambem da tabela produtos_alterados (conferencia de nota)
      const { data: alteradosConf } = await supabase
        .from("produtos_alterados")
        .select("produto_id, tipo_alteracao, created_at")
        .eq("empresa_id", empresaId)
        .gte("created_at", inicioDia)
        .lte("created_at", fimDia)
        .limit(500)

      // Coletar IDs de produtos que vieram por nota fiscal
      const produtosNfeIds = new Set<string>()
      if (entradasNfe) {
        for (const e of entradasNfe) {
          if (e.produto_id) produtosNfeIds.add(e.produto_id)
        }
      }
      if (alteradosConf) {
        for (const a of alteradosConf) {
          if (a.tipo_alteracao === "ENTRADA_NOTA" && a.produto_id) {
            produtosNfeIds.add(a.produto_id)
          }
        }
      }

      // Merge: combinar resultados
      const prodMap = new Map<string, any>()
      if (alterados) {
        for (const p of alterados) {
          const origem = produtosNfeIds.has(p.id) ? "nfe" : "manual"
          prodMap.set(p.id, { ...p, origem })
        }
      }

      // Buscar dados dos produtos de NFe que NAO estao na lista de updated_at
      const nfeIdsFaltando = Array.from(produtosNfeIds).filter(id => !prodMap.has(id))
      if (nfeIdsFaltando.length > 0) {
        for (let i = 0; i < nfeIdsFaltando.length; i += 100) {
          const batch = nfeIdsFaltando.slice(i, i + 100)
          const { data: prodNfe } = await supabase
            .from("produtos")
            .select("id, codigo, codigo_barras, descricao, preco_venda, preco_custo, updated_at")
            .in("id", batch)
            .eq("ativo", true)
          if (prodNfe) {
            for (const p of prodNfe) {
              prodMap.set(p.id, { ...p, origem: "nfe" })
            }
          }
        }
      }

      setProdutosAlterados(Array.from(prodMap.values()))
    } catch {
      // silently fail
    } finally {
      setCarregandoAlteracoes(false)
    }
  }

  function imprimirRelatorioAlteracoes() {
    const listaFiltrada = filtroOrigemAlteracao === "todos"
      ? produtosAlterados
      : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)

    const dataFormatada = new Date(dataAlteracoes + "T12:00:00").toLocaleDateString("pt-BR")
    const origemLabel = filtroOrigemAlteracao === "todos" ? "Todos" : filtroOrigemAlteracao === "nfe" ? "Nota Fiscal" : "Alteracao Manual"

    const linhas = listaFiltrada.map((p, i) => `
      <tr style="border-bottom:1px solid #eee;">
        <td style="padding:4px 6px;font-size:11px;text-align:center;">${i + 1}</td>
        <td style="padding:4px 6px;font-size:11px;">${p.codigo}</td>
        <td style="padding:4px 6px;font-size:11px;">${p.codigo_barras || "-"}</td>
        <td style="padding:4px 6px;font-size:11px;">${p.descricao}</td>
        <td style="padding:4px 6px;font-size:11px;text-align:right;">R$ ${Number(p.preco_venda || 0).toFixed(2).replace(".", ",")}</td>
        <td style="padding:4px 6px;font-size:11px;text-align:center;">${p.origem === "nfe" ? "NFe" : "Manual"}</td>
      </tr>
    `).join("")

    const html = `
      <html><head><title>Relatorio Alteracoes de Preco</title></head>
      <body style="font-family:Arial,sans-serif;padding:20px;">
        <h2 style="text-align:center;margin-bottom:2px;">Relatorio de Alteracoes de Preco</h2>
        <p style="text-align:center;color:#666;font-size:12px;margin-top:0;">
          Data: ${dataFormatada} | Origem: ${origemLabel} | Total: ${listaFiltrada.length} produto(s)
        </p>
        <table style="width:100%;border-collapse:collapse;margin-top:10px;">
          <thead>
            <tr style="background:#f0f0f0;border-bottom:2px solid #333;">
              <th style="padding:6px;font-size:11px;text-align:center;width:30px;">#</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Codigo</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Cod.Barras</th>
              <th style="padding:6px;font-size:11px;text-align:left;">Descricao</th>
              <th style="padding:6px;font-size:11px;text-align:right;">Preco Venda</th>
              <th style="padding:6px;font-size:11px;text-align:center;">Origem</th>
            </tr>
          </thead>
          <tbody>${linhas}</tbody>
        </table>
        <p style="text-align:right;font-size:10px;color:#999;margin-top:20px;">Impresso em ${new Date().toLocaleString("pt-BR")}</p>
      </body></html>
    `
    const w = window.open("", "_blank")
    if (w) {
      w.document.write(html)
      w.document.close()
      w.print()
    }
  }
  
  async function buscarProdutos() {
    if (!empresaId) return
    setLoading(true)

    const [{ data }, precosOferta] = await Promise.all([
      supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, preco_venda")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or(`descricao.ilike.%${query}%,codigo.ilike.%${query}%,codigo_barras.ilike.%${query}%`)
        .order("descricao")
        .limit(50),
      buscarPrecosOfertaPDV(supabase)
    ])

    // Aplicar preco de oferta se existir
    const produtosComOferta = (data || []).map((p: Produto) => {
      const oferta = precosOferta.get(p.id)
      return {
        ...p,
        preco_oferta: oferta ? oferta.preco : null,
      }
    })

    setProdutos(produtosComOferta)
    setProdutoSelecionado(produtosComOferta.length > 0 ? 0 : -1)
    setLoading(false)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setProdutoSelecionado(prev => Math.min(prev + 1, Math.min(produtos.length - 1, 4)))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setProdutoSelecionado(prev => Math.max(prev - 1, 0))
    } else if (e.key === "Enter" && produtoSelecionado >= 0 && produtos[produtoSelecionado]) {
      e.preventDefault()
      abrirDialogQuantidade(produtos[produtoSelecionado])
    }
  }

  function abrirDialogQuantidade(produto: Produto) {
    setProdutoParaAdicionar(produto)
    setQuantidadeInput("1")
    setShowDialogQuantidade(true)
  }

  function confirmarAdicao() {
    if (!produtoParaAdicionar) return
    
    const qtd = parseInt(quantidadeInput) || 1
    const existente = itensEtiqueta.findIndex(i => i.produto.id === produtoParaAdicionar.id)
    
    if (existente >= 0) {
      const novos = [...itensEtiqueta]
      novos[existente].quantidade += qtd
      setItensEtiqueta(novos)
    } else {
      setItensEtiqueta([...itensEtiqueta, { produto: produtoParaAdicionar, quantidade: qtd }])
    }
    
    setShowDialogQuantidade(false)
    setProdutoParaAdicionar(null)
    setQuery("")
    setProdutos([])
    inputBuscaRef.current?.focus()
  }

  function removerItem(index: number) {
    setItensEtiqueta(itensEtiqueta.filter((_, i) => i !== index))
  }

  function getModeloAtual(): ModeloEtiqueta | undefined {
  // Primeiro busca nos modelos personalizados do usuario
  const personalizado = modelosPersonalizados.find(m => m.id === modeloSelecionado)
  if (personalizado) return personalizado
  // Depois busca nos modelos especiais pre-definidos
  return MODELOS_ESPECIAIS.find(m => m.id === modeloSelecionado)
  }

  async function salvarModelo() {
    if (!nomeModeloSalvar.trim()) return
    
    const modelo = getModeloAtual()
    if (!modelo) return

    const { data, error } = await supabase
      .from("modelos_etiqueta")
      .insert({
        nome: nomeModeloSalvar,
        largura_mm: modelo.largura,
        altura_mm: modelo.altura,
        colunas: modelo.colunas,
        linhas: modelo.linhas,
        mostrar_nome_produto: mostrarNome,
        mostrar_codigo_barras: mostrarCodigoBarras,
        mostrar_ean: mostrarEan,
        mostrar_preco: mostrarPreco,
        mostrar_codigo_interno: mostrarCodigoInterno,
        impressora_padrao: impressora
      })
      .select()
      .single()

    if (data) {
      setModelosPersonalizados([...modelosPersonalizados, {
        id: `custom-${data.id}`,
        nome: data.nome,
        largura: Number(data.largura_mm),
        altura: Number(data.altura_mm),
        colunas: data.colunas || 1,
        linhas: data.linhas || 1,
        tipo: "Personalizado"
      }])
      setModeloSelecionado(`custom-${data.id}`)
    }

    setShowDialogSalvar(false)
    setNomeModeloSalvar("")
  }

  async function salvarNovoModelo() {
    if (!novoModelo.nome.trim()) return
    
    // Se estiver editando, atualizar o modelo existente
    if (editandoModelo) {
      const modeloId = editandoModelo.replace("custom-", "")
      const { error } = await supabase
        .from("modelos_etiqueta")
        .update({
          nome: novoModelo.nome,
          largura_mm: novoModelo.largura,
          altura_mm: novoModelo.altura,
          colunas: novoModelo.colunas,
          linhas: novoModelo.linhas,
          espacamento_horizontal_mm: novoModelo.gapHorizontal,
          espacamento_vertical_mm: novoModelo.gapVertical,
  margem_esquerda_mm: novoModelo.margemEsquerda,
  margem_direita_mm: novoModelo.margemDireita,
  margem_superior_mm: novoModelo.margemSuperior,
  padding_interno_mm: novoModelo.paddingInterno
  })
  .eq("id", modeloId)
      
      if (!error) {
        // Atualizar na lista local
        setModelosPersonalizados(prev => prev.map(m => 
          m.id === editandoModelo ? {
            ...m,
            nome: novoModelo.nome,
            largura: novoModelo.largura,
            altura: novoModelo.altura,
            colunas: novoModelo.colunas,
            linhas: novoModelo.linhas,
  gapHorizontal: novoModelo.gapHorizontal,
  gapVertical: novoModelo.gapVertical,
  margemEsquerda: novoModelo.margemEsquerda,
  margemDireita: novoModelo.margemDireita,
  margemSuperior: novoModelo.margemSuperior,
  paddingInterno: novoModelo.paddingInterno
  } : m
  ))
  }
  
  setShowDialogNovoModelo(false)
  setEditandoModelo(null)
  setNovoModelo({ nome: "", largura: 40, altura: 25, colunas: 1, linhas: 1, gapHorizontal: 0, gapVertical: 0, margemEsquerda: 0, margemDireita: 0, margemSuperior: 0, paddingInterno: 0 })
  return
    }
    
    // Criar novo modelo
    const { data } = await supabase
      .from("modelos_etiqueta")
      .insert({
        nome: novoModelo.nome,
        largura_mm: novoModelo.largura,
        altura_mm: novoModelo.altura,
        colunas: novoModelo.colunas,
        linhas: novoModelo.linhas,
        espacamento_horizontal_mm: novoModelo.gapHorizontal,
        espacamento_vertical_mm: novoModelo.gapVertical,
  margem_esquerda_mm: novoModelo.margemEsquerda,
  margem_direita_mm: novoModelo.margemDireita,
  margem_superior_mm: novoModelo.margemSuperior,
  padding_interno_mm: novoModelo.paddingInterno,
  mostrar_nome_produto: mostrarNome,
        mostrar_codigo_barras: mostrarCodigoBarras,
        mostrar_ean: mostrarEan,
        mostrar_preco: mostrarPreco,
        mostrar_codigo_interno: mostrarCodigoInterno,
        impressora_padrao: impressora
      })
      .select()
      .single()

    if (data) {
      const novoModeloObj: ModeloEtiqueta = {
        id: `custom-${data.id}`,
        nome: data.nome,
        largura: Number(data.largura_mm),
        altura: Number(data.altura_mm),
        colunas: data.colunas || 1,
        linhas: data.linhas || 1,
        tipo: "Personalizado",
  gapHorizontal: novoModelo.gapHorizontal,
  gapVertical: novoModelo.gapVertical,
  margemEsquerda: novoModelo.margemEsquerda,
  margemDireita: novoModelo.margemDireita,
  margemSuperior: novoModelo.margemSuperior,
  paddingInterno: novoModelo.paddingInterno
  }
  setModelosPersonalizados([...modelosPersonalizados, novoModeloObj])
      setModeloSelecionado(`custom-${data.id}`)
    }

  setShowDialogNovoModelo(false)
  setEditandoModelo(null)
  setNovoModelo({ nome: "", largura: 40, altura: 25, colunas: 1, linhas: 1, gapHorizontal: 0, gapVertical: 0, margemEsquerda: 0, margemDireita: 0, margemSuperior: 0, paddingInterno: 0 })
  }

  async function excluirModeloPersonalizado(modeloId: string) {
    const dbId = modeloId.replace("custom-", "")
    await supabase
      .from("modelos_etiqueta")
      .update({ ativo: false })
      .eq("id", dbId)
    
    setModelosPersonalizados(modelosPersonalizados.filter(m => m.id !== modeloId))
    if (modeloSelecionado === modeloId) {
      setModeloSelecionado("bobina-40x25")
    }
  }

  // Retorna o preco efetivo (oferta se existir, senao preco_venda)
  function getPrecoEfetivo(produto: Produto): number {
    return produto.preco_oferta ?? Number(produto.preco_venda || 0)
  }

  function formatPreco(valor: number): string {
    return valor.toFixed(2).replace(".", ",")
  }

  function gerarEtiquetaHtml(item: ItemEtiqueta, i: number, modelo: ModeloEtiqueta): string {
    const modeloId = modelo.id

    // PIMACO 4320 (34x23mm) - Layout vertical compacto
    if (modeloId === "pimaco-4320") {
      return `
        <div class="etiqueta etiqueta-pimaco4320" style="width:34mm;height:23mm;">
          ${mostrarNome ? `<div class="nome">${item.produto.descricao.substring(0, 28)}</div>` : ""}
          ${mostrarCodigoBarras && item.produto.codigo_barras ? `<svg id="bc_${item.produto.id}_${i}"></svg>` : ""}
          <div class="bottom-row">
            ${mostrarEan && item.produto.codigo_barras ? `<span class="ean">${item.produto.codigo_barras}</span>` : ""}
            ${mostrarPreco ? `<span class="preco">${formatPreco(getPrecoEfetivo(item.produto))}</span>` : ""}
          </div>
        </div>`
    }

    // Gondola 95x30mm - Nome topo, barcode esquerda com EAN, preco grande vermelho direita
    if (modeloId === "gondola-105x30") {
      return `
        <div class="etiqueta etiqueta-gondola105">
          ${mostrarNome ? `<div class="nome-gondola">${item.produto.descricao.substring(0, 45)}</div>` : ""}
          <div class="corpo-gondola">
            <div class="left-gondola">
              ${mostrarCodigoBarras && item.produto.codigo_barras ? `<svg id="bc_${item.produto.id}_${i}"></svg>` : ""}
              ${mostrarEan && item.produto.codigo_barras ? `<div class="ean-gondola">${item.produto.codigo_barras}</div>` : ""}
            </div>
            ${mostrarPreco ? `<div class="preco-gondola"><span class="rs">R$</span> <span class="valor">${formatPreco(getPrecoEfetivo(item.produto))}</span></div>` : ""}
          </div>
        </div>`
    }

    // GONDOLA 102x30mm - Layout simples: Nome + linha pontilhada | Barcode + EAN | Preço
    if (modeloId === "gondola-102x30" || modeloId === "a4-gondola-102x30") {
      const precoPartes = formatPreco(getPrecoEfetivo(item.produto)).split(',')
      return `
        <div class="gondola102">
          ${mostrarNome ? `<div class="gondola102-nome">${item.produto.descricao.substring(0, 45)}</div>` : ''}
          <div class="gondola102-corpo">
            <div class="gondola102-left">
              ${mostrarCodigoBarras && item.produto.codigo_barras ? `<svg id="bc_${item.produto.id}_${i}"></svg>` : ""}
              ${mostrarEan ? `<span class="gondola102-ean">${item.produto.codigo_barras || item.produto.codigo}</span>` : ""}
            </div>
            ${mostrarPreco ? `<div class="gondola102-preco"><span class="rs">R$</span> <span class="valor">${precoPartes[0]},${precoPartes[1] || '00'}</span></div>` : ""}
          </div>
        </div>`
    }

    // ETIQUETA 102x70mm - Layout EXATO conforme modelo físico Lojas Caraibeiras
    // TOPO: "Lojas Caraibeiras" horizontal + linha
    // DESCRIÇÃO: Nome produto HORIZONTAL centralizado
    // LATERAIS: "Lojas Caraibeiras" VERTICAL esquerda e direita
    // CENTRO: Preço HORIZONTAL grande vermelho
    // INFERIOR: Linha + Barcode HORIZONTAL + EAN à direita
    if (modeloId === "etiqueta-105x70") {
      return `
        <div class="et105">
          <div class="et105-topo">Lojas Caraibeiras</div>
          ${mostrarNome ? `<div class="et105-desc-topo">${item.produto.descricao.substring(0, 50)}</div>` : '<div class="et105-desc-topo"></div>'}
          <div class="et105-corpo">
            <div class="et105-lat-esq">Lojas Caraibeiras</div>
            <div class="et105-preco">
              ${mostrarPreco ? `<span>R$${formatPreco(getPrecoEfetivo(item.produto))}</span>` : ""}
            </div>
            <div class="et105-lat-dir">Lojas Caraibeiras</div>
          </div>
          <div class="et105-inferior">
            <div class="et105-barcode">
              ${mostrarCodigoBarras && item.produto.codigo_barras ? `<svg id="bc_${item.produto.id}_${i}"></svg>` : ""}
            </div>
            ${mostrarEan ? `<span class="et105-ean">${item.produto.codigo_barras || item.produto.codigo}</span>` : ""}
          </div>
        </div>`
    }
    
    // A4 105x70mm - Lojas Caraibeiras vertical esq/dir, produto centro, barcode+preco no rodape
    if (modeloId === "a4-120x80") {
      return `
        <div class="etiqueta etiqueta-a4-120">
          <div class="loja-lateral-esq">Lojas Caraibeiras</div>
          <div class="loja-lateral-dir">Lojas Caraibeiras</div>
          <div class="conteudo-a4">
            <div class="header-a4">
              ${mostrarLogotipo ? `<img src="/logo-lojas-caraibeiras.png" class="logo-a4" alt="Logo" onerror="this.style.display='none'" />` : ""}
              <span class="loja-nome-header">Lojas Caraibeiras</span>
            </div>
            ${mostrarNome ? `<div class="produto-a4">${item.produto.descricao}</div>` : ""}
            ${mostrarPreco ? `<div class="preco-a4">R$${formatPreco(getPrecoEfetivo(item.produto))}</div>` : ""}
            <div class="footer-a4">
              <div class="barcode-a4">
                ${mostrarCodigoBarras && item.produto.codigo_barras ? `<svg id="bc_${item.produto.id}_${i}"></svg>` : ""}
              </div>
              ${item.produto.codigo_barras ? `<div class="ean-a4">${item.produto.codigo_barras}</div>` : ""}
              ${mostrarCodigoInterno ? `<div class="codigo-a4">Cod: ${item.produto.codigo}</div>` : ""}
            </div>
          </div>
        </div>`
    }

    // Layout padrao generico
    return `
      <div class="etiqueta" style="width:${modelo.largura}mm;height:${modelo.altura}mm;">
        ${mostrarNome ? `<div class="nome">${item.produto.descricao.substring(0, 30)}</div>` : ""}
        ${mostrarCodigoBarras && item.produto.codigo_barras ? `<svg id="bc_${item.produto.id}_${i}"></svg>` : ""}
        ${mostrarEan && item.produto.codigo_barras ? `<div class="ean">${item.produto.codigo_barras}</div>` : ""}
        ${mostrarPreco ? `<div class="preco">R$ ${formatPreco(getPrecoEfetivo(item.produto))}</div>` : ""}
        ${mostrarCodigoInterno ? `<div class="codigo">Cod: ${item.produto.codigo}</div>` : ""}
      </div>`
  }

  function getEstilosModelo(modelo: ModeloEtiqueta, imp?: string, numLinhas?: number): string {
    const modeloId = modelo.id
    const isArgox = (imp || impressora) === "argox"

// PIMACO 4320 - Rolo continuo com 3 colunas (102mm largura total) - SEM AVANÇO DE PÁGINA
    if (modeloId === "pimaco-4320") {
      // Altura da etiqueta PIMACO = 23mm por linha
      // Calcular altura exata para parar na posicao certa
      const alturaLinha = 23 // mm
      const alturaTotal = numLinhas ? numLinhas * alturaLinha : alturaLinha
      
      return `
        @page {
          size: 102mm ${alturaTotal}mm;
          margin: 0 !important;
          padding: 0 !important;
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html, body { 
          margin: 0 !important; 
          padding: 0 !important; 
          width: 102mm; 
          height: ${alturaTotal}mm !important;
          min-height: 0 !important;
          max-height: ${alturaTotal}mm !important;
          overflow: hidden !important;
        }
        .etiquetas {
          width: 102mm;
          height: ${alturaTotal}mm;
          margin: 0 !important;
          padding: 0 !important;
          line-height: 0;
          display: block;
          overflow: hidden;
        }
        .row-pimaco {
          width: 102mm;
          height: 23mm;
          display: flex;
          margin: 0 !important;
          padding: 0 !important;
          page-break-inside: avoid !important;
          page-break-after: avoid !important;
          page-break-before: avoid !important;
          break-inside: avoid !important;
          break-after: avoid !important;
          break-before: avoid !important;
        }
        .row-pimaco:last-child {
          page-break-after: avoid !important;
          break-after: avoid !important;
        }
        .etiqueta-pimaco4320 {
          width: 34mm; height: 23mm;
          padding: 1mm;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          overflow: hidden;
          font-size: 6pt; line-height: normal;
          box-sizing: border-box;
        }
        .etiqueta-pimaco4320 .nome { font-size: 6pt; font-weight: bold; text-align: center; line-height: 1.1; margin-bottom: 0.5mm; max-height: 7mm; overflow: hidden; }
        .etiqueta-pimaco4320 svg { max-width: 30mm; height: 10mm; }
        .etiqueta-pimaco4320 .bottom-row { display: flex; justify-content: space-between; width: 100%; padding: 0 1mm; align-items: flex-end; }
        .etiqueta-pimaco4320 .ean { font-size: 5pt; color: #333; }
        .etiqueta-pimaco4320 .preco { font-size: 8pt; font-weight: bold; }
        @media print {
          html, body { height: auto !important; min-height: 0 !important; }
          .etiquetas { height: auto !important; }
          .row-pimaco { 
            page-break-after: avoid !important; 
            break-after: avoid !important; 
            page-break-before: avoid !important;
            break-before: avoid !important;
          }
        }
      `
    }

    // Gondola 95x30mm - Argox = 1 coluna (rolo), A4 = 2 colunas com borda
    if (modeloId === "gondola-105x30") {
      const commonStyles = `
        .nome-gondola { font-size: 8pt; font-weight: bold; border-bottom: 0.5pt dashed #999; padding-bottom: 0.5mm; margin-bottom: 1mm; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .corpo-gondola { display: flex; align-items: center; justify-content: space-between; flex: 1; }
        .left-gondola { display: flex; flex-direction: column; align-items: flex-start; }
        .left-gondola svg { height: 14mm; width: auto; max-width: 35mm; }
        .ean-gondola { font-size: 6pt; color: #333; margin-top: 0.5mm; }
        .preco-gondola { text-align: right; color: #cc0000; }
        .preco-gondola .rs { font-size: 12pt; font-weight: bold; color: #cc0000; }
        .preco-gondola .valor { font-size: 22pt; font-weight: 900; letter-spacing: -0.5pt; color: #cc0000; }
      `
      if (isArgox) {
        return `
          @page { size: 95mm 30mm; margin: 0; }
          .etiquetas { display: block; }
          .etiqueta-gondola105 {
            width: 95mm; height: 30mm;
            padding: 1mm 2mm;
            display: flex; flex-direction: column;
            overflow: hidden; page-break-after: always;
            border: 0.5pt solid #333;
            box-sizing: border-box;
          }
          ${commonStyles}
        `
      }
      // A4 com 2 colunas lado a lado - gap minimo
      return `
        @page { size: A4 portrait; margin: 5mm 5mm; }
        .etiquetas {
          display: grid;
          grid-template-columns: 95mm 95mm;
          gap: 1mm 2mm;
          justify-content: center;
        }
        .etiqueta-gondola105 {
          width: 95mm; height: 30mm;
          padding: 1mm 2mm;
          display: flex; flex-direction: column;
          overflow: hidden;
          border: 0.5pt solid #333;
          box-sizing: border-box;
          page-break-inside: avoid;
        }
        ${commonStyles}
      `
    }

    // GONDOLA 102x30mm - Layout simples: Nome + linha pontilhada | Barcode + EAN | Preço
    if (modeloId === "gondola-102x30" || modeloId === "a4-gondola-102x30") {
      const isRolo = modeloId === "gondola-102x30"
      const commonGondola102 = `
        .gondola102 {
          width: 102mm; height: 30mm;
          padding: 1.5mm 2mm;
          display: flex; flex-direction: column;
          overflow: hidden;
          box-sizing: border-box;
          font-family: Arial, sans-serif;
          border: 0.5pt solid #333;
        }
        .gondola102-nome { 
          font-size: 9pt; font-weight: bold; 
          border-bottom: 0.5pt dashed #666; 
          padding-bottom: 1mm; 
          margin-bottom: 1mm; 
          white-space: nowrap; 
          overflow: hidden; 
          text-overflow: ellipsis; 
        }
        .gondola102-corpo { 
          display: flex; 
          align-items: center; 
          justify-content: space-between; 
          flex: 1; 
        }
        .gondola102-left { 
          display: flex; 
          flex-direction: column; 
          align-items: flex-start; 
        }
        .gondola102-left svg { 
          height: 12mm; 
          width: auto; 
          max-width: 45mm; 
        }
        .gondola102-ean { 
          font-size: 8pt; 
          color: #333; 
          margin-top: 0.5mm; 
          font-weight: bold;
        }
        .gondola102-preco { 
          text-align: right; 
        }
        .gondola102-preco .rs { 
          font-size: 14pt; 
          font-weight: bold; 
          color: #cc0000; 
        }
        .gondola102-preco .valor { 
          font-size: 26pt; 
          font-weight: 900; 
          letter-spacing: -0.5pt; 
          color: #cc0000; 
        }
        @media print {
          .gondola102-preco .rs, .gondola102-preco .valor { 
            color: #cc0000 !important; 
            -webkit-print-color-adjust: exact; 
            print-color-adjust: exact; 
          }
        }
      `
      if (isRolo) {
        return `
          @page { size: 102mm 30mm; margin: 0 !important; }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          html, body { margin: 0 !important; padding: 0 !important; width: 102mm; height: auto !important; }
          .etiquetas { display: block; width: 102mm; }
          ${commonGondola102}
          .gondola102 { page-break-after: avoid !important; break-after: avoid !important; }
        `
      }
      // A4 com 2 colunas
      return `
        @page { size: A4 portrait; margin: 5mm; }
        html, body { margin: 0; padding: 0; font-family: Arial, sans-serif; }
        .etiquetas {
          width: 210mm;
          display: flex;
          flex-wrap: wrap;
          justify-content: center;
          gap: 2mm;
        }
        ${commonGondola102}
        .gondola102 { page-break-inside: avoid; }
      `
    }

    // ETIQUETA 102x70mm - Layout EXATO conforme modelo físico Lojas Caraibeiras
    // TOPO: "Lojas Caraibeiras" + linha | DESCRIÇÃO horizontal | LATERAIS verticais | PREÇO horizontal | BARCODE horizontal inferior
    if (modeloId === "etiqueta-105x70") {
      return `
        @page { size: A4 portrait; margin: 5mm; }
        html, body { margin: 0; padding: 0; font-family: Arial, sans-serif; }
        .etiquetas { 
          width: 210mm;
          display: flex; 
          flex-wrap: wrap; 
          justify-content: center;
          gap: 2mm;
        }
        /* Container principal - 102mm largura x 70mm altura */
        .et105 {
          width: 102mm; height: 70mm;
          display: flex; flex-direction: column;
          border: 1.5pt solid #006633;
          box-sizing: border-box;
          background: #fff;
          page-break-inside: avoid;
          position: relative;
        }
        /* TOPO - "Lojas Caraibeiras" HORIZONTAL */
        .et105-topo {
          height: 6mm;
          display: flex; align-items: center; justify-content: center;
          font-size: 10pt; font-weight: 900; color: #006633;
          border-bottom: 1.5pt solid #006633;
        }
        /* DESCRIÇÃO - Nome produto HORIZONTAL abaixo da linha */
        .et105-desc-topo {
          height: 10mm;
          display: flex; align-items: center; justify-content: center;
          text-align: center;
          font-size: 8pt; font-weight: bold; color: #000;
          padding: 1mm 12mm;
          line-height: 1.1;
          overflow: hidden;
        }
        /* CORPO - Area central com laterais verticais */
        .et105-corpo {
          flex: 1; 
          display: flex; 
          position: relative;
          min-height: 0;
        }
        /* LATERAL ESQUERDA - "Lojas Caraibeiras" VERTICAL */
        .et105-lat-esq {
          width: 10mm;
          display: flex; align-items: center; justify-content: center;
          font-size: 8pt; font-weight: 900; color: #006633;
          writing-mode: vertical-rl;
          transform: rotate(180deg);
        }
        /* CENTRO - Preço HORIZONTAL grande vermelho */
        .et105-preco {
          flex: 1; 
          display: flex; 
          align-items: center; 
          justify-content: center;
        }
        .et105-preco span {
          font-size: 32pt; font-weight: 900; color: #cc0000;
          letter-spacing: -1pt;
        }
        /* LATERAL DIREITA - "Lojas Caraibeiras" VERTICAL */
        .et105-lat-dir {
          width: 10mm;
          display: flex; align-items: center; justify-content: center;
          font-size: 8pt; font-weight: 900; color: #006633;
          writing-mode: vertical-rl;
        }
        /* INFERIOR - Linha + Barcode HORIZONTAL + EAN */
        .et105-inferior {
          height: 14mm;
          border-top: 1.5pt solid #006633;
          display: flex;
          align-items: center;
          padding: 1mm 3mm;
        }
        .et105-barcode {
          flex: 1;
        }
        .et105-barcode svg { 
          width: 55mm !important; height: 10mm !important;
        }
        .et105-ean { 
          font-size: 8pt; font-weight: bold; color: #000;
          margin-left: 3mm;
        }
        @media print {
          .et105 { border-color: #006633 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .et105-topo, .et105-lat-esq, .et105-lat-dir { color: #006633 !important; }
          .et105-preco span { color: #cc0000 !important; }
        }
      `
    }
    
    // A4 105x70mm - 2 colunas, laterais verticais "Lojas Caraibeiras"
    if (modeloId === "a4-120x80") {
      return `
        @page { size: A4 portrait; margin: 5mm 0; }
        .etiquetas {
          display: grid;
          grid-template-columns: 105mm 105mm;
          gap: 0;
          justify-content: center;
        }
        .etiqueta-a4-120 {
          width: 105mm; height: 70mm;
          position: relative;
          overflow: hidden;
          border: 0.5pt solid #333;
          box-sizing: border-box;
          page-break-inside: avoid;
        }
        .loja-lateral-esq, .loja-lateral-dir {
          position: absolute; top: 0; bottom: 0; width: 10mm;
          display: flex; align-items: center; justify-content: center;
          writing-mode: vertical-rl;
          font-size: 9pt; font-weight: 900; color: #006633;
          -webkit-print-color-adjust: exact; print-color-adjust: exact;
          letter-spacing: 0.5pt;
        }
        .loja-lateral-esq { left: 0; transform: rotate(180deg); border-right: 0.5pt solid #006633; }
        .loja-lateral-dir { right: 0; border-left: 0.5pt solid #006633; }
        .conteudo-a4 {
          margin-left: 10mm; margin-right: 10mm;
          height: 100%; padding: 2mm 3mm;
          display: flex; flex-direction: column; justify-content: space-between;
          overflow: hidden;
        }
        .header-a4 { display: flex; align-items: center; gap: 2mm; border-bottom: 0.5pt solid #006633; padding-bottom: 1mm; margin-bottom: 1mm; }
        .logo-a4 { height: 6mm; width: auto; object-fit: contain; }
        .loja-nome-header { font-size: 9pt; font-weight: 900; color: #006633; }
        .produto-a4 { font-size: 11pt; font-weight: bold; text-align: center; line-height: 1.2; margin: 1mm 0 0 0; }
        .preco-a4 { font-size: 24pt; font-weight: 900; text-align: center; color: #cc0000; margin: 3mm 0 2mm 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; flex: 1; display: flex; align-items: center; justify-content: center; }
        .footer-a4 { display: flex; align-items: center; justify-content: space-between; gap: 2mm; border-top: 0.5pt solid #006633; padding-top: 1mm; margin-top: auto; }
        .barcode-a4 { flex-shrink: 0; }
        .barcode-a4 svg { height: 10mm; width: auto; max-width: 30mm; }
        .ean-a4 { font-size: 7pt; color: #333; text-align: center; }
        .codigo-a4 { font-size: 6pt; color: #333; text-align: right; }
      `
    }

    // Generico
    // Formula: (n+1)*gap + n*medida (com gap nas extremidades)
    const isBobina = modelo.tipo === "Bobina Termica" || modelo.tipo === "Joalheria" || modelo.tipo === "Gondola" || modelo.tipo === "Personalizado"
    const colunas = modelo.colunas || 1
    const gapH = modelo.gapHorizontal || 0
    const gapV = modelo.gapVertical || 0
    const margemEsq = modelo.margemEsquerda || 0
    const margemDir = modelo.margemDireita || 0
    // Formula: MedHorizontal = MgEsquerda + n*larguraEtiqueta + (n-1)*gapHorizontal + MgDireita
    const larguraTotal = margemEsq + (colunas * modelo.largura) + ((colunas > 1 ? colunas - 1 : 0) * gapH) + margemDir
    
    return `
      @page { ${isBobina ? `size: ${larguraTotal}mm var(--page-height); margin: 0;` : 'size: A4; margin: 5mm;'} }
      html, body { margin: 0; padding: 0; ${colunas > 1 ? `width: ${larguraTotal}mm;` : ''} }
      .etiquetas { 
        display: flex; 
        flex-wrap: wrap; 
        ${colunas > 1 ? `width: ${larguraTotal}mm; font-size: 0; line-height: 0;` : ''} 
        ${gapV > 0 ? `row-gap: ${gapV}mm;` : ''}
      }
      .row-etiquetas {
        width: ${larguraTotal}mm;
        height: ${modelo.altura}mm;
        display: flex;
        padding-left: ${margemEsq}mm;
        padding-right: ${margemDir}mm;
        ${gapH > 0 ? `gap: ${gapH}mm;` : ''}
      }
      .etiqueta { 
        width: ${modelo.largura}mm; 
        height: ${modelo.altura}mm; 
        box-sizing: border-box;
        padding: ${modelo.paddingInterno || 1}mm;
        display: flex; 
        flex-direction: column; 
        align-items: center;
        justify-content: flex-start;
        overflow: hidden;
        font-family: Arial, sans-serif;
        text-align: center;
      }
      .nome { font-size: ${Math.max(6, Math.min(8, modelo.altura / 4))}pt; font-weight: bold; text-align: center; line-height: 1.1; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; width: 100%; order: 1; }
      svg { max-width: 85%; height: ${Math.max(6, modelo.altura / 3)}mm; order: 2; }
      .ean { font-size: ${Math.max(5, Math.min(7, modelo.altura / 5))}pt; text-align: center; color: #000; order: 3; }
      .preco { font-size: ${Math.max(7, Math.min(10, modelo.altura / 3))}pt; font-weight: bold; text-align: center; order: 4; }
      .codigo { font-size: 5pt; color: #666; text-align: center; order: 5; }
    `
  }

  function imprimirEtiquetas() {
    const modelo = getModeloAtual()
    if (!modelo || itensEtiqueta.length === 0) return

    const printWindow = window.open("", "_blank")
    if (!printWindow) return

    let etiquetasHtml = ""
    const colunas = modelo.colunas || 1
    const gapH = modelo.gapHorizontal || 0
    const gapV = modelo.gapVertical || 0
    
    // Gerar todas as etiquetas primeiro
    const allLabels: string[] = []
    for (const item of itensEtiqueta) {
      for (let i = 0; i < item.quantidade; i++) {
        allLabels.push(gerarEtiquetaHtml(item, i, modelo))
      }
    }
    
    // Calcular numero de linhas e dimensoes totais para pagina continua (bobina)
    // Formula: MedHorizontal = MgEsquerda + n*larguraEtiqueta + (n-1)*gapHorizontal + MgDireita
    // Formula: MedVertical = MgSuperior + n*alturaEtiqueta + (n-1)*gapVertical + MgInferior
  const totalEtiquetas = allLabels.length
  const numLinhas = Math.ceil(totalEtiquetas / colunas)
  const margemEsq = modelo.margemEsquerda || 0
  const margemDir = modelo.margemDireita || 0
  const margemSup = modelo.margemSuperior || 0
  
  // IMPORTANTE: Usar dimensoes fixas baseadas no modelo para evitar problemas de impressao
  // A largura e sempre fixa: largura do modelo * colunas + gaps + margens
  const larguraTotal = margemEsq + (colunas * modelo.largura) + ((colunas > 1 ? colunas - 1 : 0) * gapH) + margemDir
  
  // A altura e calculada por linha individual, nao pelo total de etiquetas
  // Cada pagina tera apenas 1 linha de etiquetas para evitar cortes errados
  const alturaLinha = margemSup + modelo.altura + gapV
  
  // Para impressao, usamos altura fixa por linha em vez de altura total variavel
  const alturaTotal = margemSup + (numLinhas * modelo.altura) + ((numLinhas > 1 ? numLinhas - 1 : 0) * gapV)
    const isBobina = modelo.tipo === "Bobina Termica" || modelo.tipo === "Joalheria" || modelo.tipo === "Gondola" || modelo.tipo === "Personalizado"
    
    // Agrupar em linhas de acordo com o numero de colunas do modelo
    let totalLinhasReal = 1
    if (colunas > 1) {
      const totalLinhas = Math.ceil(allLabels.length / colunas)
      totalLinhasReal = totalLinhas
      const linhasHtml: string[] = []
      
      for (let r = 0; r < allLabels.length; r += colunas) {
        const linhaAtual = Math.floor(r / colunas) + 1
        const isPrimeiraLinha = linhaAtual === 1
        const rowLabels = allLabels.slice(r, r + colunas)
        
        // IMPORTANTE: Na PRIMEIRA linha (que sera impressa por ultimo apos inversao),
        // NAO preencher com etiquetas vazias para evitar desperdicio
        // As outras linhas preenchem para manter o alinhamento
        if (!isPrimeiraLinha) {
          // Preencher com etiquetas vazias apenas nas linhas que nao sao a primeira
          while (rowLabels.length < colunas) {
            if (modelo.id === "pimaco-4320") {
              rowLabels.push(`<div class="etiqueta etiqueta-pimaco4320" style="width:34mm;height:23mm;visibility:hidden;"></div>`)
            } else {
              rowLabels.push(`<div class="etiqueta" style="width:${modelo.largura}mm;height:${modelo.altura}mm;visibility:hidden;"></div>`)
            }
          }
        }
        
        const rowClass = modelo.id === "pimaco-4320" ? "row-pimaco" : "row-etiquetas"
        linhasHtml.push(`<div class="${rowClass}">${rowLabels.join("")}</div>`)
      }
      
      // INVERTER a ordem das linhas para impressao de baixo para cima
      // Assim as primeiras etiquetas ficam no final da pagina e saem primeiro na bobina
      etiquetasHtml += linhasHtml.reverse().join("")
    } else {
      // Modelos com 1 coluna - gerar sequencialmente
      for (const label of allLabels) {
        etiquetasHtml += label
      }
    }

    const barcodeHeight = modelo.id === "pimaco-4320" ? 25 : modelo.id === "gondola-105x30" ? 35 : modelo.id === "gondola-102x30" || modelo.id === "a4-gondola-102x30" ? 32 : modelo.id === "a4-120x80" ? 30 : modelo.id === "etiqueta-105x70" ? 40 : Math.max(20, modelo.altura * 0.4)
    const barcodeWidth = modelo.id === "pimaco-4320" ? 1 : modelo.id === "gondola-105x30" ? 1.5 : modelo.id === "gondola-102x30" || modelo.id === "a4-gondola-102x30" ? 1.5 : modelo.id === "a4-120x80" ? 1.5 : modelo.id === "etiqueta-105x70" ? 1.5 : 1.5

    // Para etiqueta 105x70mm, PIMACO, gondola e outros modelos especiais, usar estilos específicos
    // Passar totalLinhasReal para calcular altura exata do PIMACO
    const estilosEspeciais = getEstilosModelo(modelo, impressora, totalLinhasReal)
    const usarEstilosEspeciais = modelo.id === "etiqueta-105x70" || modelo.id === "gondola-105x30" || modelo.id === "gondola-102x30" || modelo.id === "a4-gondola-102x30" || modelo.id === "a4-120x80" || modelo.id === "pimaco-4320"

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Etiquetas</title>
        <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.5/dist/JsBarcode.all.min.js"><\/script>
        <style>
          ${usarEstilosEspeciais ? estilosEspeciais : `
          /* Tamanho de pagina fixo baseado no modelo - nao depende da quantidade */
          @page { 
            size: ${larguraTotal}mm auto; 
            margin: 0 !important; 
            padding: 0 !important; 
          }
          * { margin: 0; padding: 0; box-sizing: border-box; }
          html { margin: 0 !important; padding: 0 !important; }
          body { 
            margin: 0 !important; 
            padding: 0 !important; 
            width: ${larguraTotal}mm; 
            font-family: Arial, sans-serif; 
          }
          .etiquetas { 
            display: flex; 
            flex-wrap: wrap; 
            width: ${larguraTotal}mm;
            margin: 0;
            padding: ${margemSup}mm 0 0 0;
            ${gapV > 0 ? `row-gap: ${gapV}mm;` : ''}
          }
          .row-etiquetas {
            width: ${larguraTotal}mm;
            height: ${modelo.altura}mm;
            display: flex;
            margin: 0;
            padding: 0 0 0 ${margemEsq}mm;
            ${gapH > 0 ? `gap: ${gapH}mm;` : ''}
            page-break-inside: avoid;
          }
          .etiqueta {
            width: ${modelo.largura}mm;
            height: ${modelo.altura}mm;
            padding: 1mm; 
            display: flex; 
            flex-direction: column; 
            align-items: center; 
            justify-content: center; 
            overflow: hidden;
            box-sizing: border-box;
          }
          .nome { font-size: ${Math.max(6, modelo.altura / 5)}pt; font-weight: bold; text-align: center; margin-bottom: 1mm; line-height: 1.1; }
          svg { max-width: 95%; height: auto; }
          .preco { font-size: ${Math.max(10, modelo.altura / 3)}pt; font-weight: bold; margin-top: 1mm; }
          .codigo { font-size: 6pt; color: #666; }
          @media print {
            .etiqueta { border: none; }
            .etiqueta-pimaco4320 { border: none; }
            .etiqueta-gondola105 { border: 0.5pt solid #333 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .etiqueta-a4-120 { border: 0.5pt solid #333 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .loja-lateral-esq, .loja-lateral-dir { color: #006633 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .loja-lateral-esq { border-right: 0.5pt solid #006633 !important; }
            .loja-lateral-dir { border-left: 0.5pt solid #006633 !important; }
            .header-a4 { border-bottom-color: #006633 !important; }
            .footer-a4 { border-top-color: #006633 !important; }
            .loja-nome-header { color: #006633 !important; }
            .preco-a4 { color: #cc0000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .preco-gondola, .preco-gondola .rs, .preco-gondola .valor { color: #cc0000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          }
          `}
        </style>
      </head>
      <body>
        <div class="etiquetas">${etiquetasHtml}</div>
        <script>
          setTimeout(() => {
            ${itensEtiqueta.map((item) => 
              item.produto.codigo_barras && mostrarCodigoBarras ? 
              Array.from({length: item.quantidade}, (_, i) => `
                try { JsBarcode("#bc_${item.produto.id}_${i}", "${item.produto.codigo_barras}", { format: "EAN13", width: ${barcodeWidth}, height: ${barcodeHeight}, displayValue: false, margin: 0 }); } catch(e) { try { JsBarcode("#bc_${item.produto.id}_${i}", "${item.produto.codigo_barras}", { format: "CODE128", width: ${barcodeWidth * 0.7}, height: ${barcodeHeight}, displayValue: false, margin: 0 }); } catch(e2) { /* barcode format not supported, skip rendering */ } }
              `).join('') : ''
            ).join('')}
            window.print();
          }, 500);
        <\/script>
      </body>
      </html>
    `)
    printWindow.document.close()
  }

  const totalEtiquetas = itensEtiqueta.reduce((acc, item) => acc + item.quantidade, 0)
  const modelo = getModeloAtual()
  const primeiroItem = itensEtiqueta[0]

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden">
      {/* Header fixo */}
      <div className="bg-white border-b px-4 py-2 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <Tag className="h-4 w-4 text-blue-600" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">Impressao de Etiquetas</h1>
              <p className="text-xs text-slate-500">Geracao de etiquetas com codigo de barras</p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-1 bg-slate-100 rounded-lg">
            <span className="text-sm font-bold text-slate-700">{totalEtiquetas} etiqueta(s)</span>
          </div>
          <Button onClick={imprimirEtiquetas} disabled={itensEtiqueta.length === 0} size="sm" className="bg-blue-600 hover:bg-blue-700">
            <Printer className="h-4 w-4 mr-1" />
            Imprimir
          </Button>
        </div>
      </div>

      {/* Conteudo principal - altura fixa sem scroll */}
      <div className="flex-1 p-3 grid grid-cols-2 gap-3 overflow-hidden" style={{height: 'calc(100vh - 60px)'}}>
        {/* Coluna Esquerda */}
        <div className="flex flex-col gap-3 overflow-hidden">
          {/* Card 1: Busca de Produtos */}
          <Card className="flex-shrink-0">
            <CardHeader className="py-2 px-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Search className="h-4 w-4" />
                  Buscar Produtos
                </CardTitle>
                {filiais.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    <Label className="text-xs text-slate-500 whitespace-nowrap">Filial:</Label>
                    <Select value={filialFiltro} onValueChange={setFilialFiltro}>
                      <SelectTrigger className="h-7 text-xs w-[180px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="todas" className="text-xs">Todas as Filiais</SelectItem>
                        {filiais.map((f) => (
                          <SelectItem key={f.id} value={f.id} className="text-xs">{f.codigo} - {f.nome}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <Input
                ref={inputBuscaRef}
                placeholder="Digite codigo, descricao ou codigo de barras..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                autoFocus
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                inputMode="search"
                className="h-9"
              />
              {/* Lista de produtos - max 5 visiveis */}
              {produtos.length > 0 && (
                <div className="mt-2 border rounded-lg max-h-[140px] overflow-y-auto">
                  {produtos.slice(0, 50).map((produto, index) => (
                    <div
                      key={produto.id}
                      className={`px-2 py-1.5 cursor-pointer border-b last:border-b-0 flex justify-between items-center text-sm ${
                        index === produtoSelecionado ? "bg-blue-50" : "hover:bg-slate-50"
                      }`}
                      onClick={() => abrirDialogQuantidade(produto)}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate text-xs">{produto.descricao}</p>
                        <p className="text-xs text-slate-500">{produto.codigo} | {produto.codigo_barras || "Sem EAN"}</p>
                      </div>
                      <span className={`text-xs font-bold ml-2 ${produto.preco_oferta ? "text-red-600" : "text-emerald-600"}`}>
                        R$ {formatPreco(getPrecoEfetivo(produto))}
                        {produto.preco_oferta ? <span className="text-slate-400 line-through ml-1 text-[10px] font-normal">R$ {formatPreco(Number(produto.preco_venda || 0))}</span> : null}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between mt-2">
                <p className="text-xs text-slate-400">Setas para navegar, Enter para adicionar</p>
                <button
                  type="button"
                  onClick={() => { setMostrarAlteracoes(!mostrarAlteracoes); if (!mostrarAlteracoes) carregarAlteracoesDoDia() }}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                >
                  <Bell className="h-3 w-3" />
                  Alteracoes de Preco
                  {produtosAlterados.length > 0 && (
                    <Badge variant="destructive" className="h-4 px-1 text-[10px]">{produtosAlterados.length}</Badge>
                  )}
                </button>
              </div>
              {mostrarAlteracoes && (
                <div className="mt-2 border rounded-lg bg-amber-50/50">
                  <div className="px-2 py-1.5 border-b bg-amber-100/50 rounded-t-lg space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-800">Alteracoes de Preco</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={dataAlteracoes}
                          onChange={(e) => {
                            setDataAlteracoes(e.target.value)
                            carregarAlteracoesDoDia(e.target.value)
                          }}
                          className="text-[10px] border rounded px-1.5 py-0.5 bg-white"
                        />
                        <button type="button" onClick={() => carregarAlteracoesDoDia()} className="text-amber-600 hover:text-amber-800">
                          <RefreshCw className={`h-3 w-3 ${carregandoAlteracoes ? "animate-spin" : ""}`} />
                        </button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] text-amber-700">Filtrar:</span>
                        <select
                          value={filtroOrigemAlteracao}
                          onChange={(e) => setFiltroOrigemAlteracao(e.target.value)}
                          className="text-[10px] border rounded px-1.5 py-0.5 bg-white text-amber-800"
                        >
                          <option value="todos">Todos</option>
                          <option value="nfe">Nota Fiscal</option>
                          <option value="manual">Alteracao Manual</option>
                        </select>
                        <span className="text-[10px] text-amber-600">
                          ({(filtroOrigemAlteracao === "todos" ? produtosAlterados : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)).length})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={imprimirRelatorioAlteracoes}
                        className="flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 font-medium bg-white border rounded px-2 py-0.5"
                        title="Imprimir relatorio de alteracoes"
                      >
                        <Printer className="h-3 w-3" />
                        Imprimir
                      </button>
                    </div>
                  </div>
                  <div className="max-h-[120px] overflow-y-auto">
                    {(() => {
                      const listaFiltrada = filtroOrigemAlteracao === "todos"
                        ? produtosAlterados
                        : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)
                      return listaFiltrada.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-3">Nenhum produto alterado nesta data</p>
                      ) : (
                        listaFiltrada.map((p) => (
                          <div
                            key={p.id}
                            className="px-2 py-1 border-b last:border-b-0 flex justify-between items-center text-xs hover:bg-amber-50 cursor-pointer"
                            onClick={() => abrirDialogQuantidade({ id: p.id, codigo: p.codigo, codigo_barras: p.codigo_barras, descricao: p.descricao, preco_venda: p.preco_venda, preco_oferta: null })}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="font-medium truncate">{p.descricao}</p>
                              <p className="text-[10px] text-slate-500">
                                {p.codigo} | {p.codigo_barras || "Sem EAN"}
                                {p.origem === "nfe" && <span className="ml-1 text-blue-600 font-medium">[NFe]</span>}
                                {p.origem === "manual" && <span className="ml-1 text-orange-500">[Manual]</span>}
                              </p>
                            </div>
                            <span className="text-emerald-600 font-bold ml-2 whitespace-nowrap">R$ {formatPreco(Number(p.preco_venda || 0))}</span>
                          </div>
                        ))
                      )
                    })()}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Lista de Etiquetas */}
          <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
            <CardHeader className="py-2 px-3 flex-shrink-0">
              <CardTitle className="text-sm flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Lista de Etiquetas ({itensEtiqueta.length})
                </span>
                {itensEtiqueta.length > 0 && (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="h-7 text-xs px-3"
                    onClick={() => {
                      if (confirm("Deseja limpar toda a lista de etiquetas?")) {
                        setItensEtiqueta([])
                      }
                    }}
                  >
                    <Trash2 className="h-3 w-3 mr-1" />
                    Limpar Lista
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 flex-1 overflow-y-auto min-h-0">
              {itensEtiqueta.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-slate-400">
                  <Tag className="h-8 w-8 mb-1" />
                  <p className="text-xs">Nenhum produto adicionado</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {itensEtiqueta.map((item, index) => (
                    <div key={item.produto.id} className="flex items-center gap-2 p-2 bg-slate-50 rounded">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{item.produto.descricao}</p>
                        <p className="text-xs text-slate-500">{item.produto.codigo_barras || item.produto.codigo}</p>
                      </div>
                      <span className="text-xs font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded">
                        {item.quantidade}x
                      </span>
                      <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removerItem(index)}>
                        <Trash2 className="h-3 w-3 text-red-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Coluna Direita */}
        <div className="flex flex-col gap-3 overflow-hidden">
          {/* Card 1: Modelo de Etiqueta */}
          <Card className="flex-shrink-0">
            <CardHeader className="py-2 px-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  Modelo de Etiqueta
                </CardTitle>
                <div className="flex items-center gap-1">
                  <Label className="text-xs text-slate-500">Exibir:</Label>
                  <label className="flex items-center gap-1 text-xs">
                    <Checkbox checked={mostrarNome} onCheckedChange={(c) => setMostrarNome(c as boolean)} className="h-3 w-3" />
                    Nome
                  </label>
                  <label className="flex items-center gap-1 text-xs">
                    <Checkbox checked={mostrarCodigoBarras} onCheckedChange={(c) => setMostrarCodigoBarras(c as boolean)} className="h-3 w-3" />
                    Barras
                  </label>
                  <label className="flex items-center gap-1 text-xs">
                    <Checkbox checked={mostrarEan} onCheckedChange={(c) => setMostrarEan(c as boolean)} className="h-3 w-3" />
                    EAN
                  </label>
                  <label className="flex items-center gap-1 text-xs">
                    <Checkbox checked={mostrarPreco} onCheckedChange={(c) => setMostrarPreco(c as boolean)} className="h-3 w-3" />
                    Preco
                  </label>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="flex gap-2">
                <Select value={modeloSelecionado} onValueChange={setModeloSelecionado}>
                  <SelectTrigger className="h-8 text-xs flex-1">
                    <SelectValue />
                  </SelectTrigger>
                <SelectContent>
                  {/* Modelos Personalizados do Usuario */}
                  {modelosPersonalizados.length > 0 && (
                    <>
                      <div className="px-2 py-1 text-xs font-semibold text-amber-700 bg-amber-100">Meus Modelos Personalizados</div>
                      {modelosPersonalizados.map(m => (
                        <SelectItem key={m.id} value={m.id} className="text-xs">{m.nome}</SelectItem>
                      ))}
                    </>
                  )}
                  {/* ========== MODELOS PARA FOLHA A4 ========== */}
                  <div className="px-2 py-1 text-xs font-semibold text-emerald-700 bg-emerald-100 mt-1">Folha A4 (Impressora Laser/Jato)</div>
                  {MODELOS_A4.map(m => (
                    <SelectItem key={m.id} value={m.id} className="text-xs">{m.nome.replace("[A4] ", "")}</SelectItem>
                  ))}
                  {/* ========== MODELOS PARA ROLOS/BOBINAS ========== */}
                  <div className="px-2 py-1 text-xs font-semibold text-blue-700 bg-blue-100 mt-1">Rolos / Bobinas (Impressora Termica)</div>
                  {MODELOS_ROLOS.map(m => (
                    <SelectItem key={m.id} value={m.id} className="text-xs">{m.nome.replace("[ROLO] ", "")}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                variant="outline" 
                size="sm" 
                className="h-8 px-2" 
                onClick={() => setShowDialogNovoModelo(true)}
                title="Criar novo modelo personalizado"
              >
                <Plus className="h-4 w-4" />
              </Button>
              {modeloSelecionado.startsWith("custom-") && (
                <>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 px-2 text-blue-500 hover:text-blue-600 hover:bg-blue-50" 
                  onClick={() => {
                    const m = modelosPersonalizados.find(mod => mod.id === modeloSelecionado)
                    if (m) {
                      setNovoModelo({
                        nome: m.nome,
                        largura: m.largura,
                        altura: m.altura,
                        colunas: m.colunas,
                        linhas: m.linhas,
                        gapHorizontal: m.gapHorizontal || 0,
                        gapVertical: m.gapVertical || 0,
                        margemEsquerda: m.margemEsquerda || 0,
                        margemDireita: m.margemDireita || 0,
                        margemSuperior: m.margemSuperior || 0,
                        paddingInterno: m.paddingInterno || 0
                      })
                      setEditandoModelo(modeloSelecionado)
                      setShowDialogNovoModelo(true)
                    }
                  }}
                  title="Editar modelo personalizado"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 px-2 text-red-500 hover:text-red-600 hover:bg-red-50" 
                  onClick={() => {
                    if (confirm("Deseja excluir este modelo personalizado?")) {
                      excluirModeloPersonalizado(modeloSelecionado)
                    }
                  }}
                  title="Excluir modelo personalizado"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                </>
              )}
              </div>
              {modelo && (
                <p className="mt-1 text-xs text-slate-500">
                  Dimensoes: {modelo.largura}x{modelo.altura}mm | 
                  {modelo.tipo === "rolo" ? " Tipo: Rolo/Bobina (contínuo)" : modelo.tipo.startsWith("a4") ? " Tipo: Folha A4" : ` Tipo: ${modelo.tipo}`}
                  {modelo.id === "pimaco-4320" && " | 3 colunas"}
                  {modelo.id === "etiqueta-105x70" && " | Layout Lojas Caraibeiras"}
                  {modelo.id === "gondola-105x30" && (impressora === "argox" ? " | 1 coluna (Argox)" : " | 2 colunas c/ borda")}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Opcoes de Impressao */}
          <Card className="flex-shrink-0">
            <CardHeader className="py-2 px-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Printer className="h-4 w-4" />
                  Opcoes de Impressao
                </CardTitle>
                <div className="flex gap-1">
                  <Button variant="outline" size="sm" className="h-6 text-xs bg-transparent" onClick={() => setShowDialogSalvar(true)}>
                    <Save className="h-3 w-3 mr-1" />
                    Gravar
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="px-3 pb-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Impressora</Label>
                  <Select value={impressora} onValueChange={setImpressora}>
                    <SelectTrigger className="h-7 text-xs mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="padrao" className="text-xs">Impressora Padrao Windows</SelectItem>
                      <SelectItem value="argox" className="text-xs">Argox</SelectItem>
                      <SelectItem value="termica" className="text-xs">Impressora Termica</SelectItem>
                      <SelectItem value="laser" className="text-xs">Impressora Laser</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Mais opcoes:</Label>
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    <label className="flex items-center gap-1 text-xs">
                      <Checkbox checked={mostrarEan} onCheckedChange={(c) => setMostrarEan(c as boolean)} className="h-3 w-3" />
                      EAN
                    </label>
                    <label className="flex items-center gap-1 text-xs">
                      <Checkbox checked={mostrarCodigoInterno} onCheckedChange={(c) => setMostrarCodigoInterno(c as boolean)} className="h-3 w-3" />
                      Cod.Interno
                    </label>
                    <label className="flex items-center gap-1 text-xs">
                      <Checkbox checked={mostrarLogotipo} onCheckedChange={(c) => setMostrarLogotipo(c as boolean)} className="h-3 w-3" />
                      Logotipo
                    </label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Preview */}
          <Card className="flex-1 overflow-hidden flex flex-col min-h-0">
            <CardHeader className="py-2 px-3 flex-shrink-0">
              <CardTitle className="text-sm flex items-center gap-2">
                <Eye className="h-4 w-4" />
                Visualizacao
              </CardTitle>
            </CardHeader>
            <CardContent className="px-3 pb-3 flex-1 flex items-center justify-center bg-slate-100 rounded-b-lg min-h-0">
              {primeiroItem && modelo && (
                  modelo.id === "pimaco-4320" ? (
                    /* PIMACO 4320 Preview */
                    <div className="bg-white border shadow-sm flex flex-col items-center justify-center p-1 overflow-hidden" style={{width:'95px', height:'65px'}}>
                      {mostrarNome && <p className="font-bold text-center leading-tight truncate w-full" style={{fontSize:'6px'}}>{primeiroItem.produto.descricao.substring(0,28)}</p>}
                      {mostrarCodigoBarras && primeiroItem.produto.codigo_barras && (
                        <div className="my-0.5 flex justify-center">
                          {Array.from({length:20}).map((_,i)=>(<div key={i} className={i%2===0?'bg-black':'bg-white'} style={{width:'1px',height:'14px'}}/>))}
                        </div>
                      )}
                      <div className="flex justify-between w-full px-1" style={{fontSize:'5px'}}>
                        {mostrarEan && <span>{primeiroItem.produto.codigo_barras}</span>}
                        {mostrarPreco && <span className="font-bold">{formatPreco(getPrecoEfetivo(primeiroItem.produto))}</span>}
                      </div>
                    </div>
                  ) : modelo.id === "gondola-105x30" ? (
                    /* Gondola 95x30 Preview - 2 colunas com borda */
                    <div className="flex gap-1">
                      <div className="bg-white flex flex-col overflow-hidden" style={{width:'140px',height:'44px',padding:'2px 3px',border:'1px solid #333'}}>
                        {mostrarNome && <p className="font-bold truncate border-b border-dashed border-slate-300 pb-0.5 mb-0.5" style={{fontSize:'6px'}}>{primeiroItem.produto.descricao.substring(0,40)}</p>}
                        <div className="flex items-center justify-between flex-1">
                          <div className="flex flex-col items-start">
                            {mostrarCodigoBarras && primeiroItem.produto.codigo_barras && (
                              <div className="flex">{Array.from({length:20}).map((_,i)=>(<div key={i} className={i%2===0?'bg-black':'bg-white'} style={{width:'1px',height:'16px'}}/>))}</div>
                            )}
                            {mostrarEan && <span style={{fontSize:'4px'}} className="mt-0.5">{primeiroItem.produto.codigo_barras}</span>}
                          </div>
                          {mostrarPreco && (
                            <div className="text-right">
                              <span className="font-bold text-red-600" style={{fontSize:'5px'}}>R$ </span>
                              <span className="font-black text-red-600" style={{fontSize:'14px',letterSpacing:'-0.5px'}}>{formatPreco(getPrecoEfetivo(primeiroItem.produto))}</span>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="bg-white flex flex-col overflow-hidden opacity-40" style={{width:'140px',height:'44px',padding:'2px 3px',border:'1px solid #333'}}>
                        <p className="font-bold truncate border-b border-dashed border-slate-300 pb-0.5 mb-0.5" style={{fontSize:'6px'}}>Produto 2</p>
                        <div className="flex items-center justify-between flex-1">
                          <div className="flex">{Array.from({length:15}).map((_,i)=>(<div key={i} className={i%2===0?'bg-black':'bg-white'} style={{width:'1px',height:'16px'}}/>))}</div>
                          <span className="font-black text-red-600" style={{fontSize:'14px'}}>0,00</span>
                        </div>
                      </div>
                    </div>
                  ) : modelo.id === "etiqueta-105x70" ? (
                    /* Etiqueta 102x70 Preview - Layout CORRETO conforme modelo físico */
                    <div className="bg-white relative overflow-hidden flex flex-col" style={{width:'153px',height:'105px',border:'2px solid #006633'}}>
                      {/* TOPO - Lojas Caraibeiras HORIZONTAL */}
                      <div className="flex items-center justify-center" style={{height:'9px',borderBottom:'2px solid #006633',fontSize:'7px',fontWeight:900,color:'#006633'}}>Lojas Caraibeiras</div>
                      {/* DESCRIÇÃO - Nome produto HORIZONTAL */}
                      <div className="flex items-center justify-center text-center px-2" style={{height:'14px',fontSize:'6px',fontWeight:'bold',lineHeight:1.1,overflow:'hidden'}}>{primeiroItem?.produto.descricao.substring(0,45) || 'TOALHA MESA 1,40 X 1,40 TERGAL QUADRO'}</div>
                      {/* CORPO - Laterais verticais + Preço centro HORIZONTAL */}
                      <div className="flex flex-1">
                        {/* LATERAL ESQUERDA */}
                        <div className="flex items-center justify-center" style={{width:'14px',fontSize:'5px',fontWeight:900,color:'#006633',writingMode:'vertical-rl',transform:'rotate(180deg)'}}>Lojas Caraibeiras</div>
                        {/* CENTRO - Preço HORIZONTAL */}
                        <div className="flex-1 flex items-center justify-center">
                          <span className="font-black text-red-600" style={{fontSize:'18px'}}>R${formatPreco(primeiroItem ? getPrecoEfetivo(primeiroItem.produto) : 0)}</span>
                        </div>
                        {/* LATERAL DIREITA */}
                        <div className="flex items-center justify-center" style={{width:'14px',fontSize:'5px',fontWeight:900,color:'#006633',writingMode:'vertical-rl'}}>Lojas Caraibeiras</div>
                      </div>
                      {/* INFERIOR - Linha + Barcode HORIZONTAL + EAN */}
                      <div className="flex items-center" style={{height:'18px',borderTop:'2px solid #006633',padding:'0 4px'}}>
                        <div className="flex">{Array.from({length:35}).map((_,i)=>(<div key={i} className={i%2===0?'bg-black':'bg-white'} style={{width:'1.2px',height:'12px'}}/>))}</div>
                        <span style={{fontSize:'5px',marginLeft:'4px'}}>{primeiroItem?.produto.codigo_barras || '10005187'}</span>
                      </div>
                    </div>
                  ) : (modelo.id === "gondola-102x30" || modelo.id === "a4-gondola-102x30") ? (
                    /* Preview Gondola 102x30mm com borda de recorte */
                    <div className="bg-white flex flex-col" style={{width:'153px',height:'45px',border:'1px solid #333'}}>
                      {/* Nome + linha pontilhada */}
                      <div className="truncate px-1" style={{fontSize:'7px',fontWeight:'bold',borderBottom:'1px dashed #999',paddingBottom:'1px',marginBottom:'2px'}}>{primeiroItem?.produto.descricao.substring(0,35) || 'CAPA P/ ALMOFADA LINHO'}</div>
                      {/* Corpo: Barcode + EAN | Preço */}
                      <div className="flex items-center justify-between flex-1 px-1">
                        <div className="flex flex-col">
                          <div className="flex">{Array.from({length:30}).map((_,i)=>(<div key={i} className={i%2===0?'bg-black':'bg-white'} style={{width:'1px',height:'14px'}}/>))}</div>
                          <span style={{fontSize:'6px',fontWeight:'bold'}}>{primeiroItem?.produto.codigo_barras || '10019276'}</span>
                        </div>
                        <span className="font-black text-red-600" style={{fontSize:'14px'}}>R$ {formatPreco(primeiroItem ? getPrecoEfetivo(primeiroItem.produto) : 0)}</span>
                      </div>
                    </div>
                  ) : (
                    /* Preview generico padrao */
                    <div className="bg-white p-2 rounded flex flex-col items-center justify-center" style={{width:'120px',height:'80px',border:'1px solid #ddd'}}>
                      {mostrarNome && <p className="font-medium text-center truncate text-xs mb-1">{primeiroItem.produto.descricao.substring(0,20)}</p>}
                      {mostrarCodigoBarras && primeiroItem.produto.codigo_barras && (
                        <div className="flex my-1">{Array.from({length:15}).map((_,i)=>(<div key={i} className={i%2===0?'bg-black':'bg-white'} style={{width:'1px',height:'18px'}}/>))}</div>
                      )}
                      {mostrarEan && <span className="text-[7px]">{primeiroItem.produto.codigo_barras}</span>}
                      {mostrarPreco && <span className="font-bold mt-0.5" style={{fontSize:'11px'}}>R$ {formatPreco(getPrecoEfetivo(primeiroItem.produto))}</span>}
                    </div>
                  )
              )}
            </CardContent>
          </Card>

          {/* Dialogs */}
          <Dialog open={showDialogQuantidade} onOpenChange={setShowDialogQuantidade}>
            <DialogContent className="max-w-xs">
              <DialogHeader>
                <DialogTitle>Quantidade de Etiquetas</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Label>Produto: {produtoParaAdicionar?.descricao}</Label>
                <Input type="number" min="1" value={quantidadeInput} onChange={(e) => setQuantidadeInput(e.target.value)} autoFocus onKeyDown={(e) => e.key === "Enter" && confirmarAdicao()} />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowDialogQuantidade(false)}>Cancelar</Button>
                <Button onClick={confirmarAdicao}>Adicionar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={showDialogSalvar} onOpenChange={setShowDialogSalvar}>
            <DialogContent className="max-w-xs">
              <DialogHeader>
                <DialogTitle>Salvar Configuracao</DialogTitle>
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Label>Nome do Modelo</Label>
                <Input value={nomeModeloSalvar} onChange={(e) => setNomeModeloSalvar(e.target.value)} placeholder="Ex: Minha Etiqueta" />
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowDialogSalvar(false)}>Cancelar</Button>
                <Button onClick={salvarModelo}>Salvar</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={showDialogNovoModelo} onOpenChange={setShowDialogNovoModelo}>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>{editandoModelo ? "Editar Modelo" : "Novo Modelo Personalizado"}</DialogTitle>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2"><Label>Nome</Label><Input value={novoModelo.nome} onChange={(e) => setNovoModelo({...novoModelo, nome: e.target.value})} /></div>
                <div><Label>Largura (mm)</Label><Input type="number" value={novoModelo.largura} onChange={(e) => setNovoModelo({...novoModelo, largura: Number(e.target.value)})} /></div>
                <div><Label>Altura (mm)</Label><Input type="number" value={novoModelo.altura} onChange={(e) => setNovoModelo({...novoModelo, altura: Number(e.target.value)})} /></div>
                <div><Label>Colunas</Label><Input type="number" value={novoModelo.colunas} onChange={(e) => setNovoModelo({...novoModelo, colunas: Number(e.target.value)})} /></div>
                <div><Label>Linhas</Label><Input type="number" value={novoModelo.linhas} onChange={(e) => setNovoModelo({...novoModelo, linhas: Number(e.target.value)})} /></div>
                <div><Label>Gap Horiz. (mm)</Label><Input type="number" value={novoModelo.gapHorizontal} onChange={(e) => setNovoModelo({...novoModelo, gapHorizontal: Number(e.target.value)})} /></div>
                <div><Label>Gap Vert. (mm)</Label><Input type="number" value={novoModelo.gapVertical} onChange={(e) => setNovoModelo({...novoModelo, gapVertical: Number(e.target.value)})} /></div>
                <div><Label>Margem Esq. (mm)</Label><Input type="number" value={novoModelo.margemEsquerda} onChange={(e) => setNovoModelo({...novoModelo, margemEsquerda: Number(e.target.value)})} /></div>
                <div><Label>Margem Dir. (mm)</Label><Input type="number" value={novoModelo.margemDireita} onChange={(e) => setNovoModelo({...novoModelo, margemDireita: Number(e.target.value)})} /></div>
                <div><Label>Margem Sup. (mm)</Label><Input type="number" value={novoModelo.margemSuperior} onChange={(e) => setNovoModelo({...novoModelo, margemSuperior: Number(e.target.value)})} /></div>
                <div><Label>Padding Int. (mm)</Label><Input type="number" value={novoModelo.paddingInterno} onChange={(e) => setNovoModelo({...novoModelo, paddingInterno: Number(e.target.value)})} /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => { setShowDialogNovoModelo(false); setEditandoModelo(null); setNovoModelo({nome:"",largura:40,altura:25,colunas:1,linhas:1,gapHorizontal:0,gapVertical:0,margemEsquerda:0,margemDireita:0,margemSuperior:0,paddingInterno:0}); }}>Cancelar</Button>
                <Button onClick={salvarNovoModelo}>{editandoModelo ? "Atualizar" : "Criar"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          {/* Modal Alteracoes de Preco */}
          <Dialog open={mostrarAlteracoes} onOpenChange={setMostrarAlteracoes}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><Bell className="h-5 w-5" />Alteracoes de Preco</DialogTitle>
              </DialogHeader>
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Data:</Label>
                  <Input type="date" value={dataAlteracoes} onChange={(e) => { setDataAlteracoes(e.target.value); carregarAlteracoesDoDia(e.target.value); }} className="w-36 h-8" />
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Origem:</Label>
                  <Select value={filtroOrigemAlteracao} onValueChange={setFiltroOrigemAlteracao}>
                    <SelectTrigger className="w-36 h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todos">Todos</SelectItem>
                      <SelectItem value="nfe">Nota Fiscal</SelectItem>
                      <SelectItem value="manual">Alteracao Manual</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button variant="outline" size="sm" onClick={() => carregarAlteracoesDoDia()}><RefreshCw className="h-4 w-4 mr-1" />Atualizar</Button>
                <Button variant="outline" size="sm" onClick={imprimirRelatorioAlteracoes}><Printer className="h-4 w-4 mr-1" />Imprimir Lista</Button>
              </div>
              <div className="flex-1 overflow-auto border rounded">
                {carregandoAlteracoes ? (<div className="flex items-center justify-center h-32"><span className="text-slate-500">Carregando...</span></div>) : produtosAlterados.length === 0 ? (<div className="flex items-center justify-center h-32"><span className="text-slate-500">Nenhuma alteracao encontrada nesta data</span></div>) : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-100 sticky top-0">
                      <tr><th className="p-2 text-left">Codigo</th><th className="p-2 text-left">Cod. Barras</th><th className="p-2 text-left">Descricao</th><th className="p-2 text-right">Preco</th><th className="p-2 text-center">Origem</th><th className="p-2 text-center">Adicionar</th></tr>
                    </thead>
                    <tbody>
                      {(filtroOrigemAlteracao === "todos" ? produtosAlterados : produtosAlterados.filter(p => p.origem === filtroOrigemAlteracao)).map(p => (
                        <tr key={p.id} className="border-b hover:bg-slate-50">
                          <td className="p-2">{p.codigo}</td>
                          <td className="p-2">{p.codigo_barras || "-"}</td>
                          <td className="p-2 max-w-[300px] truncate">{p.descricao}</td>
                          <td className="p-2 text-right font-medium">R$ {Number(p.preco_venda || 0).toFixed(2).replace(".", ",")}</td>
                          <td className="p-2 text-center"><Badge variant={p.origem === "nfe" ? "default" : "secondary"} className="text-xs">{p.origem === "nfe" ? "NFe" : "Manual"}</Badge></td>
                          <td className="p-2 text-center"><Button size="sm" variant="ghost" onClick={() => { const prod = { id: p.id, codigo: p.codigo, codigo_barras: p.codigo_barras, descricao: p.descricao, preco_venda: p.preco_venda }; abrirDialogQuantidade(prod); }}><Plus className="h-4 w-4" /></Button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <DialogFooter><Button variant="outline" onClick={() => setMostrarAlteracoes(false)}>Fechar</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  )
}
