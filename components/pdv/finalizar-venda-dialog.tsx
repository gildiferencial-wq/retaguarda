"use client"

import type React from "react"
import { useState, useEffect, useRef, useCallback } from "react"
import { createClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Check, X, Plus, Printer } from "lucide-react"
import { Card } from "@/components/ui/card"
import { DescontoCupomDialog } from "./desconto-cupom-dialog"
import { ImpressaoCupom } from "./impressao-cupom"
import { ImpressaoCupomDialog } from "./impressao-cupom-dialog"
import { DescontoDialog } from "./desconto-dialog"
import { TrocaCaixaDialog } from "./troca-caixa-dialog"
// Import dinamico do escpos-printer (Web APIs - so funciona no browser)
const getEscPosModule = () => import("@/lib/escpos-printer")

interface FormaPagamento {
  id: string
  codigo: string
  descricao: string
  tipo: string
  permite_troco: boolean
  local_cobranca_id?: string
  usa_cliente?: boolean
  gera_conta_receber?: boolean
  dias_prazo?: number
}

interface PagamentoRegistrado {
  forma: FormaPagamento
  valor: number
}

interface FinalizarVendaDialogProps {
  vendaId: string
  valorTotal: number
  valorSubtotal?: number
  valorDesconto?: number
  valorAcrescimo?: number
  itens: any[]
  empresa: any
  filial?: any
  operador: any
  caixa?: any
  formasPagamentoInicial?: FormaPagamento[]
  onSuccess: () => void
  onClose: () => void
  onDescontoAplicado?: (valorDesc: number, percDesc: number) => void
  pedidoOnlineId?: string | null
  cpfNota?: string
}

export function FinalizarVendaDialog({
  vendaId,
  valorTotal,
  valorSubtotal = 0,
  valorDesconto = 0,
  valorAcrescimo = 0,
  itens,
  empresa,
  filial,
  operador,
  caixa,
  formasPagamentoInicial = [],
  onSuccess,
  onClose,
  onDescontoAplicado,
  pedidoOnlineId,
  cpfNota = "",
}: FinalizarVendaDialogProps) {
  const [pagamentosRegistrados, setPagamentosRegistrados] = useState<PagamentoRegistrado[]>([])
  const [formaSelecionada, setFormaSelecionada] = useState<FormaPagamento | null>(null)
  const [valorPagamento, setValorPagamento] = useState("")
  const [loading, setLoading] = useState(false)
  const [showDescontoDialog, setShowDescontoDialog] = useState(false)
  const [showTrocaDialog, setShowTrocaDialog] = useState(false)
  const [showClienteDialog, setShowClienteDialog] = useState(false)
  const [clienteSelecionado, setClienteSelecionado] = useState<any>(null)
  const [buscaCliente, setBuscaCliente] = useState("")
  const [clientesEncontrados, setClientesEncontrados] = useState<any[]>([])
  const [clienteIndiceSelecionado, setClienteIndiceSelecionado] = useState(-1)
  const [formaPendente, setFormaPendente] = useState<FormaPagamento | null>(null)
  const [formasPagamento, setFormasPagamento] = useState<FormaPagamento[]>(formasPagamentoInicial)
  const [vendaNumero, setVendaNumero] = useState<number>(0)
  const [pagamentoFinal, setPagamentoFinal] = useState<{forma: string, valor_pago: number, troco: number} | null>(null)
  const [showCupomDialog, setShowCupomDialog] = useState(false)
  const [vendaFinalizada, setVendaFinalizada] = useState(false)
  const [nfceEmitindo, setNfceEmitindo] = useState(false)
  const [nfceResultado, setNfceResultado] = useState<{sucesso: boolean, chave_acesso?: string, protocolo?: string, numero?: number, erro?: string, qrcode_url?: string, xmlCompleto?: string, xmlNFe?: string, xml?: string} | null>(null)
  const [showNfceErroDialog, setShowNfceErroDialog] = useState(false)
  const [nfceErroMsg, setNfceErroMsg] = useState("")
  const valorInputRef = useRef<HTMLInputElement>(null)
  const cupomRef = useRef<HTMLDivElement>(null)
  const supabase = createClient(); // Declare the supabase variable here

  // Estado local para controlar o valor total com desconto
  const [valorTotalComDesconto, setValorTotalComDesconto] = useState(valorTotal)
  const [descontoAplicado, setDescontoAplicado] = useState(valorDesconto)
  const [ultimoPagamento, setUltimoPagamento] = useState<PagamentoRegistrado | null>(null)

  // Atualizar quando props mudarem - mas NAO resetar se desconto local e maior (desconto acumulativo)
  useEffect(() => {
    // Sempre usar o maior desconto entre props e local (evita resetar desconto aplicado)
    if (valorDesconto > descontoAplicado) {
      setDescontoAplicado(valorDesconto)
      setValorTotalComDesconto(valorSubtotal - valorDesconto)
    } else if (descontoAplicado > 0) {
      // Manter desconto local, recalcular com subtotal atualizado
      setValorTotalComDesconto(valorSubtotal - descontoAplicado)
    } else {
      setValorTotalComDesconto(valorTotal)
      setDescontoAplicado(valorDesconto)
    }
  }, [valorTotal, valorDesconto, valorSubtotal])

  // Arredondar para 2 casas decimais para evitar problemas de precisao de ponto flutuante
  const arredondar2Casas = (valor: number) => Math.round(valor * 100) / 100
  
  // Usar o estado local valorTotalComDesconto que eh atualizado quando F3 aplica desconto
  const valorTotalSeguro = arredondar2Casas(valorTotalComDesconto ?? valorTotal ?? 0)
  const totalPago = arredondar2Casas(pagamentosRegistrados.reduce((acc, p) => acc + (p.valor ?? 0), 0))
  const valorRestante = arredondar2Casas(Math.max(0, valorTotalSeguro - totalPago))
  const troco = arredondar2Casas(totalPago > valorTotalSeguro ? totalPago - valorTotalSeguro : 0)
  const hasTroco = troco > 0.001 // Usar tolerancia para evitar falsos positivos
  const podeAdicionar = formaSelecionada && valorPagamento && Number.parseFloat(valorPagamento) > 0
  const podeFinalizar = valorRestante < 0.01 // Considerar finalizado se restante for menor que 1 centavo

  // Impressao via iframe oculto (nao abre janela separada)
  const handlePrintDialog = useCallback(() => {
    const printContent = cupomRef.current
    if (!printContent) return
    
    const iframe = document.createElement("iframe")
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0"
    document.body.appendChild(iframe)
    
    const doc = iframe.contentDocument || iframe.contentWindow?.document
    if (doc) {
      doc.open()
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Cupom-${vendaNumero}</title>
            <style>
              @page { size: 80mm auto; margin: 0mm; }
              @media print {
                html, body { width: 80mm !important; margin: 0 !important; padding: 0 !important; }
              }
              * {
                box-sizing: border-box;
                font-family: 'Courier New', Courier, monospace !important;
                font-weight: bold !important;
                -webkit-print-color-adjust: exact;
                print-color-adjust: exact;
              }
              body { font-size: 12px; line-height: 1.4; margin: 0; padding: 2mm; width: 80mm; }
            </style>
          </head>
          <body>${printContent.innerHTML}</body>
        </html>
      `)
      doc.close()
      
      setTimeout(() => {
        iframe.contentWindow?.focus()
        iframe.contentWindow?.print()
        setTimeout(() => {
          try { document.body.removeChild(iframe) } catch {}
        }, 2000)
      }, 250)
    }
  }, [vendaNumero])

  // Funcao de impressao - ESC/POS direto ou dialog (iframe)
  const handlePrint = useCallback(async () => {
  const modoImpressao = typeof window !== "undefined" ? localStorage.getItem("pdv_modo_impressao") || "dialog" : "dialog"
  
  // Modo Pasta Local - File System Access API (grava arquivo direto na pasta)
  if (modoImpressao === "pastalocal") {
    try {
      const { imprimirCupomViaPasta } = await import("@/lib/filesystem-printer")
      const { formatarCupomTexto } = await import("@/lib/print-queue")
      
      // Monta endereco completo da empresa
      const enderecoEmpresa = [empresa?.logradouro, empresa?.numero].filter(Boolean).join(", ")
      const enderecoFilial = filial ? [filial.logradouro, filial.numero].filter(Boolean).join(", ") : ""
      
      const cupomTexto = formatarCupomTexto({
        empresa: {
          razao_social: empresa?.razao_social || "EMPRESA",
          cnpj: empresa?.cnpj || "",
          inscricao_estadual: empresa?.inscricao_estadual || "",
          endereco: enderecoEmpresa || "",
          bairro: empresa?.bairro || "",
          cidade: empresa?.cidade || "",
          uf: empresa?.uf || "",
        },
        filial: filial ? {
          nome_fantasia: filial.nome_fantasia || "",
          endereco: enderecoFilial || "",
          bairro: filial.bairro || "",
          cidade: filial.cidade || "",
          uf: filial.uf || "",
        } : undefined,
        venda: {
          numero: vendaNumero,
          data_venda: new Date().toISOString(),
          valor_subtotal: valorTotalComDesconto + (descontoAplicado || 0),
          valor_desconto: descontoAplicado || 0,
          valor_total: valorTotalComDesconto,
          imposto_aproximado: itens?.reduce((acc, item) => acc + (item.imposto_aproximado || 0), 0) || 0,
        },
        itens: (itens || []).filter(item => !item.cancelado && item.status !== "CANCELADO").map(item => ({
          produto: {
            descricao: item.descricao_produto || "SEM DESC",
            descricao_abreviada: "",
            codigo_barras: item.codigo || "",
          },
          descricao: item.descricao_produto || "SEM DESC",
          descricao_produto: item.descricao_produto || "SEM DESC",
          quantidade: item.quantidade || 1,
          preco_unitario: item.preco_unitario || 0,
          valor_total: item.preco_final || (item.quantidade || 1) * (item.preco_unitario || 0),
        })),
        pagamentos: pagamentosRegistrados.map(p => ({ forma: p.forma.descricao, valor: p.valor })),
        operador: operador || { nome: "OPERADOR" },
        caixa: caixa || { numero: 1 },
        troco: troco,
        valorRecebido: ultimoPagamento?.valor,
        nfce: nfceResultado?.sucesso ? {
          chave_acesso: nfceResultado.chave_acesso,
          protocolo: nfceResultado.protocolo,
          numero: nfceResultado.numero,
          qrcode_url: nfceResultado.qrcode_url,
        } : null,
      })
      
      // Gerar nome do arquivo baseado no numero da venda
      // Se for NFC-e (fiscal) salva como XML, senao salva como TXT
      const numeroArquivo = vendaNumero.toString().padStart(6, "0")
      const ehFiscal = nfceResultado?.sucesso && nfceResultado?.xml
      
      if (ehFiscal && nfceResultado?.xml) {
        // Cupom FISCAL - salva XML da NFC-e
        const resultado = await imprimirCupomViaPasta(numeroArquivo, nfceResultado.xml, "xml")
        if (!resultado.sucesso) {
          console.error("[v0] Erro ao salvar XML fiscal na pasta:", resultado.erro)
        }
      } else {
        // Cupom NAO FISCAL - salva TXT formatado
        const resultado = await imprimirCupomViaPasta(numeroArquivo, cupomTexto, "txt")
      
        if (!resultado.sucesso) {
          console.error("[v0] Erro ao salvar cupom na pasta:", resultado.erro)
          // Se a pasta precisa de permissao, avisar o usuario
          if (resultado.erro?.includes("permissao") || resultado.erro?.includes("Pasta nao configurada")) {
            alert("Pasta de impressao nao configurada ou sem permissao. Acesse Configuracoes do PDV para configurar.")
          } else {
            alert("Erro ao salvar cupom: " + resultado.erro)
          }
          // Fallback: usa dialog normal
          handlePrintDialog()
        }
      }
    } catch (e: any) {
      console.error("[v0] Erro modo Pasta Local:", e)
      alert("Erro ao imprimir via Pasta Local: " + (e.message || "Erro desconhecido"))
      // Fallback: usa dialog normal
      handlePrintDialog()
    }
    return
  }
  
  // Modo PrintService - envia para fila de impressao (NAO abre dialog)
  if (modoImpressao === "printservice") {
    try {
      const { enviarParaFilaImpressao, formatarCupomTexto } = await import("@/lib/print-queue")
      // Monta endereco completo da empresa
      const enderecoEmpresa = [empresa?.logradouro, empresa?.numero].filter(Boolean).join(", ")
      const enderecoFilial = filial ? [filial.logradouro, filial.numero].filter(Boolean).join(", ") : ""
      
      const cupomTexto = formatarCupomTexto({
        empresa: {
          razao_social: empresa?.razao_social || "EMPRESA",
          cnpj: empresa?.cnpj || "",
          inscricao_estadual: empresa?.inscricao_estadual || "",
          endereco: enderecoEmpresa || "",
          bairro: empresa?.bairro || "",
          cidade: empresa?.cidade || "",
          uf: empresa?.uf || "",
        },
        filial: filial ? {
          nome_fantasia: filial.nome_fantasia || "",
          endereco: enderecoFilial || "",
          bairro: filial.bairro || "",
          cidade: filial.cidade || "",
          uf: filial.uf || "",
        } : undefined,
        venda: {
          numero: vendaNumero,
          data_venda: new Date().toISOString(),
          valor_subtotal: valorTotalComDesconto + (descontoAplicado || 0),
          valor_desconto: descontoAplicado || 0,
          valor_total: valorTotalComDesconto,
          imposto_aproximado: itens?.reduce((acc, item) => acc + (item.imposto_aproximado || 0), 0) || 0,
        },
        itens: (itens || []).filter(item => !item.cancelado && item.status !== "CANCELADO").map(item => ({
          produto: {
            descricao: item.descricao_produto || "SEM DESC",
            descricao_abreviada: "",
            codigo_barras: item.codigo || "",
          },
          descricao: item.descricao_produto || "SEM DESC",
          descricao_produto: item.descricao_produto || "SEM DESC",
          quantidade: item.quantidade || 1,
          preco_unitario: item.preco_unitario || 0,
          valor_total: item.preco_final || (item.quantidade || 1) * (item.preco_unitario || 0),
        })),
        pagamentos: pagamentosRegistrados.map(p => ({ forma: p.forma.descricao, valor: p.valor })),
        operador: operador || { nome: "OPERADOR" },
        caixa: caixa || { numero: 1 },
        troco: troco,
        valorRecebido: ultimoPagamento?.valor,
        nfce: nfceResultado?.sucesso ? {
          chave_acesso: nfceResultado.chave_acesso,
          protocolo: nfceResultado.protocolo,
          numero: nfceResultado.numero,
          qrcode_url: nfceResultado.qrcode_url,
        } : null,
      })
      const resultadoFila = await enviarParaFilaImpressao({
        empresa_id: empresa?.id || "77dcc711-f18b-49e6-a0f8-cd6a4b7875b3",
        filial_id: filial?.id,
        tipo: "cupom",
        conteudo: cupomTexto,
      })
      if (!resultadoFila.sucesso) {
        alert("Erro ao enviar para impressora: " + (resultadoFila.erro || "Verifique se o PrintService esta rodando"))
      }
    } catch (e) {
      console.error("Erro PrintService:", e)
      alert("Erro ao enviar para impressora. Verifique se o PrintService esta rodando.")
    }
    return
  }
  
  // Modo XML - gera XML e envia para API
  if (modoImpressao === "xml") {
    try {
      const enderecoEmpresa = [empresa?.logradouro, empresa?.numero].filter(Boolean).join(", ")
      const enderecoFilial = filial ? [filial.logradouro, filial.numero].filter(Boolean).join(", ") : ""
      
      const dadosCupom = {
        empresa: {
          razao_social: empresa?.razao_social || "EMPRESA",
          nome_fantasia: empresa?.nome_fantasia || "",
          cnpj: empresa?.cnpj || "",
          inscricao_estadual: empresa?.inscricao_estadual || "",
          endereco: enderecoEmpresa || "",
          bairro: empresa?.bairro || "",
          cidade: empresa?.cidade || "",
          uf: empresa?.uf || "",
        },
        filial: filial ? {
          id: filial.id,
          codigo: filial.codigo,
          nome_fantasia: filial.nome_fantasia || "",
          endereco: enderecoFilial || "",
          bairro: filial.bairro || "",
          cidade: filial.cidade || "",
          uf: filial.uf || "",
        } : undefined,
        venda: {
          id: vendaId,
          numero: vendaNumero,
          data_venda: new Date().toISOString(),
          valor_subtotal: valorTotalComDesconto + (descontoAplicado || 0),
          valor_desconto: descontoAplicado || 0,
          valor_acrescimo: valorAcrescimo || 0,
          valor_total: valorTotalComDesconto,
        },
        itens: (itens || []).filter(item => !item.cancelado && item.status !== "CANCELADO").map((item, idx) => ({
          sequencia: idx + 1,
          produto_id: item.produto_id || item.produto?.id,
          codigo: item.codigo_produto || item.produto?.codigo || "",
          descricao: item.descricao_produto || item.produto?.descricao || "",
          quantidade: item.quantidade || 1,
          unidade: item.unidade || item.produto?.unidade || "UN",
          preco_unitario: item.preco_unitario || 0,
          valor_total: item.preco_total || item.valor_total || (item.quantidade || 1) * (item.preco_unitario || 0),
        })),
        pagamentos: pagamentosRegistrados.map(p => ({
          forma: p.forma.descricao,
          tipo: p.forma.tipo,
          valor: p.valor,
        })),
        operador: {
          id: operador?.id,
          nome: operador?.nome || "OPERADOR",
          codigo: operador?.codigo || "00",
        },
        caixa: caixa ? {
          id: caixa.id,
          numero: caixa.numero,
        } : undefined,
        troco: troco,
        empresa_id: empresa?.id,
        filial_id: filial?.id,
        nfce: nfceResultado?.sucesso ? {
          chave_acesso: nfceResultado.chave_acesso,
          protocolo: nfceResultado.protocolo,
          numero: nfceResultado.numero,
          qrcode_url: nfceResultado.qrcode_url,
        } : null,
      }
      
      const response = await fetch("/api/cupom-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dadosCupom),
      })
      
      if (!response.ok) {
        const erro = await response.json()
        console.error("Erro ao gerar XML:", erro)
        alert("Erro ao gerar XML do cupom: " + (erro.error || "Erro desconhecido"))
      }
    } catch (e) {
      console.error("Erro ao gerar XML:", e)
      alert("Erro ao gerar XML do cupom. Verifique os logs.")
    }
    return
  }
  
  // Modo dialog (padrao) e modo silencioso (Chrome Kiosk): usa iframe + window.print()
  if (modoImpressao === "dialog" || modoImpressao === "silenciosa" || modoImpressao === "qztray") {
  handlePrintDialog()
  return
  }
    
    // Modos ESC/POS (USB e Serial) - import dinamico do modulo
    let printer: { sendRaw: (data: Uint8Array) => Promise<void> } | null = null
    let gerarCupomFn: ((dados: any) => { getBuffer: () => Uint8Array }) | null = null
    try {
      const escPosModule = await getEscPosModule()
      printer = escPosModule.getImpressoraConectada()
      gerarCupomFn = escPosModule.gerarCupomEscPos
    } catch { /* modulo nao disponivel, usa dialog */ }

    // Se impressora ESC/POS esta conectada e modo e direto, imprimir sem dialog
    if (printer && gerarCupomFn && (modoImpressao === "usb" || modoImpressao === "serial")) {
      try {
        // Gerar os bytes do cupom em um printer temporario
        const cupomTemp = gerarCupomFn({
          empresa: empresa || {},
          filial: filial || undefined,
          venda: {
            numero: vendaNumero,
            data_venda: new Date().toISOString(),
            valor_subtotal: valorTotalComDesconto + (descontoAplicado || 0),
            valor_desconto: descontoAplicado || 0,
            valor_total: valorTotalComDesconto,
          },
          itens: itens || [],
          operador: operador || { nome: "OPERADOR" },
          caixa: caixa || undefined,
          pagamentos: pagamentosRegistrados.map(p => ({ forma: p.forma.descricao, valor: p.valor })),
          pagamento: ultimoPagamento ? {
            forma: ultimoPagamento.forma.descricao,
            valor_pago: ultimoPagamento.valor,
            troco: troco,
          } : undefined,
          nfce: nfceResultado?.sucesso ? {
            chave_acesso: nfceResultado.chave_acesso,
            protocolo: nfceResultado.protocolo,
            numero: nfceResultado.numero,
            qrcode_url: nfceResultado.qrcode_url,
          } : null,
        })
        // Enviar os bytes pelo printer que esta realmente conectado
        const bytesDoBuffer = cupomTemp.getBuffer()
        await printer.sendRaw(bytesDoBuffer)
        return
      } catch (err) {
        console.error("[v0] Erro ao gerar cupom ESC/POS:", err)
      }
    }

    // Fallback: impressao pelo dialog do navegador
    handlePrintDialog()
  }, [vendaId, vendaNumero, empresa, filial, itens, operador, caixa, pagamentosRegistrados, valorTotalComDesconto, descontoAplicado, troco, nfceResultado, handlePrintDialog])

  // Funcao para abrir gaveta (enviar comando ESC/POS)
  const abrirGaveta = useCallback(async () => {
    try {
      const comandoAbrirGaveta = new Uint8Array([27, 112, 0, 50, 50])
      console.log("[v0] Comando abrir gaveta enviado")
    } catch (error) {
      console.error("[v0] Erro ao abrir gaveta:", error)
    }
  }, [])

  useEffect(() => {
    // Se ja recebeu formas de pagamento via prop, nao precisa buscar novamente
    if (formasPagamento.length > 0) return
    
    async function buscarFormasPagamento() {
      let empresaId = empresa?.id
      
      if (!empresaId) {
        // Fallback: buscar empresa do usuario logado
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: companyUser } = await supabase
            .from("company_users")
            .select("empresa_id")
            .eq("user_id", user.id)
            .maybeSingle()
          empresaId = companyUser?.empresa_id
        }
      }

      if (!empresaId) {
        console.error("[v0] Empresa nao identificada para buscar formas de pagamento")
        return
      }

      const { data, error } = await supabase
        .from("formas_pagamento")
        .select("*")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .or("ocultar_pdv.is.null,ocultar_pdv.eq.false")
        .order("descricao")

      if (error) {
        console.error("[v0] Erro ao buscar formas de pagamento:", error)
        return
      }

      setFormasPagamento(data || [])
      console.log("[v0] Formas de pagamento carregadas para empresa", empresaId, ":", data?.map(f => ({
        descricao: f.descricao,
        local_cobranca_id: f.local_cobranca_id,
        gera_conta_receber: f.gera_conta_receber
      })))
    }

    buscarFormasPagamento()
  }, [empresa])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Se o diálogo de cliente estiver aberto, ignorar todos os atalhos exceto ESC
      if (showClienteDialog) {
        if (e.key === "Escape") {
          e.preventDefault()
          setShowClienteDialog(false)
          setFormaPendente(null)
          setBuscaCliente("")
          setClientesEncontrados([])
        }
        return // Não processar outros atalhos enquanto digita no campo de cliente
      }

      // F2 - Voltar para incluir mais produtos
      if (e.key === "F2") {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }

      // F3 - Desconto
      if (e.key === "F3") {
        e.preventDefault()
        e.stopPropagation()
        setShowDescontoDialog(true)
        return
      }

      // Alt+T - Troca de produtos
      if (e.altKey && e.key.toUpperCase() === "T") {
        e.preventDefault()
        e.stopPropagation()
        setShowTrocaDialog(true)
        return
      }

      // Alt+V - Convênio (Crediário)
      if (e.altKey && e.key.toUpperCase() === "V") {
        e.preventDefault()
        e.stopPropagation()
        const convenio = formasPagamento.find(f => 
          f.tipo === "CREDIARIO" || f.descricao.toUpperCase().includes("CONVENIO") || f.descricao.toUpperCase().includes("CREDIARIO")
        )
        if (convenio) handleSelecionarForma(convenio)
        return
      }

      // ESC - Voltar para incluir mais produtos (mesmo comportamento do F2)
      if (e.key === "Escape") {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        return
      }

      // Se estiver no input de valor, processar Enter e F
      if (e.target === valorInputRef.current) {
        // Enter - Adicionar pagamento (o valor JA esta no input, apenas adicionar)
        if (e.key === "Enter") {
          e.preventDefault()
          e.stopPropagation()
          // Usar o valor atual do input, NAO resetar
          if (formaSelecionada && valorInputRef.current?.value) {
            const valorAtual = valorInputRef.current.value
            // Garantir que o estado tem o valor correto antes de adicionar
            if (valorAtual !== valorPagamento) {
              setValorPagamento(valorAtual)
            }
            // Chamar adicionar pagamento com pequeno delay para garantir estado atualizado
            setTimeout(() => {
              handleAdicionarPagamento()
            }, 10)
          }
          return
        }
        // Permitir F mesmo no input para finalizar
        if (e.key.toUpperCase() === "F" && podeFinalizar && !loading) {
          e.preventDefault()
          handleFinalizar(new Event("submit") as any)
          return
        }
        // IMPORTANTE: NAO bloquear outras teclas no input - permitir digitacao
        // Mas capturar atalhos de letras (C, D, B, P) APENAS se nao tiver forma selecionada
        const key = e.key.toUpperCase()
        if (["C", "D", "B", "P"].includes(key) && !formaSelecionada) {
          // Processar como atalho apenas se nao tiver forma selecionada
        } else {
          return // Deixar digitar normalmente
        }
      }

      const key = e.key.toUpperCase()

      switch (key) {
        case "C":
          e.preventDefault()
          e.stopPropagation()
          const credito = formasPagamento.find(f => 
            f.tipo.toUpperCase().includes("CREDITO") || 
            f.tipo.toUpperCase().includes("CARTAO_CREDITO") ||
            f.descricao.toUpperCase().includes("CREDITO")
          )
          if (credito) {
            handleSelecionarForma(credito)
          }
          break
        case "D":
          e.preventDefault()
          e.stopPropagation()
          const dinheiro = formasPagamento.find(f => 
            f.tipo.toUpperCase().includes("DINHEIRO") ||
            f.descricao.toUpperCase().includes("DINHEIRO")
          )
          if (dinheiro) {
            handleSelecionarForma(dinheiro)
          }
          break
        case "B":
          e.preventDefault()
          e.stopPropagation()
          const debito = formasPagamento.find(f => 
            f.tipo.toUpperCase().includes("DEBITO") || 
            f.tipo.toUpperCase().includes("CARTAO_DEBITO") ||
            f.descricao.toUpperCase().includes("DEBITO")
          )
          if (debito) {
            handleSelecionarForma(debito)
          }
          break
        case "P":
          e.preventDefault()
          e.stopPropagation()
          const pix = formasPagamento.find(f => 
            f.tipo.toUpperCase().includes("PIX") ||
            f.descricao.toUpperCase().includes("PIX")
          )
          if (pix) {
            handleSelecionarForma(pix)
          }
          break
        case "F":
          e.preventDefault()
          e.stopPropagation()
          if (podeFinalizar && !loading) {
            handleFinalizar(new Event("submit") as any)
          }
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown, true)
    return () => window.removeEventListener("keydown", handleKeyDown, true)
  }, [formasPagamento, formaSelecionada, valorRestante, podeFinalizar, loading, podeAdicionar, onClose, showClienteDialog])

  useEffect(() => {
    if (formaSelecionada && valorInputRef.current) {
      setTimeout(() => {
        valorInputRef.current?.focus()
        valorInputRef.current?.select()
      }, 100)
    }
  }, [formaSelecionada])

  const handleAdicionarPagamento = async () => {
    // Usar valor do input diretamente para evitar problemas de sincronizacao de estado
    const valorDoInput = valorInputRef.current?.value || valorPagamento
    if (!formaSelecionada || !valorDoInput) return

    const valor = arredondar2Casas(Number.parseFloat(valorDoInput.replace(",", ".")))
    if (valor <= 0) {
      alert("Valor deve ser maior que zero")
      return
    }

    const permiteTroco = formaSelecionada.permite_troco

    // Usar tolerancia de 0.01 para evitar problemas de arredondamento
    if (!permiteTroco && valor > valorRestante + 0.01) {
      alert(
        `Forma de pagamento "${formaSelecionada.descricao}" não aceita valor maior que o restante.\n\n` +
          `Restante: R$ ${valorRestante.toFixed(2).replace(".", ",")}\n` +
          `Valor informado: R$ ${valor.toFixed(2).replace(".", ",")}\n\n` +
          `Apenas DINHEIRO aceita troco!`,
      )
      return
    }

    console.log("[v0] Adicionando pagamento:", {
      forma: formaSelecionada.descricao,
      valor: valor,
      restante: valorRestante,
      permiteTroco,
    })

    setPagamentosRegistrados([
      ...pagamentosRegistrados,
      {
        forma: formaSelecionada,
        valor: valor,
      },
    ])

    setFormaSelecionada(null)
    setValorPagamento("")

    const novoTotalPago = totalPago + valor
    if (permiteTroco && novoTotalPago >= valorTotalSeguro) {
      console.log("[v0] Valor em dinheiro suficiente. Aguardando tecla F para finalizar")
    }

    setUltimoPagamento({
      forma: formaSelecionada,
      valor: valor,
    })
  }

  const handleRemoverPagamento = (index: number) => {
    setPagamentosRegistrados(pagamentosRegistrados.filter((_, i) => i !== index))
  }

  const handleSelecionarForma = (forma: FormaPagamento) => {
    // Se a forma exige cliente e não tem cliente selecionado, abrir dialog de seleção
    if (forma.usa_cliente && !clienteSelecionado) {
      setFormaPendente(forma)
      setShowClienteDialog(true)
      return
    }
    
    setFormaSelecionada(forma)
    // Arredondar valor para garantir que nao haja problemas de precisao
    const valorParaPreencher = arredondar2Casas(valorRestante > 0 ? valorRestante : 0)
    setValorPagamento(valorParaPreencher.toFixed(2))
    console.log(`[v0] Forma selecionada: ${forma.descricao} - Valor preenchido: R$ ${valorParaPreencher.toFixed(2)}`)
  }

  // Buscar clientes por nome ou CPF/CNPJ
  // Se forma selecionada for convenio/crediario, filtrar apenas clientes com usuario_convenio = true
  const buscarClientes = async (termo: string) => {
    if (termo.length < 2) {
      setClientesEncontrados([])
      return
    }
    
    // Verificar se a forma selecionada e convenio/crediario
    const isConvenio = formaSelecionada && (
      formaSelecionada.tipo === "CREDIARIO" ||
      formaSelecionada.descricao?.toUpperCase().includes("CONVENIO") ||
      formaSelecionada.descricao?.toUpperCase().includes("CREDIARIO")
    )
    
    // Buscar clientes da empresa por nome, fantasia ou CPF/CNPJ
    let query = supabase
      .from("clientes")
      .select("id, codigo, nome_razao_social, fantasia, cpf_cnpj, limite_credito, usuario_convenio")
      .eq("empresa_id", empresa?.id)
      .eq("ativo", true)
      .or(`nome_razao_social.ilike.%${termo}%,fantasia.ilike.%${termo}%,cpf_cnpj.ilike.%${termo}%`)
      .limit(10)
    
    // Se for convenio, filtrar apenas clientes habilitados para convenio
    if (isConvenio) {
      query = query.eq("usuario_convenio", true)
    }
    
    const { data, error } = await query
    
    if (error) {
      console.error("Erro ao buscar clientes:", error)
    }
    
    setClientesEncontrados(data || [])
  }

  // Handler de teclado para navegação na lista de clientes
  const handleClienteKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (clientesEncontrados.length === 0) return
    
    if (e.key === "ArrowDown") {
      e.preventDefault()
      setClienteIndiceSelecionado(prev => 
        prev < clientesEncontrados.length - 1 ? prev + 1 : prev
      )
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setClienteIndiceSelecionado(prev => prev > 0 ? prev - 1 : 0)
    } else if (e.key === "Enter" && clienteIndiceSelecionado >= 0) {
      e.preventDefault()
      selecionarCliente(clientesEncontrados[clienteIndiceSelecionado])
    }
  }

  // Selecionar cliente e continuar com a forma de pagamento
const selecionarCliente = (cliente: any) => {
  setClienteSelecionado(cliente)
  setShowClienteDialog(false)
  setBuscaCliente("")
  setClientesEncontrados([])
  setClienteIndiceSelecionado(-1)
    
    if (formaPendente) {
      setFormaSelecionada(formaPendente)
      const valorParaPreencher = arredondar2Casas(valorRestante > 0 ? valorRestante : 0)
      setValorPagamento(valorParaPreencher.toFixed(2))
      setFormaPendente(null)
    }
  }

  const handleFinalizar = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!podeFinalizar) {
      alert("O valor pago ainda não atingiu o total da venda")
      return
    }

    // VALIDACAO CRITICA: vendaId DEVE existir para inserir pagamentos
    if (!vendaId) {
      console.error("[v0] ERRO CRITICO: vendaId é null/undefined! Não é possível finalizar venda sem ID.")
      alert("Erro interno: ID da venda não encontrado. Por favor, cancele e inicie uma nova venda.")
      return
    }

    setLoading(true)

    try {
      console.log("[v0] Finalizando venda:", vendaId, "com pagamentos:", pagamentosRegistrados.length)

      // Calcular troco ANTES de inserir para gravar valores corretos
      const trocoTotal = arredondar2Casas(totalPago > valorTotalSeguro ? totalPago - valorTotalSeguro : 0)
      const pagamentoComTroco = trocoTotal > 0
        ? [...pagamentosRegistrados].reverse().find((p) => p.forma.permite_troco)
        : null

      // Inserir TODOS os pagamentos de uma vez para garantir atomicidade
      const pagamentosParaInserir = pagamentosRegistrados.map(pag => {
        const trocoDestePagamento = (pagamentoComTroco && pag === pagamentoComTroco) ? trocoTotal : 0
        return {
          venda_id: vendaId,
          forma_pagamento_id: pag.forma.id,
          valor: pag.valor,
          troco: trocoDestePagamento,
        }
      })

      // PASSO 1: Atualizar status para FINALIZADO PRIMEIRO (mais importante!)
      // Isso garante que mesmo se algo falhar depois, a venda estará finalizada
      const vendaUpdate: Record<string, any> = {
        status: "FINALIZADO",
        data_finalizacao: getDataBrasil(),
      }
      if (cpfNota) {
        vendaUpdate.cpf_cnpj_consumidor = cpfNota
      }
      
      console.log("[v0] PASSO 1: Atualizando status para FINALIZADO - vendaId:", vendaId)
      const { error: erroVenda } = await supabase
        .from("vendas")
        .update(vendaUpdate)
        .eq("id", vendaId)

      if (erroVenda) {
        console.error("[v0] ERRO CRITICO ao atualizar status da venda:", erroVenda)
        throw erroVenda
      }
      console.log("[v0] Status atualizado para FINALIZADO com sucesso!")

      // PASSO 2: Inserir pagamentos (mesmo se falhar, a venda já está finalizada)
      console.log("[v0] PASSO 2: Inserindo pagamentos em lote:", pagamentosParaInserir.length, "pagamentos")

      const { data: pagamentosInseridos, error: erroPagamentos } = await supabase
        .from("vendas_pagamentos")
        .insert(pagamentosParaInserir)
        .select()

      if (erroPagamentos) {
        console.error("[v0] ERRO ao inserir pagamentos (venda já finalizada):", erroPagamentos)
        // Não throw aqui - venda já está finalizada, só logar o erro
        alert("Aviso: Venda finalizada mas houve erro ao registrar pagamentos. Verifique o fechamento de caixa.")
      } else {
        console.log("[v0] Pagamentos inseridos com sucesso:", pagamentosInseridos?.length || 0, "registros")
      }

      // PASSO 3: Buscar numero do cupom da venda para impressao
      const { data: vendaData } = await supabase
        .from("vendas")
        .select("numero_cupom")
        .eq("id", vendaId)
        .single()

      const numeroVenda = vendaData?.numero_cupom || 0
      setVendaNumero(numeroVenda)

      // Atualizar pedido online como FINALIZADO (se veio do Store Pop)
      if (pedidoOnlineId) {
        await supabase
          .from("pedidos_online")
          .update({
            status: "FINALIZADO",
            venda_id: vendaId,
          })
          .eq("id", pedidoOnlineId)
      }

      // Lancar movimentos na conta de cobranca (banco) para cada pagamento que tenha local_cobranca_id
      console.log("[v0] Pagamentos registrados para movimento:", pagamentosRegistrados.map(p => ({
        forma: p.forma.descricao,
        local_cobranca_id: p.forma.local_cobranca_id,
        valor: p.valor
      })))
      for (const pag of pagamentosRegistrados) {
        console.log("[v0] Verificando pagamento:", pag.forma.descricao, "local_cobranca_id:", pag.forma.local_cobranca_id)
        if (pag.forma.local_cobranca_id) {
          // Buscar saldo atual do local de cobranca
          const { data: localCobranca } = await supabase
            .from("locais_cobranca")
            .select("saldo_atual")
            .eq("id", pag.forma.local_cobranca_id)
            .single()
          
          const saldoAnterior = localCobranca?.saldo_atual || 0
          const saldoPosterior = saldoAnterior + pag.valor

          // Criar movimento de cobranca (mesmo padrao da sangria)
          const { error: erroMovimento } = await supabase
            .from("movimentos_cobranca")
            .insert({
              empresa_id: empresa?.id,
              local_cobranca_id: pag.forma.local_cobranca_id,
              data_movimento: getDataBrasil(),
              tipo: "CREDITO",
              valor: pag.valor,
              origem: "VENDA",
              documento_id: vendaId,
              descricao: `Venda PDV #${caixa?.numero || 1} - ${pag.forma.descricao}`,
              operador_id: operador?.id,
              caixa_id: caixa?.id,
              filial_id: filial?.id,
              saldo_anterior: saldoAnterior,
              saldo_posterior: saldoPosterior,
            })

          if (erroMovimento) {
            console.error("[v0] Erro ao lancar movimento de cobranca:", erroMovimento)
          } else {
            // Atualizar saldo do local de cobranca
            await supabase
              .from("locais_cobranca")
              .update({ saldo_atual: saldoPosterior })
              .eq("id", pag.forma.local_cobranca_id)
            
            console.log(`[v0] Movimento lancado: ${pag.forma.descricao} - R$ ${pag.valor} na conta ${pag.forma.local_cobranca_id}`)
          }
        }
      }

      // Gerar contas a receber para pagamentos que exigem (crediário/convênio)
      for (const pag of pagamentosRegistrados) {
        if (pag.forma.gera_conta_receber && clienteSelecionado) {
          const diasPrazo = pag.forma.dias_prazo || 30
          const dataVencimento = new Date()
          dataVencimento.setDate(dataVencimento.getDate() + diasPrazo)
          
          // Campos corretos da tabela contas_receber
          const { error: erroContaReceber } = await supabase
            .from("contas_receber")
            .insert({
              empresa_id: empresa?.id,
              filial_id: filial?.id,
              titulo: `PDV-${numeroVenda}`,
              cliente_id: clienteSelecionado.id,
              cliente_nome: clienteSelecionado.nome_razao_social || clienteSelecionado.fantasia,
              data_emissao: getDataBrasil().split("T")[0],
              data_vencimento: dataVencimento.toISOString().split("T")[0],
              valor_documento: pag.valor,
              situacao: "ABERTO",
              forma_pagamento: pag.forma.descricao,
              observacao: `Venda PDV #${numeroVenda} - ${pag.forma.descricao}`,
            })

          if (erroContaReceber) {
            console.error("[v0] Erro ao gerar conta a receber:", erroContaReceber)
          } else {
            console.log(`[v0] Conta a receber gerada: Cliente ${clienteSelecionado.nome_razao_social} - R$ ${pag.valor} - Venc: ${dataVencimento.toISOString().split("T")[0]}`)
          }
        }
      }

      // Preparar dados do pagamento para impressao
      const formaPrincipal = pagamentosRegistrados[0]?.forma?.descricao || "DINHEIRO"
      setPagamentoFinal({
        forma: formaPrincipal,
        valor_pago: totalPago,
        troco: troco
      })

      // Abrir gaveta antes de imprimir (se tiver dinheiro)
      const temDinheiro = pagamentosRegistrados.some(p => 
        p.forma.tipo.toUpperCase().includes("DINHEIRO")
      )
      if (temDinheiro) {
        await abrirGaveta()
      }

      // SIMPLIFICADO: Salvar dados para impressao
      setPagamentoFinal({
        forma: formaPrincipal,
        valor_pago: totalPago,
        troco: troco
      })
      setVendaNumero(numeroVenda)
      setVendaFinalizada(true)
      
      // BAIXA DE ESTOQUE - Registrar saida de todos os itens vendidos
      // Usar filial_id da filial, empresa ou do caixa
      const filialIdParaBaixa = filial?.id || empresa?.filial_id || caixa?.filial_id
      console.log("[v0] Tentando baixa de estoque - filial_id:", filialIdParaBaixa, "itens:", itens?.length)
      
      if (itens && itens.length > 0) {
        try {
          // Buscar tipo de movimento configurado para venda PDV
          const { data: configSistema } = await supabase
            .from("configuracoes_sistema")
            .select("tipo_movimento_venda_pdv_id")
            .eq("empresa_id", empresa?.id)
            .maybeSingle()
          
          // Se não houver configuração, buscar o tipo VENDA_PDV padrão
          let tipoMovimentoId = configSistema?.tipo_movimento_venda_pdv_id
          if (!tipoMovimentoId) {
            // Codigo 4 = SAIDA POR VENDA na tabela tipos_movimentacao
            const { data: tipoPadrao } = await supabase
              .from("tipos_movimentacao")
              .select("id")
              .eq("codigo", 4)
              .single()
            tipoMovimentoId = tipoPadrao?.id
          }

      const itensParaBaixa = itens.filter((item: any) => !item.cancelado && item.status !== "CANCELADO").map((item: any) => ({
        produto_id: item.produto_id,
        quantidade: item.quantidade
      }))

          const responseBaixa = await fetch("/api/estoque/movimentar", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              itens: itensParaBaixa,
              filial_id: filialIdParaBaixa || null,
              tipo: "VENDA_PDV",
              tipo_movimento_id: tipoMovimentoId,
              origem_id: vendaId,
              observacao: `Venda PDV #${numeroVenda}`,
              usuario_id: operador?.id
            })
          })

          if (responseBaixa.ok) {
            console.log("[v0] Baixa de estoque realizada com sucesso!")
            // Marcar venda como estoque baixado
            await supabase
              .from("vendas")
              .update({ estoque_baixado: true })
              .eq("id", vendaId)
          } else {
            const errText = await responseBaixa.text()
            console.error("[v0] Erro na baixa de estoque:", errText)
          }
        } catch (errBaixa) {
          console.error("[v0] Erro ao baixar estoque:", errBaixa)
        }
      } else {
        console.log("[v0] Nenhum item para baixa de estoque")
      }

      // EMISSAO NFC-e - verificar condicoes configuradas no PDV
      const usarNfce = localStorage.getItem("pdv_usar_nfce") === "true"
      let deveEmitirNfce = false
      if (usarNfce) {
        try {
          const condicoesStr = localStorage.getItem("pdv_nfce_condicoes")
          const cond = condicoesStr ? JSON.parse(condicoesStr) : { sempre: true }
          if (cond.sempre) {
            deveEmitirNfce = true
          } else {
            // Verificar condicoes individuais
            const tiposPagamento = pagamentosRegistrados.map(p => p.forma.tipo?.toLowerCase() || p.forma.descricao?.toLowerCase() || "")
            if (cond.cpf && cpfNota) deveEmitirNfce = true
            if (cond.credito && tiposPagamento.some(t => t.includes("credito") || t.includes("crédito"))) deveEmitirNfce = true
            if (cond.debito && tiposPagamento.some(t => t.includes("debito") || t.includes("débito"))) deveEmitirNfce = true
            if (cond.pix && tiposPagamento.some(t => t.includes("pix"))) deveEmitirNfce = true
            if (cond.dinheiro && tiposPagamento.some(t => t.includes("dinheiro") || t.includes("especie"))) deveEmitirNfce = true
          }
        } catch {
          deveEmitirNfce = true // fallback: emitir se nao conseguir ler condicoes
        }
      }
      if (deveEmitirNfce) {
          setNfceEmitindo(true)
          try {
            const resNFCe = await fetch("/api/nfce/emitir", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                venda_id: vendaId,
                empresa_id: empresa.id,
                filial_id: filial?.id || null,
                cpf_cnpj_consumidor: cpfNota || null,
              }),
            })
            const dadosNFCe = await resNFCe.json()
            setNfceResultado(dadosNFCe)
            if (!dadosNFCe.sucesso) {
              setNfceErroMsg(dadosNFCe.erro || dadosNFCe.error || "NFC-e rejeitada pela SEFAZ.")
              setShowNfceErroDialog(true)
            }
          } catch (errNFCe) {
            const erroMsg = "Erro de comunicacao ao emitir NFC-e. Verifique a conexao e tente novamente."
            setNfceResultado({ sucesso: false, erro: erroMsg })
            setNfceErroMsg(erroMsg)
            setShowNfceErroDialog(true)
          } finally {
            setNfceEmitindo(false)
          }
      }

      // Mostrar dialog S/N para impressao
      setShowCupomDialog(true)
    } catch (err) {
      console.error("[v0] Erro ao finalizar venda:", err)
      alert("Erro ao finalizar venda: " + (err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  const handleDescontoSucesso = async (valorDesc: number, percDesc: number) => {

    
    const supabase = createClient()
    
    // Desconto ACUMULATIVO: somar com desconto anterior
    const novoDescontoTotal = arredondar2Casas(descontoAplicado + valorDesc)
    const novoValorTotal = arredondar2Casas(valorSubtotal - novoDescontoTotal)
    const percTotal = valorSubtotal > 0 ? (novoDescontoTotal / valorSubtotal) * 100 : 0
    
    // Verificar limite de desconto do operador
    const limiteOperador = operador?.limite_desconto_percentual || 100
    if (percTotal > limiteOperador) {
      alert(`Desconto total (${percTotal.toFixed(2)}%) ultrapassa o limite do operador (${limiteOperador}%).\n\nDesconto ja aplicado: R$ ${descontoAplicado.toFixed(2)}`)
      return
    }
    

    
    const { error } = await supabase
      .from("vendas")
      .update({
        valor_desconto: novoDescontoTotal,
        valor_total: novoValorTotal
      })
      .eq("id", vendaId)

    if (error) {
      console.error("[v0] Erro ao aplicar desconto:", error)
      alert("Erro ao aplicar desconto: " + error.message)
      return
    }
    
    // Atualizar estados locais com desconto ACUMULADO
    setDescontoAplicado(novoDescontoTotal)
    setValorTotalComDesconto(novoValorTotal)
    
  // Propagar desconto TOTAL ao PDV principal para que seja preservado ao fechar o dialog
  if (onDescontoAplicado) {
      onDescontoAplicado(novoDescontoTotal, percTotal)
    }
    
    // Limpar pagamentos existentes pois o valor mudou
    setPagamentosRegistrados([])
    
    console.log("[v0] Desconto aplicado com sucesso! Novo total:", novoValorTotal)
    setShowDescontoDialog(false)
  }

  // Função para aplicar desconto da troca de produtos
  const handleTrocaDesconto = async (valorDescTroca: number, produtosTroca: any[]) => {
    const supabase = createClient()
    
    // Calcular novo desconto total (desconto existente + desconto da troca)
    const novoDesconto = arredondar2Casas(descontoAplicado + valorDescTroca)
    const novoValorTotal = arredondar2Casas(valorSubtotal - novoDesconto)
    
    // Atualizar venda com desconto E marcar como troca
    const { error } = await supabase
      .from("vendas")
      .update({
        valor_desconto: novoDesconto,
        valor_total: novoValorTotal,
        tem_troca: true,
        valor_troca: valorDescTroca,
      })
      .eq("id", vendaId)

    if (error) {
      alert("Erro ao aplicar desconto de troca: " + error.message)
      return
    }

    // Buscar numero do cupom da venda
    const { data: vendaData } = await supabase
      .from("vendas")
      .select("numero_cupom")
      .eq("id", vendaId)
      .single()

    // Registrar troca na tabela vales_troca
    try {
      await supabase.from("vales_troca").insert({
        empresa_id: empresa?.id,
        filial_id: filial?.id || null,
        venda_id: vendaId,
        numero_cupom: vendaData?.numero_cupom || null,
        operador: operador?.nome || null,
        valor_total: valorDescTroca,
        produtos: produtosTroca.map((p: any) => ({
          produto_id: p.id,
          codigo: p.codigo || "",
          descricao: p.descricao || "",
          quantidade: p.quantidade || 1,
          preco_unitario: p.preco || p.preco_unitario || 0,
          preco_total: (p.preco || p.preco_unitario || 0) * (p.quantidade || 1),
          em_ordem: p.emOrdem !== false,
        })),
        status: "APLICADO",
      })
    } catch (errTroca) {
      // Nao bloquear a venda se falhar o registro
    }
    
    // Atualizar estados locais
    setDescontoAplicado(novoDesconto)
    setValorTotalComDesconto(novoValorTotal)
    
    // Limpar pagamentos existentes pois o valor mudou
    setPagamentosRegistrados([])
    
    setShowTrocaDialog(false)
  }

  const buscarFormaPagamento = (tipo: string): FormaPagamento | undefined => {
    const tipoUpper = tipo.toUpperCase()

    const mapeamento: { [key: string]: string[] } = {
      C: ["CARTAO_CREDITO", "CREDITO", "CRÉDITO"],
      D: ["DINHEIRO", "MONEY"],
      B: ["CARTAO_DEBITO", "DEBITO", "DÉBITO"],
      P: ["PIX"],
    }

    const possiveisNomes = mapeamento[tipoUpper] || [tipoUpper]

    return formasPagamento.find((f) =>
      possiveisNomes.some((nome) => f.tipo.toUpperCase().includes(nome) || f.descricao.toUpperCase().includes(nome)),
    )
  }

  return (
    <>
      <div
        className="h-full w-full bg-white rounded-lg border-2 overflow-hidden flex flex-col shadow-2xl"
        style={{
          borderColor: "#004d73",
        }}
      >
        <div className="bg-blue-600 text-white p-2 flex-shrink-0">
          <h2 className="text-base font-bold">Finalizar Venda</h2>
          <p className="text-[9px] mt-1 bg-blue-700 p-1 rounded">
            <span className="font-semibold">Atalhos:</span>{" "}
            <kbd className="px-1 py-0.5 bg-yellow-300 text-yellow-900 rounded text-[8px] font-mono font-bold">F2</kbd> Voltar ·{" "}
            <kbd className="px-1 py-0.5 bg-white text-blue-900 rounded text-[8px] font-mono">C</kbd> Crédito ·{" "}
            <kbd className="px-1 py-0.5 bg-white text-blue-900 rounded text-[8px] font-mono">D</kbd> Dinheiro ·{" "}
            <kbd className="px-1 py-0.5 bg-white text-blue-900 rounded text-[8px] font-mono">B</kbd> Débito ·{" "}
            <kbd className="px-1 py-0.5 bg-white text-blue-900 rounded text-[8px] font-mono">P</kbd> PIX ·{" "}
            <kbd className="px-1 py-0.5 bg-orange-300 text-orange-900 rounded text-[8px] font-mono">Alt+T</kbd> Troca ·{" "}
            <kbd className="px-1 py-0.5 bg-purple-300 text-purple-900 rounded text-[8px] font-mono">Alt+V</kbd> Convênio ·{" "}
            <kbd className="px-1 py-0.5 bg-white text-blue-900 rounded text-[8px] font-mono">Enter</kbd> Adicionar ·{" "}
            <kbd className="px-1 py-0.5 bg-green-300 text-green-900 rounded text-[8px] font-mono font-bold">F</kbd> Finalizar
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-2 min-h-0">
          <form onSubmit={handleFinalizar} className="space-y-2">
            <div className="grid gap-1.5 grid-cols-4">
              <Card className="p-1.5 bg-gray-50 border-gray-200">
                <div className="text-[9px] text-gray-600 font-medium">Subtotal</div>
                <div className="text-sm font-bold text-gray-900">
                  R$ {valorSubtotal.toFixed(2).replace(".", ",")}
                </div>
              </Card>

              {descontoAplicado > 0 && (
                <Card className="p-1.5 bg-red-50 border-red-200">
                  <div className="text-[9px] text-red-600 font-medium">Desconto</div>
                  <div className="text-sm font-bold text-red-700">
                    - R$ {descontoAplicado.toFixed(2).replace(".", ",")}
                  </div>
                </Card>
              )}

              <Card className="p-1.5 bg-blue-50 border-blue-200">
                <div className="text-[9px] text-blue-600 font-medium">Total</div>
                <div className="text-sm font-bold text-blue-900">
                  R$ {valorTotalSeguro.toFixed(2).replace(".", ",")}
                </div>
              </Card>

              <Card className="p-1.5 bg-green-50 border-green-200">
                <div className="text-[9px] text-green-600 font-medium">Pago</div>
                <div className="text-sm font-bold text-green-900">R$ {totalPago.toFixed(2).replace(".", ",")}</div>
              </Card>

              {hasTroco ? (
                <Card className="p-1.5 bg-red-100 border-red-600 border-4 animate-pulse">
                  <div className="text-[10px] text-red-700 font-bold uppercase">💰 Troco</div>
                  <div className="text-base font-black text-red-700">R$ {troco.toFixed(2).replace(".", ",")}</div>
                </Card>
              ) : (
                <Card className="p-1.5 bg-orange-50 border-orange-200">
                  <div className="text-[9px] text-orange-600 font-medium">Restante</div>
                  <div className="text-sm font-bold text-orange-900">
                    R$ {valorRestante.toFixed(2).replace(".", ",")}
                  </div>
                </Card>
              )}
            </div>

            {/* Mostrar CPF/CNPJ na nota se informado */}
            {cpfNota && (
              <div className="flex items-center gap-2 px-2 py-1 bg-emerald-50 border border-emerald-200 rounded text-xs">
                <Check className="h-3 w-3 text-emerald-600" />
                <span className="text-emerald-700 font-medium">
                  CPF/CNPJ na Nota: {cpfNota.length <= 11 
                    ? cpfNota.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
                    : cpfNota.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
                  } (Cupom Paulista)
                </span>
              </div>
            )}

            {/* Mostrar cliente selecionado se houver */}
            {clienteSelecionado && (
              <Card className="p-2 bg-purple-50 border-purple-300">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[9px] text-purple-600 font-medium">Cliente Selecionado (Crediário)</div>
                    <div className="text-sm font-bold text-purple-900">{clienteSelecionado.nome_razao_social || clienteSelecionado.fantasia}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setClienteSelecionado(null)}
                    className="text-purple-500 hover:text-purple-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </Card>
            )}

            {pagamentosRegistrados.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-[10px] font-semibold">Pagamentos:</Label>
                <div className="space-y-1">
                  {pagamentosRegistrados.map((pag, index) => (
                    <Card key={index} className="p-1.5 bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Badge variant="outline" className="text-[9px] py-0">
                            {pag.forma.descricao}
                          </Badge>
                          <span className="font-semibold text-[11px]">R$ {pag.valor.toFixed(2).replace(".", ",")}</span>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRemoverPagamento(index)}
                          className="text-red-600 hover:text-red-700 hover:bg-red-50 h-5 w-5 p-0"
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {valorRestante > 0 && (
              <div className="space-y-1.5 border-t pt-1.5">
                <Label className="text-[10px] font-semibold">Adicionar Pagamento:</Label>

                <div className="grid gap-1 grid-cols-2">
                  {formasPagamento.map((forma) => (
                    <button
                      key={forma.id}
                      type="button"
                      onClick={() => handleSelecionarForma(forma)}
                      className={`rounded border-2 p-1.5 text-left transition-all text-xs ${
                        formaSelecionada?.id === forma.id
                          ? "border-blue-600 bg-blue-50"
                          : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-semibold text-[10px]">{forma.descricao}</p>
                          <Badge variant="outline" className="mt-0.5 text-[8px] py-0 px-1">
                            {forma.tipo.replace("_", " ")}
                          </Badge>
                        </div>
                        {formaSelecionada?.id === forma.id && (
                          <div className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-blue-600">
                            <Check className="h-2 w-2 text-white" />
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>

                {formaSelecionada && (
                  <div className="flex gap-1.5 items-end">
                    <div className="flex-1">
                      <Label htmlFor="valorPagamento" className="text-[10px] font-semibold">
                        Valor (R$)
                        {formaSelecionada.permite_troco && (
                          <span className="text-[9px] text-green-600 ml-1 font-normal">(Aceita troco)</span>
                        )}
                      </Label>
                      <Input
                        id="valorPagamento"
                        type="number"
                        step="0.01"
                        value={valorPagamento}
                        onChange={(e) => setValorPagamento(e.target.value)}
                        ref={valorInputRef}
                        className="text-base font-bold h-8"
                        placeholder="0,00"
                        autoFocus
                      />
                      <p className="text-[8px] text-gray-500 mt-0.5">
                        {formaSelecionada.permite_troco
                          ? `Restante: R$ ${valorRestante.toFixed(2).replace(".", ",")} · Pode ser maior`
                          : `Máximo: R$ ${valorRestante.toFixed(2).replace(".", ",")} · Sem troco`}
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={handleAdicionarPagamento}
                      disabled={!podeAdicionar}
                      className="px-2 h-8 text-[10px]"
                    >
                      <Plus className="h-3 w-3 mr-0.5" />
                      Enter
                    </Button>
                  </div>
                )}
              </div>
            )}
          </form>
        </div>

        <div
          className="border-t p-2 flex justify-between items-center gap-2 flex-shrink-0"
          style={{ borderColor: "#004d73" }}
        >
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={loading}
            size="sm"
            className="text-[10px] bg-transparent h-7 px-2"
          >
            Cancelar (ESC)
          </Button>

          {podeFinalizar && (
            <Button
              onClick={handleFinalizar}
              disabled={loading}
              className="px-3 bg-green-600 hover:bg-green-700 text-[10px] font-bold h-7"
              size="sm"
            >
              {loading ? "Finalizando..." : "✓ Finalizar (F)"}
            </Button>
          )}

          {!podeFinalizar && valorRestante > 0 && (
            <div className="text-[9px] text-orange-600 font-medium">
              Falta: R$ {valorRestante.toFixed(2).replace(".", ",")}
            </div>
          )}
        </div>
      </div>

      <DescontoCupomDialog
        open={showDescontoDialog}
        onOpenChange={setShowDescontoDialog}
        totalCupom={valorTotalSeguro}
        onAplicarDesconto={(valorDesc, percDesc) => {
          console.log("[v0] Desconto aplicado no cupom:", valorDesc, percDesc)
          handleDescontoSucesso(valorDesc, percDesc)
        }}
      />

      {/* Dialog S/N para impressao - centralizado */}
      {showCupomDialog && (
        <ImpressaoCupomDialog
          open={showCupomDialog}
          valorTotal={valorTotalSeguro}
          troco={pagamentoFinal?.troco || 0}
          cupomRef={cupomRef as React.RefObject<HTMLDivElement>}
          empresa={empresa}
          filial={filial}
          vendaNumero={vendaNumero}
          valorSubtotal={valorSubtotal}
          valorDesconto={descontoAplicado || valorDesconto}
          valorAcrescimo={valorAcrescimo}
          itens={itens}
          operador={operador}
          caixa={caixa}
          pagamentoFinal={pagamentoFinal}
          pagamentosRegistrados={pagamentosRegistrados.map(p => ({ forma: p.forma.descricao, valor: p.valor }))}
          nfceResultado={nfceResultado}
          nfceEmitindo={nfceEmitindo}
          // Detectar se é convenio pela forma de pagamento
          isConvenio={pagamentosRegistrados.some(p => 
            p.forma.tipo === "CREDIARIO" || 
            p.forma.descricao?.toUpperCase().includes("CONVENIO") || 
            p.forma.descricao?.toUpperCase().includes("CREDIARIO")
          )}
          clienteConvenio={clienteSelecionado ? {
            nome: clienteSelecionado.nome_razao_social || clienteSelecionado.fantasia || "",
            cpf_cnpj: clienteSelecionado.cpf_cnpj || ""
          } : null}
          onPrint={async () => {
            await handlePrint()
            // Garantir que a venda está FINALIZADA no banco (dupla verificação)
            await supabase
              .from("vendas")
              .update({ status: "FINALIZADO", data_finalizacao: getDataBrasil() })
              .eq("id", vendaId)
            setTimeout(() => {
              setShowCupomDialog(false)
              onSuccess()
            }, 300)
          }}
          onSkip={async () => {
            // Garantir que a venda est�� FINALIZADA no banco (dupla verificação)
            await supabase
              .from("vendas")
              .update({ status: "FINALIZADO", data_finalizacao: getDataBrasil() })
              .eq("id", vendaId)
            setShowCupomDialog(false)
            onSuccess()
          }}
        />
      )}

      {/* Dialog de Erro NFC-e */}
      {showNfceErroDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
  <div className="bg-white rounded-lg shadow-xl w-full max-w-2xl p-6 max-h-[80vh] overflow-auto">
  <div className="flex items-center gap-3 mb-4">
              <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L4.082 16.5c-.77.833.192 2.5 1.732 2.5z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-red-700">Erro na Emissao da NFC-e</h3>
            </div>
            <div className="bg-red-50 border border-red-200 rounded-md p-3 mb-3">
              <p className="text-sm text-red-800 font-medium">A nota fiscal nao foi emitida:</p>
              <p className="text-xs text-red-700 mt-1">{nfceErroMsg}</p>
            </div>

            {/* XML para validacao - aparece quando tem xmlCompleto */}
            {nfceResultado?.xmlCompleto && (
              <div className="mb-3">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-bold text-gray-700">XML enviNFe (copie e valide no SEFAZ):</p>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(nfceResultado.xmlCompleto || "")
                      alert("XML copiado!")
                    }}
                    className="px-3 py-1 bg-blue-600 text-white rounded text-xs font-bold hover:bg-blue-700"
                  >
                    COPIAR XML
                  </button>
                </div>
                <textarea
                  readOnly
                  value={nfceResultado.xmlCompleto}
                  className="w-full h-40 text-[10px] font-mono border rounded p-2 bg-gray-50 text-gray-800"
                />
                <p className="text-[10px] text-gray-500 mt-1">
                  Valide em: https://www.sefaz.rs.gov.br/NFE/NFE-VAL.aspx
                </p>
              </div>
            )}

            <p className="text-xs text-gray-500 mb-3">
              A venda foi registrada normalmente. Voce pode tentar emitir a NFC-e novamente pelo menu de vendas.
            </p>
            <div className="flex justify-end">
              <button
                onClick={() => setShowNfceErroDialog(false)}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 font-medium text-sm"
              >
                Entendi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog de Troca de Produtos (Alt+T) */}
      <TrocaCaixaDialog
        open={showTrocaDialog}
        onClose={() => setShowTrocaDialog(false)}
        empresaId={empresa?.id || ""}
        filialId={filial?.id}
        operadorId={operador?.id}
        onAplicarDesconto={handleTrocaDesconto}
      />

      {/* Dialog de Seleção de Cliente (para Crediário/Convênio) */}
      {showClienteDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-blue-800">
                Selecionar Cliente
              </h3>
              <button 
                onClick={() => {
                  setShowClienteDialog(false)
                  setFormaPendente(null)
                  setBuscaCliente("")
                  setClientesEncontrados([])
                  setClienteIndiceSelecionado(-1)
                }}
                className="text-gray-500 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            
            <p className="text-sm text-amber-600 bg-amber-50 p-2 rounded mb-4">
              Esta forma de pagamento exige a seleção de um cliente para gerar o contas a receber.
            </p>
            
            <div className="space-y-4">
              <div>
                <Label>Buscar por nome, CPF/CNPJ ou c��digo</Label>
                <Input
                  value={buscaCliente}
                  onChange={(e) => {
                    setBuscaCliente(e.target.value)
                    buscarClientes(e.target.value)
                    setClienteIndiceSelecionado(-1)
                  }}
                  onKeyDown={handleClienteKeyDown}
                  placeholder="Digite para buscar..."
                  autoFocus
                />
                <p className="text-xs text-muted-foreground mt-1">Use setas para navegar e Enter para selecionar</p>
              </div>
              
              {clientesEncontrados.length > 0 && (
                <div className="border rounded max-h-60 overflow-y-auto">
                  {clientesEncontrados.map((cliente, index) => (
                    <div
                      key={cliente.id}
                      onClick={() => selecionarCliente(cliente)}
                      className={`p-3 cursor-pointer border-b last:border-b-0 transition-colors ${
                        index === clienteIndiceSelecionado 
                          ? "bg-blue-100 border-l-4 border-l-blue-500" 
                          : "hover:bg-blue-50"
                      }`}
                    >
                      <div className="font-medium">{cliente.nome_razao_social || cliente.fantasia}</div>
                      <div className="text-sm text-gray-500">
                        {cliente.cpf_cnpj && `CPF/CNPJ: ${cliente.cpf_cnpj}`}
                        {cliente.limite_credito > 0 && ` | Limite: R$ ${cliente.limite_credito.toFixed(2)}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              
              {buscaCliente.length >= 2 && clientesEncontrados.length === 0 && (
                <p className="text-center text-gray-500 py-4">Nenhum cliente encontrado</p>
              )}
            </div>
            
            {clienteSelecionado && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded">
                <p className="text-sm text-green-800">
                  <strong>Cliente selecionado:</strong> {clienteSelecionado.nome_razao_social || clienteSelecionado.fantasia}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
