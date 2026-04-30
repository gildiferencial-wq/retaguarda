"use client"

import React, { useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase/client"
import { useBlockBrowserKeys } from "@/hooks/use-block-browser-keys"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { ArrowLeft, Upload, FileText, Plus, Trash2, Loader2, CheckCircle, AlertCircle, CloudDownload, Settings, Search } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import Link from "next/link"

interface ItemManual {
  numero_item: number
  codigo_produto_nfe: string
  descricao_nfe: string
  ncm: string
  cfop: string
  unidade_nfe: string
  quantidade: number
  valor_unitario: number
  valor_total: number
  produto_id?: string  // ID do produto local quando selecionado do cadastro
}

interface Fornecedor {
  id: string
  razao_social: string
  cnpj_cpf: string
}

export default function ImportarXMLPage() {
  useBlockBrowserKeys()
  const router = useRouter()
  const supabase = createBrowserClient()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [loading, setLoading] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro" | "aviso"; texto: string } | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)

  // Filial
  const [filiais, setFiliais] = useState<{ id: string; nome: string; cnpj: string }[]>([])
  const [filialId, setFilialId] = useState<string>("")
  const [chaveNfe, setChaveNfe] = useState("")

  // SEFAZ
  const [consultandoSefaz, setConsultandoSefaz] = useState(false)

  // Entrada Manual
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [manualData, setManualData] = useState({
    numero_nfe: "",
    serie: "1",
    data_emissao: new Date().toISOString().split("T")[0],
    fornecedor_id: "",
    fornecedor_nome: "",
    fornecedor_cnpj: "",
    natureza_operacao: "COMPRA",
    observacao: "",
  })
  const [itensManual, setItensManual] = useState<ItemManual[]>([])
  const [showAddItem, setShowAddItem] = useState(false)
  const [novoItem, setNovoItem] = useState<ItemManual>({
    numero_item: 1,
    codigo_produto_nfe: "",
    descricao_nfe: "",
    ncm: "",
    cfop: "1102",
    unidade_nfe: "UN",
    quantidade: 1,
    valor_unitario: 0,
    valor_total: 0,
  })

  // Parcelas para contas a pagar
  const [parcelasManual, setParcelasManual] = useState<{ numero: number; vencimento: string; valor: number }[]>([])
  const [numParcelas, setNumParcelas] = useState(1)
  const [primeiroVencimento, setPrimeiroVencimento] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().split("T")[0]
  })
  const [atualizarEstoque, setAtualizarEstoque] = useState(true)
  const [gerarContasPagar, setGerarContasPagar] = useState(true)

  // Cadastro rapido fornecedor
  const [showNovoFornecedor, setShowNovoFornecedor] = useState(false)
  const [salvandoFornecedor, setSalvandoFornecedor] = useState(false)
  const [novoFornCodigo, setNovoFornCodigo] = useState("")
  const [novoFornRazaoSocial, setNovoFornRazaoSocial] = useState("")
  const [novoFornCpfCnpj, setNovoFornCpfCnpj] = useState("")
  const [novoFornErro, setNovoFornErro] = useState("")

  // Consulta de produtos no dialog de item
  const [showConsultaProduto, setShowConsultaProduto] = useState(false)
  const [consultaProdutoTermo, setConsultaProdutoTermo] = useState("")
  const [consultaProdutoResultados, setConsultaProdutoResultados] = useState<any[]>([])
  const [buscandoProduto, setBuscandoProduto] = useState(false)
  const [produtoVinculadoId, setProdutoVinculadoId] = useState<string | null>(null)

  // Cadastro rapido de produto
  const [showNovoProduto, setShowNovoProduto] = useState(false)
  const [salvandoProduto, setSalvandoProduto] = useState(false)
  const [novoProdCodigo, setNovoProdCodigo] = useState("")
  const [novoProdDescricao, setNovoProdDescricao] = useState("")
  const [novoProdUnidade, setNovoProdUnidade] = useState("UN")
  const [novoProdNCM, setNovoProdNCM] = useState("")
  const [novoProdCusto, setNovoProdCusto] = useState("")
  const [novoProdErro, setNovoProdErro] = useState("")

  // Dialog de reimportacao
  const [showReimportarDialog, setShowReimportarDialog] = useState(false)
  const [notaParaReimportar, setNotaParaReimportar] = useState<{ id: string; numero: string; xmlContent: string } | null>(null)
  const [reimportando, setReimportando] = useState(false)

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // Buscar empresa_id via company_users (padrao do sistema)
    let empId: string | null = null
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .maybeSingle()

    if (companyUser?.empresa_id) {
      empId = companyUser.empresa_id
    } else {
      // Fallback para operadores
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", user.id)
        .maybeSingle()
      if (operador?.empresa_id) empId = operador.empresa_id
    }

    if (empId) {
      setEmpresaId(empId)
      // Carregar filiais da empresa
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select("id, nome, cnpj")
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("nome")
      if (filiaisData && filiaisData.length > 0) {
        setFiliais(filiaisData)
        setFilialId(filiaisData[0].id)
      }
    }

    // Carregar fornecedores da empresa
    if (empId) {
      const { data: forns } = await supabase
        .from("fornecedores")
        .select("id, razao_social, cpf_cnpj")
        .eq("empresa_id", empId)
        .eq("ativo", true)
        .order("razao_social")
        .limit(500)
      if (forns) setFornecedores(forns.map(f => ({ ...f, cnpj_cpf: f.cpf_cnpj })))
    }
  }

  // ==================== IMPORTAR XML ====================
  async function processarXML(xmlContent: string) {
    setLoading(true)
    setMensagem(null)
    try {
      const parser = new DOMParser()
      const xmlDoc = parser.parseFromString(xmlContent, "text/xml")

      // Verificar se o XML e valido antes de processar
      const parserErrors = xmlDoc.querySelector("parsererror")
      if (parserErrors) {
        throw new Error("Arquivo XML invalido ou corrompido. Verifique se o arquivo esta completo.")
      }

      const infNFe = xmlDoc.querySelector("infNFe")
      const ide = xmlDoc.querySelector("ide")
      const emit = xmlDoc.querySelector("emit")
      const total = xmlDoc.querySelector("total ICMSTot") || xmlDoc.querySelector("ICMSTot")
      const protNFe = xmlDoc.querySelector("protNFe infProt") || xmlDoc.querySelector("infProt")
      const cobr = xmlDoc.querySelector("cobr")

      if (!infNFe) {
        // Tentar encontrar nfeProc ou NFe
        const nfeProc = xmlDoc.querySelector("nfeProc") || xmlDoc.querySelector("NFe")
        if (!nfeProc) {
          throw new Error("XML invalido - nao e um arquivo de NFe. Certifique-se de que o arquivo e uma NFe (procNFe ou NFe).")
        }
        throw new Error("XML invalido - tag infNFe nao encontrada no documento.")
      }

      const chaveNFe = infNFe.getAttribute("Id")?.replace("NFe", "") || ""
      const nNF = ide?.querySelector("nNF")?.textContent || ""
      const serie = ide?.querySelector("serie")?.textContent || ""
      const dhEmi = ide?.querySelector("dhEmi")?.textContent || ""
      const natOp = ide?.querySelector("natOp")?.textContent || ""

      const emitCNPJ = emit?.querySelector("CNPJ")?.textContent || ""
      const emitNome = emit?.querySelector("xNome")?.textContent || ""
      const emitIE = emit?.querySelector("IE")?.textContent || ""
      const emitUF = emit?.querySelector("enderEmit UF")?.textContent || ""

      const vNF = total?.querySelector("vNF")?.textContent || "0"
      const vProd = total?.querySelector("vProd")?.textContent || "0"
      const vFrete = total?.querySelector("vFrete")?.textContent || "0"
      const vDesc = total?.querySelector("vDesc")?.textContent || "0"
      const vICMS = total?.querySelector("vICMS")?.textContent || "0"
      const vIPI = total?.querySelector("vIPI")?.textContent || "0"
      const vPIS = total?.querySelector("vPIS")?.textContent || "0"
      const vCOFINS = total?.querySelector("vCOFINS")?.textContent || "0"

      const nProt = protNFe?.querySelector("nProt")?.textContent || ""
      const dhRecbto = protNFe?.querySelector("dhRecbto")?.textContent || ""

      // Verificar se nota ja existe (pode ter sido registrada pela chave)
      const { data: notaExistente } = await supabase
        .from("nfe_entrada")
        .select("id, valor_total, status")
        .eq("chave_nfe", chaveNFe)
        .eq("empresa_id", empresaId)
        .maybeSingle()
      
      console.log("[v0] Nota existente encontrada:", notaExistente, "Chave:", chaveNFe)

      let nota: any = null
      let erroNota: any = null

      if (notaExistente) {
        // Verificar se ja tem itens vinculados (produto_id preenchido)
        const { data: itensVinculados, count } = await supabase
          .from("nfe_entrada_itens")
          .select("id", { count: "exact" })
          .eq("nfe_entrada_id", notaExistente.id)
          .not("produto_id", "is", null)
        
        const temVinculos = (count || 0) > 0
        
        // Se ja tem vinculos de produtos, nao permitir reimportacao
        if (temVinculos) {
          setMensagem({ 
            tipo: "erro", 
            texto: `Esta nota (NFe ${nNF}) ja foi importada e possui ${count} item(ns) vinculado(s) a produtos. Acesse "Lançamento/Conferência" para visualizar ou editar.` 
          })
          setLoading(false)
          return
        }
        
        // Nota existe mas SEM vinculos - perguntar se deseja reimportar
        setNotaParaReimportar({ id: notaExistente.id, numero: nNF, xmlContent })
        setShowReimportarDialog(true)
        setLoading(false)
        return
      } else {
        // Inserir nova nota
        const { data, error } = await supabase
          .from("nfe_entrada")
          .insert({
            empresa_id: empresaId,
            filial_id: filialId || null,
            chave_nfe: chaveNFe,
            numero_nfe: nNF,
            serie,
            data_emissao: dhEmi ? new Date(dhEmi).toISOString() : null,
            data_entrada: new Date().toISOString(),
            data_protocolo: dhRecbto ? new Date(dhRecbto).toISOString() : null,
            protocolo: nProt,
            fornecedor_cnpj: emitCNPJ,
            fornecedor_nome: emitNome,
            fornecedor_ie: emitIE,
            fornecedor_uf: emitUF,
            valor_total: parseFloat(vNF),
            valor_produtos: parseFloat(vProd),
            valor_frete: parseFloat(vFrete),
            valor_desconto: parseFloat(vDesc),
            valor_icms: parseFloat(vICMS),
            valor_ipi: parseFloat(vIPI),
            valor_pis: parseFloat(vPIS),
            valor_cofins: parseFloat(vCOFINS),
            natureza_operacao: natOp,
            xml_content: xmlContent,
            tipo_documento: "XML",
            status: "PENDENTE",
            status_vinculacao: "PENDENTE",
          })
          .select()
          .single()
        nota = data
        erroNota = error
      }

      if (erroNota) {
        if (erroNota.code === "23505") {
          // Erro de unique constraint - nota existe mas nao foi encontrada pela busca anterior
          // Buscar nota novamente sem filtro de empresa para tentar encontrar
          const { data: notaDuplicada } = await supabase
            .from("nfe_entrada")
            .select("id, numero_nfe, status")
            .eq("chave_nfe", chaveNFe)
            .maybeSingle()
          
          if (notaDuplicada) {
            // Verificar se tem vinculos
            const { count: countVinculos } = await supabase
              .from("nfe_entrada_itens")
              .select("id", { count: "exact" })
              .eq("nfe_entrada_id", notaDuplicada.id)
              .not("produto_id", "is", null)
            
            if ((countVinculos || 0) > 0) {
              setMensagem({ 
                tipo: "aviso", 
                texto: `Esta nota (NFe ${nNF}) ja foi importada e possui itens vinculados. Acesse "Lançamento/Conferência" para visualizar.` 
              })
            } else {
              // Sem vinculos - perguntar se deseja reimportar
              setNotaParaReimportar({ id: notaDuplicada.id, numero: nNF, xmlContent })
              setShowReimportarDialog(true)
            }
          } else {
            setMensagem({ tipo: "erro", texto: "Esta NFe ja foi importada anteriormente!" })
          }
        } else {
          throw erroNota
        }
        setLoading(false)
        return
      }

      // Extrair itens
      const dets = xmlDoc.querySelectorAll("det")
      const itensParaInserir: any[] = []

      dets.forEach((det, index) => {
        const prod = det.querySelector("prod")
        const imposto = det.querySelector("imposto")
        const cEAN = prod?.querySelector("cEAN")?.textContent || ""

        const cProd = prod?.querySelector("cProd")?.textContent || ""
        const xProd = prod?.querySelector("xProd")?.textContent || ""
        const NCM = prod?.querySelector("NCM")?.textContent || ""
        const CFOP = prod?.querySelector("CFOP")?.textContent || ""
        const uCom = prod?.querySelector("uCom")?.textContent || ""
        const qCom = prod?.querySelector("qCom")?.textContent || "0"
        const vUnCom = prod?.querySelector("vUnCom")?.textContent || "0"
        const vProdItem = prod?.querySelector("vProd")?.textContent || "0"

        const icms = imposto?.querySelector("ICMS")
        const vICMSItem = icms?.querySelector("vICMS")?.textContent || "0"
        const vBCItem = icms?.querySelector("vBC")?.textContent || "0"
        const pICMSItem = icms?.querySelector("pICMS")?.textContent || "0"
        const origItem = icms?.querySelector("orig")?.textContent || ""
        const CSTItem = icms?.querySelector("CST")?.textContent || icms?.querySelector("CSOSN")?.textContent || ""
        const vIPIItem = imposto?.querySelector("IPI vIPI")?.textContent || "0"
        const vPISItem = imposto?.querySelector("PIS vPIS")?.textContent || "0"
        const vCOFINSItem = imposto?.querySelector("COFINS vCOFINS")?.textContent || "0"

        itensParaInserir.push({
          nfe_entrada_id: nota.id,
          numero_item: index + 1,
          codigo_produto_nfe: cProd,
          ean: cEAN && cEAN !== "SEM GTIN" ? cEAN : null,
          descricao_nfe: xProd,
          ncm: NCM,
          cfop: CFOP,
          cst_icms: CSTItem,
          origem: origItem,
          unidade_nfe: uCom,
          quantidade: parseFloat(qCom),
          valor_unitario: parseFloat(vUnCom),
          valor_total: parseFloat(vProdItem),
          base_icms: parseFloat(vBCItem),
          aliquota_icms: parseFloat(pICMSItem),
          valor_icms: parseFloat(vICMSItem),
          valor_ipi: parseFloat(vIPIItem),
          valor_pis: parseFloat(vPISItem),
          valor_cofins: parseFloat(vCOFINSItem),
          vinculado: false,
        })
      })

      if (itensParaInserir.length > 0) {
        await supabase.from("nfe_entrada_itens").insert(itensParaInserir)

        // Tentar vincular automaticamente por EAN ou vinculacao anterior
        for (const item of itensParaInserir) {
          let produtoId: string | null = null
          let unidadeInterna: string | null = null
          let fatorConv = 1

          // 1. Tentar por vinculacao anterior
          const { data: vinculacao } = await supabase
            .from("nfe_vinculacao_produtos")
            .select("produto_id, unidade_interna, fator_conversao")
            .eq("codigo_produto_nfe", item.codigo_produto_nfe)
            .maybeSingle()

          if (vinculacao) {
            produtoId = vinculacao.produto_id
            unidadeInterna = vinculacao.unidade_interna
            fatorConv = vinculacao.fator_conversao || 1
          }

          // 2. Se nao encontrou, tentar por codigo de barras (EAN)
          if (!produtoId && item.ean) {
            const { data: produtoEAN } = await supabase
              .from("produtos")
              .select("id, unidade")
              .eq("codigo_barras", item.ean)
              .maybeSingle()
            if (produtoEAN) {
              produtoId = produtoEAN.id
              unidadeInterna = produtoEAN.unidade
            }
          }

          if (produtoId) {
            await supabase
              .from("nfe_entrada_itens")
              .update({
                produto_id: produtoId,
                vinculado: true,
                unidade_interna: unidadeInterna,
                fator_conversao: fatorConv,
                quantidade_entrada: item.quantidade * fatorConv,
              })
              .eq("nfe_entrada_id", nota.id)
              .eq("numero_item", item.numero_item)
          }
        }

        // Verificar status de vinculacao
        const { data: itensCheck } = await supabase
          .from("nfe_entrada_itens")
          .select("vinculado")
          .eq("nfe_entrada_id", nota.id)
        if (itensCheck) {
          const todos = itensCheck.every((i) => i.vinculado)
          const algum = itensCheck.some((i) => i.vinculado)
          await supabase
            .from("nfe_entrada")
            .update({
              status_vinculacao: todos ? "COMPLETA" : algum ? "PARCIAL" : "PENDENTE",
              status: todos ? "VINCULADA" : "PENDENTE",
            })
            .eq("id", nota.id)
        }
      }

      // Extrair parcelas do XML (cobr > dup)
      const dups = cobr?.querySelectorAll("dup")
      if (dups && dups.length > 0) {
        // Deletar parcelas antigas se nota ja existia (evita duplicidade)
        if (notaExistente) {
          await supabase
            .from("nfe_entrada_parcelas")
            .delete()
            .eq("nfe_entrada_id", nota.id)
        }
        
        const parcelas: any[] = []
        dups.forEach((dup, idx) => {
          const nDup = dup.querySelector("nDup")?.textContent || String(idx + 1)
          const dVenc = dup.querySelector("dVenc")?.textContent || ""
          const vDup = dup.querySelector("vDup")?.textContent || "0"
          parcelas.push({
            nfe_entrada_id: nota.id,
            numero_parcela: parseInt(nDup) || idx + 1,
            data_vencimento: dVenc || null,
            valor: parseFloat(vDup),
          })
        })
        if (parcelas.length > 0) {
          await supabase.from("nfe_entrada_parcelas").insert(parcelas)
        }
      }

      const msgAcao = notaExistente ? "atualizada" : "importada"
  setMensagem({ tipo: "sucesso", texto: `NFe ${nNF} ${msgAcao} com sucesso! ${itensParaInserir.length} itens.` })

      // Redirecionar para vinculacao
      setTimeout(() => {
        router.push(`/compras/notas/${nota.id}/vincular`)
      }, 1500)
    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro ao processar XML: ${error.message}` })
    }
    setLoading(false)
  }

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (e) => {
      const content = e.target?.result as string
      processarXML(content)
    }
    reader.readAsText(file)
    event.target.value = ""
  }

  async function consultarSefaz() {
    if (!filialId) {
      setMensagem({ tipo: "erro", texto: "Selecione a filial antes de consultar o SEFAZ" })
      return
    }
    setConsultandoSefaz(true)
    setMensagem(null)
    try {
      const response = await fetch("/api/sefaz/consultar-nfe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ filial_id: filialId, chave_nfe: chaveNfe || undefined }),
      })
      const result = await response.json()
      if (!response.ok) {
        setMensagem({ tipo: "erro", texto: result.error })
      } else if (result.precisa_xml) {
        setMensagem({
          tipo: "aviso",
          texto: result.message,
        })
      } else {
        setMensagem({
          tipo: result.notas_novas > 0 ? "sucesso" : "aviso",
          texto: result.notas_novas > 0 
            ? `Consulta realizada! ${result.notas_novas} nova(s) nota(s) importada(s) de ${result.notas_encontradas} encontrada(s).`
            : result.notas_encontradas === 0 
              ? `Nenhum documento encontrado no SEFAZ. Possibilidades: (1) A nota ainda nao foi distribuida para o CNPJ ${result.debug_cnpj_filial || "da filial"}, (2) O CNPJ consultante nao e o destinatario da nota. Tente importar o arquivo XML diretamente usando a opcao "Importar Arquivo XML".`
              : (result.message || "Consulta realizada."),
        })
      }
      if (chaveNfe) setChaveNfe("")
    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: error.message || "Erro ao consultar SEFAZ" })
    }
    setConsultandoSefaz(false)
  }

  // Cadastro rapido de fornecedor
  async function salvarNovoFornecedor() {
    setNovoFornErro("")
    if (!novoFornCodigo.trim()) { setNovoFornErro("Codigo e obrigatorio"); return }
    if (!novoFornRazaoSocial.trim()) { setNovoFornErro("Razao Social e obrigatoria"); return }
    if (!empresaId) { setNovoFornErro("Empresa nao identificada"); return }

    setSalvandoFornecedor(true)
    const { data: novoForn, error } = await supabase
      .from("fornecedores")
      .insert({
        empresa_id: empresaId,
        codigo: parseInt(novoFornCodigo),
        razao_social: novoFornRazaoSocial.toUpperCase(),
        cpf_cnpj: novoFornCpfCnpj || null,
        ativo: true,
      })
      .select("id, razao_social, cpf_cnpj")
      .single()

    setSalvandoFornecedor(false)
    if (error) { setNovoFornErro(`Erro: ${error.message}`); return }

    const fornObj = { id: novoForn.id, razao_social: novoForn.razao_social, cnpj_cpf: novoForn.cpf_cnpj }
    setFornecedores(prev => [...prev, fornObj].sort((a, b) => a.razao_social.localeCompare(b.razao_social)))
    setManualData({ ...manualData, fornecedor_id: novoForn.id, fornecedor_nome: novoForn.razao_social, fornecedor_cnpj: novoForn.cpf_cnpj || "" })
    setShowNovoFornecedor(false)
    setNovoFornCodigo("")
    setNovoFornRazaoSocial("")
    setNovoFornCpfCnpj("")
  }

  // Gerar parcelas automaticamente
  function gerarParcelas() {
    if (numParcelas < 1 || !primeiroVencimento || totalManual <= 0) return
    const parcelas: { numero: number; vencimento: string; valor: number }[] = []
    const valorParcela = Math.round((totalManual / numParcelas) * 100) / 100
    let somaAnterior = 0
    for (let i = 0; i < numParcelas; i++) {
      const venc = new Date(primeiroVencimento + "T12:00:00")
      venc.setMonth(venc.getMonth() + i)
      const isUltima = i === numParcelas - 1
      const valor = isUltima ? Math.round((totalManual - somaAnterior) * 100) / 100 : valorParcela
      somaAnterior += valor
      parcelas.push({ numero: i + 1, vencimento: venc.toISOString().split("T")[0], valor })
    }
    setParcelasManual(parcelas)
  }

  // Gerar proximo codigo automatico para produto
  async function gerarProximoCodigo() {
    if (!empresaId) return ""
    
    // Buscar o maior codigo numerico da empresa
    const { data: produtos } = await supabase
      .from("produtos")
      .select("codigo")
      .eq("empresa_id", empresaId)
      .order("codigo", { ascending: false })
      .limit(100)
    
    if (!produtos || produtos.length === 0) return "1"
    
    // Filtrar apenas codigos numericos e pegar o maior
    const codigosNumericos = produtos
      .map(p => parseInt(p.codigo))
      .filter(c => !isNaN(c))
    
    const maiorCodigo = Math.max(...codigosNumericos, 0)
    return String(maiorCodigo + 1)
  }
  
  // Abrir dialog de novo produto com codigo gerado automaticamente
  async function abrirNovoProduto() {
    const proximoCodigo = await gerarProximoCodigo()
    setNovoProdCodigo(proximoCodigo)
    setShowNovoProduto(true)
  }

  // Cadastro rapido de produto
  async function salvarNovoProduto() {
    setNovoProdErro("")
    if (!novoProdCodigo.trim()) { setNovoProdErro("Codigo e obrigatorio"); return }
    if (!novoProdDescricao.trim()) { setNovoProdErro("Descricao e obrigatoria"); return }
    if (!empresaId) { setNovoProdErro("Empresa nao identificada"); return }

    setSalvandoProduto(true)
    
    // Gerar codigo de barras automatico usando o mesmo codigo
    const codigoBarras = novoProdCodigo.trim().padStart(13, "0")
    
    const { data: novoProd, error } = await supabase
      .from("produtos")
      .insert({
        empresa_id: empresaId,
        codigo: novoProdCodigo.trim(),
        codigo_barras: codigoBarras,
        descricao: novoProdDescricao.toUpperCase(),
        unidade: novoProdUnidade || "UN",
        ncm: novoProdNCM || null,
        preco_custo: parseFloat(novoProdCusto) || 0,
        preco_venda: 0,
        estoque_atual: 0,
        ativo: true,
      })
      .select("id, codigo, descricao, ncm, unidade, preco_custo")
      .single()

    setSalvandoProduto(false)
    if (error) { setNovoProdErro(`Erro: ${error.message}`); return }

    // Preencher campos do item com o produto cadastrado
    setProdutoVinculadoId(novoProd.id)
    setNovoItem(prev => ({
      ...prev,
      codigo_produto_nfe: novoProd.codigo,
      descricao_nfe: novoProd.descricao,
      ncm: novoProd.ncm || "",
      unidade_nfe: novoProd.unidade || "UN",
      valor_unitario: novoProd.preco_custo || 0,
    }))
    setShowNovoProduto(false)
    setNovoProdCodigo("")
    setNovoProdDescricao("")
    setNovoProdUnidade("UN")
    setNovoProdNCM("")
    setNovoProdCusto("")
  }

  // Buscar produto por codigo ou codigo de barras (ao sair do campo codigo)
  async function buscarProdutoPorCodigo(codigo: string) {
    if (!codigo.trim()) return
    setBuscandoProduto(true)
    // Busca primeiro pelo codigo
    let { data: produto } = await supabase
      .from("produtos")
      .select("id, codigo, codigo_barras, descricao, ncm, unidade, preco_custo")
      .eq("codigo", codigo.trim())
      .single()
    
    // Se nao encontrou pelo codigo, tenta pelo codigo de barras
    if (!produto) {
      const { data: produtoPorBarras } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, ncm, unidade, preco_custo")
        .eq("codigo_barras", codigo.trim())
        .single()
      produto = produtoPorBarras
    }

    setBuscandoProduto(false)
    if (produto) {
      setProdutoVinculadoId(produto.id)
      setNovoItem(prev => ({
        ...prev,
        codigo_produto_nfe: produto.codigo || prev.codigo_produto_nfe,
        descricao_nfe: produto.descricao || prev.descricao_nfe,
        ncm: produto.ncm || prev.ncm,
        unidade_nfe: produto.unidade || prev.unidade_nfe,
        valor_unitario: produto.preco_custo || prev.valor_unitario,
      }))
    } else {
      setProdutoVinculadoId(null)
    }
  }

  // Consulta de produtos por termo - EXATAMENTE igual a pagina de produtos
  async function consultarProdutos(termoParam?: string) {
    const termo = (termoParam ?? consultaProdutoTermo).trim()
    if (termo.length < 1) return
    if (!empresaId) {
      console.log("[v0] empresaId nao definido, aguardando...")
      return
    }
    setBuscandoProduto(true)
    
    // Busca EXATAMENTE igual a da pagina de produtos (linha 123-155)
    let query = supabase
      .from("produtos")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("descricao")
    
    // Filtro por termo de busca - igual pagina produtos linha 148-152
    if (termo) {
      query = query.or(
        `descricao.ilike.%${termo}%,codigo.ilike.%${termo}%,codigo_barras.ilike.%${termo}%`
      )
    }
    query = query.limit(100)
    
    const { data: produtos } = await query
    setBuscandoProduto(false)
    setConsultaProdutoResultados(produtos || [])
  }

  // Auto-busca ao digitar (debounce de 300ms)
  useEffect(() => {
    if (!showConsultaProduto) return
    if (consultaProdutoTermo.trim().length < 1) {
      setConsultaProdutoResultados([])
      return
    }
    if (!empresaId) return
    const timer = setTimeout(async () => {
      setBuscandoProduto(true)
      const { data: produtos } = await supabase
        .from("produtos")
        .select("*")
        .eq("empresa_id", empresaId)
        .or(`descricao.ilike.%${consultaProdutoTermo}%,codigo.ilike.%${consultaProdutoTermo}%,codigo_barras.ilike.%${consultaProdutoTermo}%`)
        .order("descricao")
        .limit(100)
      setBuscandoProduto(false)
      setConsultaProdutoResultados(produtos || [])
    }, 300)
    return () => clearTimeout(timer)
  }, [consultaProdutoTermo, showConsultaProduto, empresaId, supabase])

  // Selecionar produto da consulta
  function selecionarProdutoConsulta(produto: any) {
    setProdutoVinculadoId(produto.id)
    setNovoItem(prev => ({
      ...prev,
      codigo_produto_nfe: produto.codigo || prev.codigo_produto_nfe,
      descricao_nfe: produto.descricao || prev.descricao_nfe,
      ncm: produto.ncm || prev.ncm,
      unidade_nfe: produto.unidade || prev.unidade_nfe,
      valor_unitario: produto.preco_custo || prev.valor_unitario,
    }))
    setShowConsultaProduto(false)
    setConsultaProdutoTermo("")
    setConsultaProdutoResultados([])
  }

  // ==================== ENTRADA MANUAL ====================
  function handleFornecedorChange(fornecedorId: string) {
    const forn = fornecedores.find((f) => f.id === fornecedorId)
    if (forn) {
      setManualData({
        ...manualData,
        fornecedor_id: fornecedorId,
        fornecedor_nome: forn.razao_social,
        fornecedor_cnpj: forn.cnpj_cpf,
      })
    }
  }

  async function adicionarItemManual() {
    const valorTotal = novoItem.quantidade * novoItem.valor_unitario
    const item: ItemManual = {
      ...novoItem,
      numero_item: itensManual.length + 1,
      valor_total: valorTotal,
      produto_id: produtoVinculadoId || undefined,  // Incluir o produto_id se selecionado do cadastro
    }
    setItensManual([...itensManual, item])
    setProdutoVinculadoId("")  // Limpar para o próximo item

    // Se tem produto vinculado e NCM preenchido, atualizar o cadastro do produto
    if (produtoVinculadoId && novoItem.ncm && novoItem.ncm.trim().length >= 8) {
      await supabase
        .from("produtos")
        .update({ ncm: novoItem.ncm.trim() })
        .eq("id", produtoVinculadoId)
    }

    setNovoItem({
      numero_item: itensManual.length + 2,
      codigo_produto_nfe: "",
      descricao_nfe: "",
      ncm: "",
      cfop: "1102",
      unidade_nfe: "UN",
      quantidade: 1,
      valor_unitario: 0,
      valor_total: 0,
    })
    setProdutoVinculadoId(null)
    setShowAddItem(false)
  }

  function removerItemManual(index: number) {
    const novos = itensManual.filter((_, i) => i !== index).map((item, i) => ({ ...item, numero_item: i + 1 }))
    setItensManual(novos)
  }

  const totalManual = itensManual.reduce((sum, item) => sum + item.valor_total, 0)

  // Funcao para reimportar nota existente (deleta a antiga e processa novamente)
  async function confirmarReimportacao() {
    if (!notaParaReimportar) return
    
    setReimportando(true)
    try {
      // 1. Deletar itens da nota antiga
      await supabase.from("nfe_entrada_itens").delete().eq("nfe_entrada_id", notaParaReimportar.id)
      
      // 2. Deletar a nota antiga
      await supabase.from("nfe_entrada").delete().eq("id", notaParaReimportar.id)
      
      // 3. Fechar dialog
      setShowReimportarDialog(false)
      setNotaParaReimportar(null)
      
      // 4. Reprocessar o XML (simular clique no input file novamente)
      // Como ja temos o XML em memoria, vamos processar diretamente
      setMensagem({ tipo: "sucesso", texto: `Nota antiga removida. Selecione o arquivo XML novamente para reimportar.` })
      
      // Limpar para o usuario selecionar novamente
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro ao reimportar: ${error.message}` })
    }
    setReimportando(false)
  }

  async function salvarNotaManual() {
    if (!filialId) {
      setMensagem({ tipo: "erro", texto: "Selecione a filial de destino para entrada do estoque." })
      return
    }
    if (!manualData.numero_nfe) {
      setMensagem({ tipo: "erro", texto: "Informe o numero da nota." })
      return
    }
    if (!manualData.fornecedor_nome) {
      setMensagem({ tipo: "erro", texto: "Selecione ou informe o fornecedor." })
      return
    }
    if (itensManual.length === 0) {
      setMensagem({ tipo: "erro", texto: "Adicione pelo menos um item." })
      return
    }

    setLoading(true)
    setMensagem(null)
    try {
      // Gerar chave temporaria para entrada manual (formato: MANUAL + timestamp + numero)
      const chaveManual = `MANUAL${Date.now()}${manualData.numero_nfe}`.substring(0, 44)
      
      const { data: nota, error } = await supabase
        .from("nfe_entrada")
        .insert({
          empresa_id: empresaId,
          filial_id: filialId || null,
          chave_nfe: chaveManual,
          numero_nfe: manualData.numero_nfe,
          serie: manualData.serie,
          data_emissao: manualData.data_emissao ? new Date(manualData.data_emissao).toISOString() : null,
          data_entrada: new Date().toISOString(),
          fornecedor_nome: manualData.fornecedor_nome,
          fornecedor_cnpj: manualData.fornecedor_cnpj,
          fornecedor_id: manualData.fornecedor_id || null,
          valor_total: totalManual,
          valor_produtos: totalManual,
          natureza_operacao: manualData.natureza_operacao,
          tipo_documento: "MANUAL",
          status: "PENDENTE",
          status_vinculacao: "PENDENTE",
        })
        .select()
        .single()

      if (error) throw error
      
      // Verificar se todos os itens já estão vinculados (vieram do cadastro local)
      const todosItensVinculados = itensManual.every(item => !!item.produto_id)
      const algumItemVinculado = itensManual.some(item => !!item.produto_id)
      
      // Atualizar status_vinculacao da nota
      if (todosItensVinculados) {
        await supabase.from("nfe_entrada").update({ status_vinculacao: "VINCULADO" }).eq("id", nota.id)
      } else if (algumItemVinculado) {
        await supabase.from("nfe_entrada").update({ status_vinculacao: "PARCIAL" }).eq("id", nota.id)
      }

      // Inserir itens - já vinculados se produto_id foi selecionado do cadastro local
      const itensDB = itensManual.map((item) => ({
        nfe_entrada_id: nota.id,
        numero_item: item.numero_item,
        codigo_produto_nfe: item.codigo_produto_nfe,
        descricao_nfe: item.descricao_nfe,
        ncm: item.ncm,
        cfop: item.cfop,
        unidade_nfe: item.unidade_nfe,
        quantidade: item.quantidade,
        valor_unitario: item.valor_unitario,
        valor_total: item.valor_total,
        vinculado: !!item.produto_id,  // Já vinculado se veio do cadastro local
        produto_id: item.produto_id || null,  // ID do produto local
        fator_conversao: 1,
      }))
      await supabase.from("nfe_entrada_itens").insert(itensDB)

      // Gerar Contas a Pagar (parcelas)
      if (gerarContasPagar && parcelasManual.length > 0 && filialId) {
        for (const parcela of parcelasManual) {
          await supabase.from("contas_pagar").insert({
            empresa_id: empresaId,
            filial_id: filialId,
            numero_documento: `${manualData.numero_nfe}/${parcela.numero}`,
            numero_nf: manualData.numero_nfe,
            fornecedor_id: manualData.fornecedor_id || null,
            fornecedor_nome: manualData.fornecedor_nome,
            data_emissao: manualData.data_emissao,
            data_vencimento: parcela.vencimento,
            valor_documento: parcela.valor,
            valor_pago: 0,
            situacao: "ABERTO",
            observacao: `Parcela ${parcela.numero}/${parcelasManual.length} - NF ${manualData.numero_nfe}`,
            ativo: true,
          })
        }
        // Marcar que o financeiro foi gerado na nota
        await supabase.from("nfe_entrada").update({ financeiro_gerado: true }).eq("id", nota.id)
      }

      // Movimentar Estoque se todos os itens já estão vinculados
      // Usar a mesma API de estoque para garantir consistência com "Aceitar Nota"
      if (todosItensVinculados && filialId) {
        const notaIdStr = String(nota.id)
        const itensParaMovimentar = itensManual
          .filter(item => item.produto_id)
          .map(item => ({ produto_id: item.produto_id, quantidade: item.quantidade }))
        
        if (itensParaMovimentar.length > 0) {
          const res = await fetch("/api/estoque/movimentar", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itens: itensParaMovimentar,
              filial_id: filialId,
              tipo: "ENTRADA_NOTA",
              origem_id: notaIdStr,
              observacao: `Entrada Manual NFe ${manualData.numero_nfe} - ${manualData.fornecedor_nome}`,
            }),
          })
          const resultado = await res.json()
          if (!res.ok || resultado.error) {
            throw new Error(resultado.error || "Erro ao movimentar estoque")
          }
        }
        
        // Marcar nota como lancada (estoque atualizado) E financeiro gerado
        await supabase.from("nfe_entrada").update({ 
          status: "LANCADA",
          estoque_gerado: true,
          financeiro_gerado: gerarContasPagar && parcelasManual.length > 0
        }).eq("id", nota.id)
      }

      const msgs: string[] = [`Nota ${manualData.numero_nfe} salva com ${itensManual.length} itens.`]
      if (gerarContasPagar && parcelasManual.length > 0) msgs.push(`${parcelasManual.length} parcelas geradas no Contas a Pagar.`)
      if (todosItensVinculados) msgs.push("Estoque atualizado.")
      setMensagem({ tipo: "sucesso", texto: msgs.join(" ") })

      setTimeout(() => {
        // Se todos vinculados, ir para lista de notas. Senao, ir para vincular
        if (todosItensVinculados) {
          router.push("/compras/baixa-nfe")
        } else {
          router.push(`/compras/notas/${nota.id}/vincular`)
        }
      }, 1500)
    } catch (error: any) {
      setMensagem({ tipo: "erro", texto: `Erro ao salvar: ${error.message}` })
    }
    setLoading(false)
  }

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <div className="bg-card border-b px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.push("/dashboard?module=3&level=submenus&submenu=3")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold">Entrada de Notas</h1>
            <p className="text-sm text-muted-foreground">Importar XML ou digitar nota manualmente</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/configuracoes/certificado-digital">
            <Button variant="outline" size="sm">
              <Settings className="h-4 w-4 mr-2" />
              Certificado
            </Button>
          </Link>
        </div>
      </div>

      {/* Mensagem */}
      {mensagem && (
        <div className="px-6 py-2 border-b">
          <Alert 
            variant={mensagem.tipo === "erro" ? "destructive" : "default"} 
            className={
              mensagem.tipo === "sucesso" ? "bg-emerald-50 border-emerald-200" : 
              mensagem.tipo === "aviso" ? "bg-amber-50 border-amber-200" : ""
            }
          >
            {mensagem.tipo === "sucesso" ? (
              <CheckCircle className="h-4 w-4 text-emerald-600" />
            ) : mensagem.tipo === "aviso" ? (
              <AlertCircle className="h-4 w-4 text-amber-600" />
            ) : (
              <AlertCircle className="h-4 w-4" />
            )}
            <AlertDescription className={
              mensagem.tipo === "sucesso" ? "text-emerald-800" : 
              mensagem.tipo === "aviso" ? "text-amber-800" : ""
            }>
              {mensagem.texto}
              {mensagem.tipo === "aviso" && mensagem.texto.includes("Lançamento") && (
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="ml-3 border-amber-300 text-amber-800 hover:bg-amber-100"
                  onClick={() => router.push("/compras/baixa-nfe")}
                >
                  <FileText className="h-3 w-3 mr-1" />
                  Ir para Lançamentos
                </Button>
              )}
              {mensagem.tipo === "aviso" && !mensagem.texto.includes("Lançamento") && (
                <Button 
                  size="sm" 
                  variant="outline" 
                  className="ml-3 border-amber-300 text-amber-800 hover:bg-amber-100"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-3 w-3 mr-1" />
                  Importar XML agora
                </Button>
              )}
            </AlertDescription>
          </Alert>
        </div>
      )}

      {/* Conteudo */}
      <div className="flex-1 overflow-auto p-6">
        <Tabs defaultValue="xml" className="max-w-4xl mx-auto">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="xml">Importar XML / SEFAZ</TabsTrigger>
            <TabsTrigger value="manual">Entrada Manual (sem DANFE)</TabsTrigger>
          </TabsList>

          {/* ========== ABA IMPORTAR XML ========== */}
          <TabsContent value="xml" className="mt-6 space-y-6">
            {/* Selecao de Filial */}
            <Card>
              <CardContent className="p-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="font-semibold">Filial *</Label>
                    <Select value={filialId} onValueChange={setFilialId}>
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a filial" />
                      </SelectTrigger>
                      <SelectContent>
                        {filiais.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome} - {f.cnpj}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
  <div className="space-y-2">
  <Label className="font-semibold">Chave da NFe (opcional)</Label>
  <div className="flex gap-2">
    <Input
    value={chaveNfe}
    onChange={(e) => setChaveNfe(e.target.value.replace(/\D/g, ""))}
    placeholder="Digite a chave de 44 digitos para buscar nota especifica"
    maxLength={44}
    className="font-mono text-sm"
    />
    {chaveNfe.length === 44 && (
      <Button 
        onClick={consultarSefaz} 
        disabled={consultandoSefaz}
        className="bg-blue-600 hover:bg-blue-700 whitespace-nowrap"
      >
        {consultandoSefaz ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Search className="h-4 w-4 mr-2" />}
        Buscar NFe
      </Button>
    )}
  </div>
  {chaveNfe.length > 0 && chaveNfe.length < 44 && (
    <p className="text-xs text-muted-foreground">{chaveNfe.length}/44 digitos</p>
  )}
  </div>
  </div>
  </CardContent>
            </Card>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Baixar do SEFAZ */}
              <Card>
                <CardContent className="p-6 text-center">
                  <CloudDownload className="h-12 w-12 mx-auto text-blue-500 mb-4" />
                  <h3 className="font-semibold text-lg mb-2">Baixar do SEFAZ</h3>
                  <p className="text-sm text-muted-foreground mb-4">Consultar notas emitidas contra o CNPJ da filial selecionada</p>
                  <Button onClick={consultarSefaz} disabled={consultandoSefaz || !filialId} className="w-full bg-blue-600 hover:bg-blue-700 text-white">
                    {consultandoSefaz ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CloudDownload className="h-4 w-4 mr-2" />}
                    Consultar SEFAZ
                  </Button>
                </CardContent>
              </Card>

              {/* Importar arquivo XML */}
              <Card>
                <CardContent className="p-6 text-center">
                  <input ref={fileInputRef} type="file" accept=".xml" onChange={handleFileUpload} className="hidden" />
                  <Upload className="h-12 w-12 mx-auto text-emerald-500 mb-4" />
                  <h3 className="font-semibold text-lg mb-2">Importar Arquivo XML</h3>
                  <p className="text-sm text-muted-foreground mb-4">Selecione o arquivo XML da NFe para importar</p>
                  <Button onClick={() => fileInputRef.current?.click()} disabled={loading} variant="outline" className="w-full">
                    {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Upload className="h-4 w-4 mr-2" />}
                    Selecionar Arquivo XML
                  </Button>
                </CardContent>
              </Card>
            </div>

            {/* Link para notas ja importadas */}
            <div className="mt-6 text-center">
              <Link href="/compras/baixa-nfe">
                <Button variant="link" className="text-muted-foreground">
                  <FileText className="h-4 w-4 mr-2" />
                  Ver notas ja importadas
                </Button>
              </Link>
            </div>
          </TabsContent>

          {/* ========== ABA ENTRADA MANUAL ========== */}
          <TabsContent value="manual" className="mt-6 space-y-6">
            {/* Dados da Nota */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <FileText className="h-5 w-5" /> Dados da Nota
                </h3>
                {/* Filial - IMPORTANTE para atualizar estoque corretamente */}
                <div className="p-3 border rounded-lg bg-blue-50 border-blue-200">
                  <div className="space-y-2">
                    <Label className="font-semibold text-blue-800">Filial de Destino *</Label>
                    <Select value={filialId} onValueChange={setFilialId}>
                      <SelectTrigger className="bg-white">
                        <SelectValue placeholder="Selecione a filial para entrada do estoque" />
                      </SelectTrigger>
                      <SelectContent>
                        {filiais.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.nome} - {f.cnpj}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-blue-600">O estoque sera atualizado nesta filial</p>
                  </div>
                </div>
                <div className="grid gap-4 md:grid-cols-3">
                  <div className="space-y-2">
                    <Label>Numero da Nota *</Label>
                    <Input value={manualData.numero_nfe} onChange={(e) => setManualData({ ...manualData, numero_nfe: e.target.value })} placeholder="Ex: 12345" />
                  </div>
                  <div className="space-y-2">
                    <Label>Serie</Label>
                    <Input value={manualData.serie} onChange={(e) => setManualData({ ...manualData, serie: e.target.value })} placeholder="1" />
                  </div>
                  <div className="space-y-2">
                    <Label>Data de Emissao *</Label>
                    <Input type="date" value={manualData.data_emissao} onChange={(e) => setManualData({ ...manualData, data_emissao: e.target.value })} />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Fornecedor *</Label>
                    <div className="flex gap-1">
                      <Select value={manualData.fornecedor_id} onValueChange={handleFornecedorChange}>
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="Selecione o fornecedor" />
                        </SelectTrigger>
                        <SelectContent>
                          {fornecedores.map((f) => (
                            <SelectItem key={f.id} value={f.id}>
                              {f.razao_social} {f.cnpj_cpf ? `- ${f.cnpj_cpf}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button type="button" size="icon" onClick={() => setShowNovoFornecedor(true)} title="Cadastrar novo fornecedor" className="flex-shrink-0 bg-blue-600 hover:bg-blue-700">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Natureza da Operacao</Label>
                    <Input value={manualData.natureza_operacao} onChange={(e) => setManualData({ ...manualData, natureza_operacao: e.target.value })} />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Itens */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg flex items-center gap-2">
                    <FileText className="h-5 w-5" /> Itens da Nota ({itensManual.length})
                  </h3>
                  <Button size="sm" onClick={() => setShowAddItem(true)}>
                    <Plus className="h-4 w-4 mr-1" /> Adicionar Item
                  </Button>
                </div>

                {itensManual.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">Nenhum item adicionado. Clique em "Adicionar Item".</p>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">#</th>
                          <th className="p-2 text-left">Descricao</th>
                          <th className="p-2 text-center">Qtd</th>
                          <th className="p-2 text-center">Und</th>
                          <th className="p-2 text-right">Vl.Unit</th>
                          <th className="p-2 text-right">Total</th>
                          <th className="p-2 text-center w-10"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {itensManual.map((item, idx) => (
                          <tr key={idx} className="border-t">
                            <td className="p-2">{item.numero_item}</td>
                            <td className="p-2">{item.descricao_nfe}</td>
                            <td className="p-2 text-center">{item.quantidade}</td>
                            <td className="p-2 text-center">{item.unidade_nfe}</td>
                            <td className="p-2 text-right">{item.valor_unitario.toFixed(2)}</td>
                            <td className="p-2 text-right font-medium">{item.valor_total.toFixed(2)}</td>
                            <td className="p-2 text-center">
                              <Button variant="ghost" size="icon" onClick={() => removerItemManual(idx)} className="h-7 w-7 text-destructive">
                                <Trash2 className="h-3 w-3" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted">
                        <tr>
                          <td colSpan={5} className="p-2 text-right font-semibold">Total:</td>
                          <td className="p-2 text-right font-bold text-emerald-600">R$ {totalManual.toFixed(2)}</td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Parcelas / Financeiro */}
            <Card>
              <CardContent className="p-6 space-y-4">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <FileText className="h-5 w-5" /> Parcelas / Financeiro
                </h3>
                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Qtd Parcelas</Label>
                    <Input type="number" min={1} max={24} value={numParcelas} onChange={(e) => setNumParcelas(parseInt(e.target.value) || 1)} className="w-20 h-8" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">1o Vencimento</Label>
                    <Input type="date" value={primeiroVencimento} onChange={(e) => setPrimeiroVencimento(e.target.value)} className="w-40 h-8" />
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={gerarParcelas} disabled={totalManual <= 0}>
                    Gerar Parcelas
                  </Button>
                  <div className="flex items-center gap-2 ml-auto">
                    <input type="checkbox" id="gerarCP" checked={gerarContasPagar} onChange={(e) => setGerarContasPagar(e.target.checked)} className="h-4 w-4" />
                    <Label htmlFor="gerarCP" className="text-sm cursor-pointer">Gerar Contas a Pagar</Label>
                  </div>
                </div>
                {parcelasManual.length > 0 && (
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          <th className="p-2 text-left">Parcela</th>
                          <th className="p-2 text-left">Vencimento</th>
                          <th className="p-2 text-right">Valor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {parcelasManual.map((p, i) => (
                          <tr key={i} className="border-t">
                            <td className="p-2">{p.numero}/{parcelasManual.length}</td>
                            <td className="p-2">{new Date(p.vencimento + "T12:00:00").toLocaleDateString("pt-BR")}</td>
                            <td className="p-2 text-right font-medium">R$ {p.valor.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-muted font-semibold">
                        <tr>
                          <td className="p-2" colSpan={2}>Total Parcelas</td>
                          <td className="p-2 text-right">R$ {parcelasManual.reduce((s, p) => s + p.valor, 0).toFixed(2)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Botao Salvar */}
            <div className="flex justify-end">
              <Button onClick={salvarNotaManual} disabled={loading || itensManual.length === 0} className="bg-emerald-600 hover:bg-emerald-700 text-white px-8">
                {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
                Salvar e Vincular Produtos
              </Button>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Modal Adicionar Item Manual */}
      <Dialog open={showAddItem} onOpenChange={setShowAddItem}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Adicionar Item</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Codigo do Produto</Label>
                <div className="flex gap-1">
                  <Input
                    value={novoItem.codigo_produto_nfe}
                    onChange={(e) => setNovoItem({ ...novoItem, codigo_produto_nfe: e.target.value })}
                    onBlur={(e) => buscarProdutoPorCodigo(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") buscarProdutoPorCodigo(novoItem.codigo_produto_nfe) }}
                    placeholder="Codigo"
                    className="flex-1"
                  />
                  <Button type="button" size="icon" variant="outline" onClick={() => { setConsultaProdutoTermo(novoItem.codigo_produto_nfe || ""); setShowConsultaProduto(true) }} title="Consultar produtos">
                    <Search className="h-4 w-4" />
                  </Button>
                  <Button type="button" size="icon" onClick={() => abrirNovoProduto()} title="Cadastrar novo produto" className="bg-green-600 hover:bg-green-700 text-white">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {produtoVinculadoId && <span className="text-xs text-green-600">Produto encontrado no cadastro</span>}
                {buscandoProduto && <span className="text-xs text-muted-foreground">Buscando...</span>}
              </div>
              <div className="space-y-2">
                <Label>NCM {produtoVinculadoId && <span className="text-xs text-orange-600">(sera salvo no cadastro)</span>}</Label>
                <Input value={novoItem.ncm} onChange={(e) => setNovoItem({ ...novoItem, ncm: e.target.value })} placeholder="00000000" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Descricao *</Label>
              <Input value={novoItem.descricao_nfe} onChange={(e) => setNovoItem({ ...novoItem, descricao_nfe: e.target.value })} placeholder="Descricao do produto" />
            </div>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-2">
                <Label>Quantidade *</Label>
                <Input type="number" value={novoItem.quantidade} onChange={(e) => setNovoItem({ ...novoItem, quantidade: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>Unidade</Label>
                <Input value={novoItem.unidade_nfe} onChange={(e) => setNovoItem({ ...novoItem, unidade_nfe: e.target.value.toUpperCase() })} placeholder="UN" />
              </div>
              <div className="space-y-2">
                <Label>Valor Unitario *</Label>
                <Input type="number" step="0.01" value={novoItem.valor_unitario} onChange={(e) => setNovoItem({ ...novoItem, valor_unitario: parseFloat(e.target.value) || 0 })} />
              </div>
              <div className="space-y-2">
                <Label>CFOP</Label>
                <Input value={novoItem.cfop} onChange={(e) => setNovoItem({ ...novoItem, cfop: e.target.value })} placeholder="1102" />
              </div>
            </div>
            <div className="bg-muted p-3 rounded-lg text-right">
              <span className="text-sm text-muted-foreground">Total: </span>
              <span className="font-bold text-lg">R$ {(novoItem.quantidade * novoItem.valor_unitario).toFixed(2)}</span>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddItem(false)}>
              Cancelar
            </Button>
            <Button onClick={adicionarItemManual} disabled={!novoItem.descricao_nfe || novoItem.quantidade <= 0}>
              <Plus className="h-4 w-4 mr-2" /> Adicionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Cadastro Rapido de Fornecedor */}
      <Dialog open={showNovoFornecedor} onOpenChange={setShowNovoFornecedor}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-blue-600" />
              Cadastro Rapido - Fornecedor
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {novoFornErro && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{novoFornErro}</div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Codigo *</Label>
                <Input type="number" value={novoFornCodigo} onChange={(e) => setNovoFornCodigo(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">CPF/CNPJ</Label>
                <Input value={novoFornCpfCnpj} onChange={(e) => setNovoFornCpfCnpj(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Razao Social *</Label>
              <Input value={novoFornRazaoSocial} onChange={(e) => setNovoFornRazaoSocial(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNovoFornecedor(false)}>Cancelar</Button>
            <Button onClick={salvarNovoFornecedor} disabled={salvandoFornecedor} className="bg-blue-600 hover:bg-blue-700">
              {salvandoFornecedor ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
              Salvar e Selecionar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Consulta de Produtos */}
      <Dialog open={showConsultaProduto} onOpenChange={setShowConsultaProduto}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Search className="h-5 w-5" />
              Consultar Produtos
            </DialogTitle>
          </DialogHeader>
          <div className="flex gap-2">
            <Input
              placeholder="Digite codigo ou descricao do produto..."
              value={consultaProdutoTermo}
              onChange={(e) => setConsultaProdutoTermo(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") consultarProdutos() }}
              autoFocus
              className="flex-1"
            />
            <Button onClick={() => consultarProdutos()} disabled={buscandoProduto}>
              {buscandoProduto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            </Button>
          </div>
          <div className="flex-1 overflow-auto border rounded-md">
            {consultaProdutoResultados.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm">
                {buscandoProduto ? "Buscando..." : consultaProdutoTermo.trim().length < 2 ? "Digite pelo menos 2 caracteres para buscar" : "Nenhum produto encontrado"}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted sticky top-0">
                  <tr>
                    <th className="p-2 text-left">Codigo</th>
                    <th className="p-2 text-left">Cod. Barras</th>
                    <th className="p-2 text-left">Descricao</th>
                    <th className="p-2 text-left">NCM</th>
                    <th className="p-2 text-left">UN</th>
                    <th className="p-2 text-right">Custo</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {consultaProdutoResultados.map((p) => (
                    <tr key={p.id} className="border-t hover:bg-accent cursor-pointer" onClick={() => selecionarProdutoConsulta(p)}>
                      <td className="p-2 font-mono text-xs">{p.codigo}</td>
                      <td className="p-2 font-mono text-xs text-muted-foreground">{p.codigo_barras || "-"}</td>
                      <td className="p-2">{p.descricao}</td>
                      <td className="p-2 text-xs">{p.ncm || "-"}</td>
                      <td className="p-2">{p.unidade}</td>
                      <td className="p-2 text-right">{p.preco_custo ? `R$ ${p.preco_custo.toFixed(2)}` : "-"}</td>
                      <td className="p-2">
                        <Button size="sm" variant="ghost" onClick={() => selecionarProdutoConsulta(p)}>
                          Selecionar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowConsultaProduto(false); setConsultaProdutoResultados([]) }}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Cadastro Rapido de Produto */}
      <Dialog open={showNovoProduto} onOpenChange={setShowNovoProduto}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-green-600" />
              Cadastro Rapido - Produto
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {novoProdErro && (
              <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">{novoProdErro}</div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Codigo *</Label>
                <Input value={novoProdCodigo} onChange={(e) => setNovoProdCodigo(e.target.value)} autoFocus />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Unidade</Label>
                <Input value={novoProdUnidade} onChange={(e) => setNovoProdUnidade(e.target.value.toUpperCase())} placeholder="UN" />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Descricao *</Label>
              <Input value={novoProdDescricao} onChange={(e) => setNovoProdDescricao(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">NCM</Label>
                <Input value={novoProdNCM} onChange={(e) => setNovoProdNCM(e.target.value)} placeholder="00000000" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Preco Custo</Label>
                <Input type="number" step="0.01" value={novoProdCusto} onChange={(e) => setNovoProdCusto(e.target.value)} placeholder="0.00" />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNovoProduto(false)}>Cancelar</Button>
            <Button onClick={salvarNovoProduto} disabled={salvandoProduto} className="bg-green-600 hover:bg-green-700">
              {salvandoProduto ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <CheckCircle className="h-4 w-4 mr-2" />}
              Salvar e Usar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog de Confirmacao de Reimportacao */}
      <Dialog open={showReimportarDialog} onOpenChange={setShowReimportarDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-amber-600">
              <AlertCircle className="h-5 w-5" />
              Nota Ja Importada
            </DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p className="text-sm text-muted-foreground mb-4">
              A nota <strong>NFe {notaParaReimportar?.numero}</strong> ja foi importada anteriormente, 
              mas <strong>nenhum produto foi vinculado</strong> ainda.
            </p>
            <p className="text-sm font-medium">
              Deseja excluir a importacao anterior e reimportar esta nota?
            </p>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => {
                setShowReimportarDialog(false)
                setNotaParaReimportar(null)
              }}
              disabled={reimportando}
            >
              Nao, manter atual
            </Button>
            <Button 
              onClick={confirmarReimportacao} 
              disabled={reimportando}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {reimportando ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Reimportando...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Sim, reimportar
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
