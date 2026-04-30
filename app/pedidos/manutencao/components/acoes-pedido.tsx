"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CheckCircle, XCircle, FileText, Copy, Download, Package, Lock, Unlock, AlertTriangle, RotateCcw, MessageSquare } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

interface Item {
  id: string
  codigo_produto: string
  descricao: string
  quantidade_pedido: number
  quantidade_entregue: number
  preco_unitario: number
  valor_total: number
}

interface Pedido {
  id: string
  codigo?: string
  cliente_id?: number
  empresa_id?: string
  filial_id?: string
  status?: string
  status_liberacao?: string
  status_entrega?: string
  status_financeiro?: string
  situacao?: string
  valor_liquido?: number
  prazo_pagamento?: string
}

interface AcoesPedidoProps {
  pedido: Pedido | null
  itens: Item[]
}

export function AcoesPedido({ pedido, itens }: AcoesPedidoProps) {
  const router = useRouter()
  const supabase = createClient()
  
  // Estados dos modais
  const [liberarOpen, setLiberarOpen] = useState(false)
  const [qtdEntregueOpen, setQtdEntregueOpen] = useState(false)
  const [cancelarOpen, setCancelarOpen] = useState(false)
  
  // Estados do modal Liberar
  const [usuario, setUsuario] = useState("")
  const [senha, setSenha] = useState("")
  const [motivoLiberacao, setMotivoLiberacao] = useState("")
  const [historicoTitulos, setHistoricoTitulos] = useState<any[]>([])
  const [maiorPedido, setMaiorPedido] = useState<number>(0)
  const [observacaoCliente, setObservacaoCliente] = useState("")
  const [loadingLiberar, setLoadingLiberar] = useState(false)
  const [semPermissao, setSemPermissao] = useState(false)
  
  // Estados do modal Qtd Entregue
  const [itensEntrega, setItensEntrega] = useState<{id: string, qtdEntregue: number}[]>([])
  const [todosEntregues, setTodosEntregues] = useState(false)
  const [loadingEntrega, setLoadingEntrega] = useState(false)
  const [modoConfirmar, setModoConfirmar] = useState(false) // controla se o botão é "Qtd Entregue" ou "Confirmar"
  
  // Lógica de habilitação dos botões baseada no status
  const pedidoFinalizado = pedido?.status === "FATURADO" || pedido?.status === "CANCELADO"
  const podeLiberar = pedido && pedido.status_liberacao !== "LIBERADO" && !pedidoFinalizado
  const podeQtdEntregue = pedido && pedido.status_liberacao === "LIBERADO" && pedido.status_entrega !== "CONFIRMADO" && !pedidoFinalizado
  const podeBaixarOuNF = pedido && pedido.status_entrega === "CONFIRMADO" && !pedidoFinalizado
  const podeCancelar = pedido && !pedidoFinalizado
  
  // Estado do modal Cancelar
  const [motivoCancelamento, setMotivoCancelamento] = useState("")
  const [loadingCancelar, setLoadingCancelar] = useState(false)
  
  // Estados para devolução de pedido
  const [motivoDevolucao, setMotivoDevolucao] = useState("")
  const [loadingDevolver, setLoadingDevolver] = useState(false)
  const [pedidoForaLimite, setPedidoForaLimite] = useState(false)
  const [mensagemRepresentante, setMensagemRepresentante] = useState("")
  const [condicaoFaturamento, setCondicaoFaturamento] = useState<any>(null)

  // Abrir modal Liberar
  const handleOpenLiberar = async () => {
    if (!pedido) return
    setLiberarOpen(true)
    setLoadingLiberar(true)
    setSemPermissao(false)
    
    try {
      // Buscar últimos 15 títulos do cliente
      const { data: titulos } = await supabase
        .from("contas_receber")
        .select("*")
        .eq("cliente_id", pedido.cliente_id)
        .order("data_vencimento", { ascending: false })
        .limit(15)
      
      setHistoricoTitulos(titulos || [])
      
      // Buscar maior pedido
      const { data: pedidos } = await supabase
        .from("pedidos_representantes")
        .select("valor_liquido")
        .eq("cliente_id", pedido.cliente_id)
        .order("valor_liquido", { ascending: false })
        .limit(1)
      
      setMaiorPedido(pedidos?.[0]?.valor_liquido || 0)
      
      // Buscar observação do cliente
      const { data: cliente } = await supabase
        .from("clientes")
        .select("observacoes")
        .eq("id", pedido.cliente_id)
        .single()
      
      setObservacaoCliente(cliente?.observacoes || "")
      
      // Buscar informações de crédito do pedido
      const { data: pedidoCompleto } = await supabase
        .from("pedidos_representantes")
        .select(`
          prazo_fora_limite,
          mensagem_representante,
          condicao_faturamento_id,
          condicoes_faturamento:condicao_faturamento_id(id, codigo, descricao, valor_minimo)
        `)
        .eq("id", pedido.id)
        .single()
      
      if (pedidoCompleto) {
        setPedidoForaLimite(pedidoCompleto.prazo_fora_limite || false)
        setMensagemRepresentante(pedidoCompleto.mensagem_representante || "")
        setCondicaoFaturamento(pedidoCompleto.condicoes_faturamento || null)
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
    }
    
    setLoadingLiberar(false)
  }

  // Validar usuário e liberar/bloquear
  const handleLiberar = async (acao: "liberar" | "bloquear") => {
    if (!usuario || !senha) {
      alert("Informe usuário e senha")
      return
    }
    
    setLoadingLiberar(true)
    
    try {
      // Buscar empresa_id do usuário logado
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) {
        alert("Usuário não autenticado")
        setLoadingLiberar(false)
        return
      }
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", authUser.id)
        .maybeSingle()
      
      if (!companyUser?.empresa_id) {
        alert("Empresa não encontrada")
        setLoadingLiberar(false)
        return
      }
      
      // Validar usuário via Server Action (com bcrypt)
      const { validarUsuarioLiberacao } = await import("../actions")
      const resultado = await validarUsuarioLiberacao(usuario, senha, companyUser.empresa_id)
      
      if (!resultado.success) {
        alert(resultado.error || "Usuário ou senha inválidos")
        setLoadingLiberar(false)
        return
      }
      
      // Atualizar status do pedido
      const novoStatus = acao === "liberar" ? "LIBERADO" : "BLOQUEADO"
      const { error: updateError } = await supabase
        .from("pedidos_representantes")
        .update({
          status_liberacao: novoStatus,
          data_liberacao: new Date().toISOString(),
          motivo_liberacao: motivoLiberacao,
        })
        .eq("id", pedido?.id)
      
      if (updateError) {
        console.error("[v0] Erro ao atualizar pedido:", updateError)
        alert("Erro ao atualizar pedido: " + updateError.message)
        setLoadingLiberar(false)
        return
      }
      
      // Atualizar observação do cliente se foi editada
      if (observacaoCliente) {
        await supabase
          .from("clientes")
          .update({ observacoes: observacaoCliente })
          .eq("id", pedido?.cliente_id)
      }
      
      setLiberarOpen(false)
      router.refresh()
    } catch (error) {
      console.error("Erro ao processar:", error)
      alert("Erro ao processar a operação")
    }
    
setLoadingLiberar(false)
  }
  
  // Função para devolver pedido ao representante
  const handleDevolver = async () => {
    if (!motivoDevolucao) {
      alert("Informe o motivo da devolução")
      return
    }
    if (!usuario || !senha) {
      alert("Informe usuário e senha")
      return
    }
    
    setLoadingDevolver(true)
    
    try {
      // Buscar empresa_id do usuário logado
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (!authUser) {
        alert("Usuário não autenticado")
        setLoadingDevolver(false)
        return
      }
      
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", authUser.id)
        .maybeSingle()
      
      if (!companyUser?.empresa_id) {
        alert("Empresa não encontrada")
        setLoadingDevolver(false)
        return
      }
      
      // Validar usuário via Server Action (com bcrypt)
      const { validarUsuarioLiberacao } = await import("../actions")
      const resultado = await validarUsuarioLiberacao(usuario, senha, companyUser.empresa_id)
      
      if (!resultado.success) {
        alert(resultado.error || "Usuário ou senha inválidos")
        setLoadingDevolver(false)
        return
      }
      
      // Buscar histórico atual de análise
      const { data: pedidoAtual } = await supabase
        .from("pedidos_representantes")
        .select("historico_analise")
        .eq("id", pedido?.id)
        .single()
      
      const historicoAtual = pedidoAtual?.historico_analise || []
      const novoHistorico = [
        ...historicoAtual,
        {
          data: new Date().toISOString(),
          usuario_id: authUser.id,
          usuario_nome: usuario,
          acao: "DEVOLVIDO",
          motivo: motivoDevolucao,
        }
      ]
      
      // Atualizar pedido como DEVOLVIDO
      const { error: updateError } = await supabase
        .from("pedidos_representantes")
        .update({
          status: "DEVOLVIDO",
          status_liberacao: "DEVOLVIDO",
          motivo_devolucao: motivoDevolucao,
          devolvido_em: new Date().toISOString(),
          devolvido_por: authUser.id,
          historico_analise: novoHistorico,
        })
        .eq("id", pedido?.id)
      
      if (updateError) {
        alert("Erro ao devolver pedido: " + updateError.message)
        setLoadingDevolver(false)
        return
      }
      
      alert("Pedido devolvido com sucesso!\n\nO representante será notificado para ajustar o pedido.")
      setLiberarOpen(false)
      router.refresh()
    } catch (error) {
      console.error("Erro ao devolver pedido:", error)
      alert("Erro ao processar a operação")
    }
    
    setLoadingDevolver(false)
  }
  
  // Abrir modal Qtd Entregue ou Confirmar
  const handleOpenQtdEntregue = () => {
    if (!pedido) return
    
    // Se já preencheu as quantidades e está em modo confirmar, processa a confirmação
    if (modoConfirmar) {
      handleConfirmarEntrega()
      return
    }
    
    setQtdEntregueOpen(true)
    setItensEntrega(itens.map(item => ({
      id: item.id,
      qtdEntregue: item.quantidade_entregue || item.quantidade_pedido
    })))
    setTodosEntregues(false)
  }
  
  // Confirmar quantidades entregues (muda status para CONFIRMADO)
  const handleConfirmarEntrega = async () => {
    if (!pedido) return
    setLoadingEntrega(true)
    
    try {
      // Atualizar status_entrega para CONFIRMADO
      const { error } = await supabase
        .from("pedidos_representantes")
        .update({
          status_entrega: "CONFIRMADO",
        })
        .eq("id", pedido.id)
      
      if (error) {
        alert("Erro ao confirmar entrega: " + error.message)
        setLoadingEntrega(false)
        return
      }
      
      setModoConfirmar(false)
      router.refresh()
    } catch (error) {
      console.error("Erro ao confirmar:", error)
      alert("Erro ao confirmar entrega")
    }
    
    setLoadingEntrega(false)
  }

  // Marcar todos como entregues
  const handleTodosEntregues = (checked: boolean) => {
    setTodosEntregues(checked)
    if (checked) {
      setItensEntrega(itens.map(item => ({
        id: item.id,
        qtdEntregue: item.quantidade_pedido
      })))
    } else {
      setItensEntrega(itens.map(item => ({
        id: item.id,
        qtdEntregue: 0
      })))
    }
  }

  // Atualizar quantidade de um item
  const handleQtdChange = (itemId: string, value: number) => {
    setItensEntrega(prev => 
      prev.map(item => 
        item.id === itemId ? { ...item, qtdEntregue: value } : item
      )
    )
  }

  // Processar entrega (salvar quantidades)
  const handleEntregar = async () => {
    if (!pedido) return
    setLoadingEntrega(true)
    
    try {
      // Atualizar quantidades entregues nos itens
      for (const item of itensEntrega) {
        await supabase
          .from("pedidos_representantes_itens")
          .update({ quantidade_entregue: item.qtdEntregue })
          .eq("id", item.id)
      }
      
      // Verificar se há itens faltando
      const itensFaltando = itens.filter(item => {
        const entregue = itensEntrega.find(e => e.id === item.id)?.qtdEntregue || 0
        return entregue < item.quantidade_pedido
      })
      
      if (itensFaltando.length > 0) {
        const gerarNovoPedido = window.confirm("Existem itens com quantidade menor que a pedida. Deseja gerar outro pedido com os itens faltantes?")
        
        if (gerarNovoPedido) {
          // Buscar dados do pedido original
          const { data: pedidoOriginal } = await supabase
            .from("pedidos_representantes")
            .select("*")
            .eq("id", pedido.id)
            .single()
          
          if (pedidoOriginal) {
            const { data: novoPedido } = await supabase
              .from("pedidos_representantes")
              .insert({
                ...pedidoOriginal,
                id: undefined,
                codigo: `PED${Date.now()}`,
                status: "APROVADO",
                status_liberacao: "BLOQUEADO",
                status_entrega: "PENDENTE",
                status_financeiro: "PENDENTE",
                pedido_origem_id: pedido.id,
                created_at: new Date().toISOString(),
              })
              .select()
              .single()
            
            if (novoPedido) {
              for (const item of itensFaltando) {
                const entregue = itensEntrega.find(e => e.id === item.id)?.qtdEntregue || 0
                const faltando = item.quantidade_pedido - entregue
                
                if (faltando > 0) {
                  const { data: itemOriginal } = await supabase
                    .from("pedidos_representantes_itens")
                    .select("*")
                    .eq("id", item.id)
                    .single()
                  
                  if (itemOriginal) {
                    await supabase
                      .from("pedidos_representantes_itens")
                      .insert({
                        ...itemOriginal,
                        id: undefined,
                        pedido_id: novoPedido.id,
                        quantidade: faltando,
                        valor_total: faltando * item.preco_unitario,
                        quantidade_entregue: 0,
                      })
                  }
                }
              }
              alert(`Novo pedido gerado: ${novoPedido.codigo}`)
            }
          }
        }
      }
      
      // Mudar para modo "Confirmar"
      setModoConfirmar(true)
      setQtdEntregueOpen(false)
      router.refresh()
    } catch (error) {
      console.error("Erro ao processar entrega:", error)
      alert("Erro ao processar entrega")
    }
    
    setLoadingEntrega(false)
  }

  // Baixar pedido (baixar estoque SEM nota fiscal - prefixo NP + gera financeiro se condição permitir)
  const handleBaixar = async () => {
    if (!pedido) return
    
    if (pedido.status_entrega !== "CONFIRMADO") {
      alert("O pedido precisa ter as quantidades confirmadas para ser baixado")
      return
    }
    
    const confirmar = window.confirm("Confirma a baixa do estoque SEM emissão de Nota Fiscal?\n\nOs itens serão deduzidos do estoque e aparecerão como 'NP' (Venda Balcão sem NF).")
    if (!confirmar) return
    
    try {
      // Buscar dados completos do pedido incluindo condição de pagamento
      const { data: pedidoData, error: pedidoError } = await supabase
        .from("pedidos_representantes")
        .select("*, clientes:cliente_id(nome_razao_social)")
        .eq("id", pedido.id)
        .single()
      
      if (pedidoError) {
        alert("Erro ao buscar dados do pedido: " + pedidoError.message)
        return
      }
      
      // Buscar itens do pedido para baixar estoque
      const { data: itensPedido, error: itensError } = await supabase
        .from("pedidos_representantes_itens")
        .select("produto_id, quantidade_entregue, quantidade")
        .eq("pedido_id", pedido.id)
      
      if (itensError) {
        alert("Erro ao buscar itens do pedido: " + itensError.message)
        return
      }
      
      // Gerar número NP (Nota Provisória/Sem Nota)
      const numeroNP = `NP${pedido.codigo?.replace("PED", "") || Date.now()}`
      
      // Baixar estoque de cada item
      if (itensPedido && itensPedido.length > 0) {
        for (const item of itensPedido) {
          const qtdBaixar = item.quantidade_entregue || item.quantidade || 0
          if (qtdBaixar > 0 && item.produto_id) {
            // Buscar estoque atual
            const { data: produto } = await supabase
              .from("produtos")
              .select("estoque_atual")
              .eq("id", item.produto_id)
              .single()
            
            if (produto) {
              const estoqueAnterior = produto.estoque_atual || 0
              const estoqueNovo = estoqueAnterior - qtdBaixar
              
              // Atualizar estoque
              await supabase
                .from("produtos")
                .update({ estoque_atual: estoqueNovo })
                .eq("id", item.produto_id)
              
              // Registrar movimentação de estoque
              await supabase
                .from("estoque_historico")
                .insert({
                  produto_id: item.produto_id,
                  tipo: "SAIDA",
                  quantidade: qtdBaixar,
                  saldo_anterior: estoqueAnterior,
                  saldo_posterior: estoqueNovo,
                  origem: "VENDA_BALCAO",
                  numero_documento: numeroNP,
                  observacao: `Venda Balcão - Pedido ${pedido.codigo} (Sem NF)`,
                  empresa_id: pedidoData?.empresa_id,
                  filial_id: pedidoData?.filial_id || null,
                })
            }
          }
        }
      }
      
      // Verificar se deve gerar financeiro (prazo > 0 dias)
      const prazoPagamento = pedidoData?.prazo_pagamento || 0
      const gerarFinanceiro = prazoPagamento > 0
      
      let parcelasGeradas = 0
      
      if (gerarFinanceiro && pedidoData) {
        // Calcular vencimento
        const dataVencimento = new Date()
        dataVencimento.setDate(dataVencimento.getDate() + prazoPagamento)
        
        // Criar registro no contas a receber usando campos corretos
        const { error: financeiroError } = await supabase
          .from("contas_receber")
          .insert({
            cliente_id: pedidoData.cliente_id,
            cliente_nome: pedidoData.clientes?.nome_razao_social || "Cliente",
            titulo: numeroNP,
            data_emissao: new Date().toISOString().split('T')[0],
            data_vencimento: dataVencimento.toISOString().split('T')[0],
            valor_documento: pedidoData.valor_liquido || pedidoData.valor_total || 0,
            situacao: "ABERTO",
            empresa_id: pedidoData.empresa_id,
            filial_id: pedidoData.filial_id || null,
            observacao: `Venda Balcão ${numeroNP} - Pedido ${pedido.codigo}`,
          })
        
        if (financeiroError) {
          console.error("[v0] Erro ao gerar financeiro:", financeiroError)
        } else {
          parcelasGeradas = 1
        }
      }
      
      // Atualizar pedido como FATURADO
      const { error: updateError } = await supabase
        .from("pedidos_representantes")
        .update({
          status: "FATURADO",
          status_financeiro: gerarFinanceiro ? "GERADO" : "NAO_APLICAVEL",
          numero_financeiro: numeroNP,
        })
        .eq("id", pedido.id)
      
      if (updateError) {
        alert("Erro ao atualizar pedido: " + updateError.message)
        return
      }
      
      const msgFinanceiro = gerarFinanceiro 
        ? `\nFinanceiro: ${parcelasGeradas} parcela(s) gerada(s) no Contas a Receber`
        : `\nFinanceiro: Não gerado (pagamento à vista)`
      
      alert(`Estoque baixado com sucesso!\n\nNúmero: ${numeroNP}${msgFinanceiro}`)
      router.refresh()
    } catch (error) {
      console.error("Erro ao baixar pedido:", error)
      alert("Erro ao baixar estoque: " + (error instanceof Error ? error.message : "Erro desconhecido"))
    }
  }

  // Gerar NF (baixar estoque + gerar financeiro COM nota fiscal - prefixo NF)
  const handleGerarNF = async () => {
    if (!pedido) return
    
    if (pedido.status_entrega !== "CONFIRMADO") {
      alert("O pedido precisa ter as quantidades confirmadas para gerar NF")
      return
    }
    
    const confirmar = window.confirm("Confirma a emissão de Nota Fiscal?\n\nOs itens serão deduzidos do estoque, o financeiro será gerado e aparecerão como 'NF'.")
    if (!confirmar) return
    
    try {
      // Buscar itens do pedido para baixar estoque
      const { data: itensPedido } = await supabase
        .from("pedidos_representantes_itens")
        .select("produto_id, quantidade_entregue")
        .eq("pedido_id", pedido.id)
      
      if (itensPedido) {
        // Baixar estoque de cada item
        for (const item of itensPedido) {
          if (item.quantidade_entregue > 0) {
            const { data: produto } = await supabase
              .from("produtos")
              .select("estoque_atual")
              .eq("id", item.produto_id)
              .single()
            
            if (produto) {
              await supabase
                .from("produtos")
                .update({ estoque_atual: (produto.estoque_atual || 0) - item.quantidade_entregue })
                .eq("id", item.produto_id)
              
              await supabase
                .from("estoque_historico")
                .insert({
                  produto_id: item.produto_id,
                  tipo: "SAIDA",
                  quantidade: item.quantidade_entregue,
                  saldo_anterior: produto.estoque_atual || 0,
                  saldo_posterior: (produto.estoque_atual || 0) - item.quantidade_entregue,
                  origem: "VENDA_NF",
                  numero_documento: `NF${pedido.codigo}`,
                  observacao: `Venda com Nota Fiscal - Pedido ${pedido.codigo}`,
                  empresa_id: pedido.empresa_id,
                  filial_id: pedido.filial_id || null,
                })
            }
          }
        }
      }
      
      // Gerar número da NF (simulado)
      const numeroNF = `NF${Date.now()}`
      
      // Buscar dados do pedido para gerar financeiro
      const { data: pedidoData } = await supabase
        .from("pedidos_representantes")
        .select("*, clientes:cliente_id(*)")
        .eq("id", pedido.id)
        .single()
      
      if (pedidoData) {
        // Calcular parcelas baseado no prazo_pagamento
        const prazo = pedidoData.prazo_pagamento || "30"
        const parcelas = prazo.split("/").map((p: string) => parseInt(p.trim())).filter((p: number) => !isNaN(p))
        const valorParcela = (pedidoData.valor_liquido || 0) / (parcelas.length || 1)
        
        // Criar parcelas no contas a receber
        for (let i = 0; i < (parcelas.length || 1); i++) {
          const diasVencimento = parcelas[i] || 30
          const dataVencimento = new Date()
          dataVencimento.setDate(dataVencimento.getDate() + diasVencimento)
          
          await supabase
            .from("contas_receber")
            .insert({
              cliente_id: pedidoData.cliente_id,
              pedido_id: pedido.id,
              numero_documento: `${numeroNF}-${i + 1}/${parcelas.length || 1}`,
              valor_original: valorParcela,
              valor_atual: valorParcela,
              data_emissao: new Date().toISOString(),
              data_vencimento: dataVencimento.toISOString(),
              status: "ABERTO",
              empresa_id: pedido.empresa_id,
              observacoes: `NF ${numeroNF} - Parcela ${i + 1}/${parcelas.length || 1}`,
            })
        }
      }
      
      // Atualizar pedido como FATURADO
      await supabase
        .from("pedidos_representantes")
        .update({
          status: "FINALIZADO",
          status_financeiro: "FATURADO",
          numero_nf: numeroNF,
        })
        .eq("id", pedido.id)
      
      alert(`Nota Fiscal emitida com sucesso!\nNúmero: ${numeroNF}\nFinanceiro gerado: 1 parcela(s)`)
      router.refresh()
    } catch (error) {
      console.error("Erro ao gerar NF:", error)
      alert("Erro ao gerar Nota Fiscal")
    }
  }

  // Cancelar pedido
  const handleCancelar = async () => {
    if (!pedido || !motivoCancelamento) {
      alert("Informe o motivo do cancelamento")
      return
    }
    
    setLoadingCancelar(true)
    
    try {
      const { error } = await supabase
        .from("pedidos_representantes")
        .update({
          status: "CANCELADO",
          motivo_cancelamento: motivoCancelamento,
          data_cancelamento: new Date().toISOString(),
        })
        .eq("id", pedido.id)
      
      if (error) {
        console.error("[v0] Erro ao cancelar pedido:", error)
        alert("Erro ao cancelar pedido: " + error.message)
        setLoadingCancelar(false)
        return
      }
      
      alert("Pedido cancelado com sucesso!")
      setCancelarOpen(false)
      setMotivoCancelamento("")
      router.refresh()
    } catch (error) {
      console.error("Erro ao cancelar:", error)
      alert("Erro ao cancelar pedido")
    }
    
    setLoadingCancelar(false)
  }

  // Repetir pedido
  const handleRepetir = async () => {
    if (!pedido) return
    
    const confirmar = window.confirm("Deseja repetir este pedido? Um novo pedido será criado bloqueado aguardando liberação.")
    if (!confirmar) return
    
    try {
      // Buscar pedido original
      const { data: pedidoOriginal } = await supabase
        .from("pedidos_representantes")
        .select("*")
        .eq("id", pedido.id)
        .single()
      
      if (pedidoOriginal) {
        // Criar novo pedido
        const { data: novoPedido } = await supabase
          .from("pedidos_representantes")
          .insert({
            ...pedidoOriginal,
            id: undefined,
            codigo: `PED${Date.now()}`,
            status: "APROVADO",
            status_liberacao: "BLOQUEADO",
            status_entrega: "PENDENTE",
            status_financeiro: "PENDENTE",
            data_pedido: new Date().toISOString(),
            pedido_origem_id: pedido.id,
            created_at: new Date().toISOString(),
          })
          .select()
          .single()
        
        if (novoPedido) {
          // Copiar itens
          const { data: itensOriginais } = await supabase
            .from("pedidos_representantes_itens")
            .select("*")
            .eq("pedido_id", pedido.id)
          
          if (itensOriginais) {
            for (const item of itensOriginais) {
              await supabase
                .from("pedidos_representantes_itens")
                .insert({
                  ...item,
                  id: undefined,
                  pedido_id: novoPedido.id,
                  quantidade_entregue: 0,
                })
            }
          }
          
          alert(`Pedido repetido com sucesso!\nNovo código: ${novoPedido.codigo}`)
          router.refresh()
        }
      }
    } catch (error) {
      console.error("Erro ao repetir:", error)
      alert("Erro ao repetir pedido")
    }
  }

  return (
    <>
      {/* Card 5 - Ações */}
      <Card className="flex-shrink-0 border-blue-200 bg-gradient-to-br from-blue-50 to-white p-3 shadow-md">
        <div className="grid grid-cols-2 gap-1.5">
          {/* Liberar - habilitado apenas se não estiver liberado e não finalizado */}
          <Button 
            onClick={handleOpenLiberar}
            className={`h-8 justify-start gap-1.5 px-2 text-xs ${podeLiberar ? "bg-green-600 hover:bg-green-700" : "bg-gray-400 cursor-not-allowed"}`}
            size="sm"
            disabled={!podeLiberar}
          >
            <CheckCircle className="h-3 w-3" />
            Liberar
          </Button>
          
          {/* Qtd Entregue / Confirmar - habilitado após liberar */}
          <Button 
            onClick={handleOpenQtdEntregue}
            className={`h-8 justify-start gap-1.5 px-2 text-xs ${podeQtdEntregue ? "bg-blue-500 hover:bg-blue-600" : "bg-gray-400 cursor-not-allowed"}`}
            size="sm"
            disabled={!podeQtdEntregue}
          >
            <Package className="h-3 w-3" />
            {modoConfirmar ? "Confirmar" : "Qtd Entregue"}
          </Button>
          
          {/* Baixar - habilitado após confirmar entrega */}
          <Button 
            onClick={handleBaixar}
            className={`h-8 justify-start gap-1.5 px-2 text-xs ${podeBaixarOuNF ? "bg-blue-600 hover:bg-blue-700" : "bg-gray-400 cursor-not-allowed"}`}
            size="sm"
            disabled={!podeBaixarOuNF}
          >
            <Download className="h-3 w-3" />
            Baixar
          </Button>
          
          {/* Gerar NF - habilitado após confirmar entrega */}
          <Button 
            onClick={handleGerarNF}
            className={`h-8 justify-start gap-1.5 px-2 text-xs ${podeBaixarOuNF ? "bg-purple-600 hover:bg-purple-700" : "bg-gray-400 cursor-not-allowed"}`}
            size="sm"
            disabled={!podeBaixarOuNF}
          >
            <FileText className="h-3 w-3" />
            Gerar NF
          </Button>
          
          {/* Cancelar - sempre habilitado até o fim */}
          <Button 
            onClick={() => setCancelarOpen(true)}
            className={`h-8 justify-start gap-1.5 px-2 text-xs ${podeCancelar ? "bg-red-600 hover:bg-red-700" : "bg-gray-400 cursor-not-allowed"}`}
            size="sm"
            disabled={!podeCancelar}
          >
            <XCircle className="h-3 w-3" />
            Cancelar
          </Button>
          
          {/* Repetir - sempre disponível */}
          <Button 
            onClick={handleRepetir}
            className="h-8 justify-start gap-1.5 bg-transparent px-2 text-xs" 
            variant="outline" 
            size="sm"
            disabled={!pedido}
          >
            <Copy className="h-3 w-3" />
            Repetir
          </Button>
        </div>
      </Card>

      {/* Modal Liberar */}
      <Dialog open={liberarOpen} onOpenChange={setLiberarOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Liberação de Pedido</DialogTitle>
          </DialogHeader>
          
          {semPermissao ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <AlertTriangle className="h-16 w-16 text-yellow-500 mb-4" />
              <h3 className="text-lg font-semibold text-slate-900">Acesso Negado</h3>
              <p className="text-slate-600 mt-2">Este usuário não tem permissão para liberar pedidos.</p>
              <p className="text-sm text-slate-500 mt-1">Solicite a permissão ao administrador do sistema.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Últimos títulos faturados */}
              <div>
                <h4 className="font-semibold text-sm mb-2">Últimos 15 Títulos Faturados</h4>
                <div className="border rounded-md max-h-48 overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="text-xs">Pedido</TableHead>
                        <TableHead className="text-xs text-right">Valor</TableHead>
                        <TableHead className="text-xs">Vencimento</TableHead>
                        <TableHead className="text-xs">Dt Pagto</TableHead>
                        <TableHead className="text-xs text-right">Dias Atraso</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {historicoTitulos.map((titulo, idx) => {
                        const diasAtraso = titulo.data_pagamento && titulo.data_vencimento
                          ? Math.max(0, Math.floor((new Date(titulo.data_pagamento).getTime() - new Date(titulo.data_vencimento).getTime()) / (1000 * 60 * 60 * 24)))
                          : 0
                        return (
                          <TableRow key={idx}>
                            <TableCell className="text-xs">{titulo.numero_documento}</TableCell>
                            <TableCell className="text-xs text-right">R$ {titulo.valor_original?.toFixed(2)}</TableCell>
                            <TableCell className="text-xs">{titulo.data_vencimento ? new Date(titulo.data_vencimento).toLocaleDateString('pt-BR') : '-'}</TableCell>
                            <TableCell className="text-xs">{titulo.data_pagamento ? new Date(titulo.data_pagamento).toLocaleDateString('pt-BR') : '-'}</TableCell>
                            <TableCell className="text-xs text-right">
                              {diasAtraso > 0 ? <span className="text-red-600">{diasAtraso}</span> : '0'}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                      {historicoTitulos.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-xs text-slate-500">
                            Nenhum título encontrado
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
              
              {/* Alerta de Prazo Fora do Limite */}
              {pedidoForaLimite && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="font-semibold text-red-700 flex items-center gap-2">
                        Pedido com Prazo Fora do Limite de Credito
                      </h4>
                      {condicaoFaturamento && (
                        <p className="text-sm text-red-600 mt-1">
                          Condicao: {condicaoFaturamento.descricao} - Valor minimo: R$ {Number(condicaoFaturamento.valor_minimo || 0).toFixed(2)}
                        </p>
                      )}
                      <p className="text-sm text-red-600">
                        Valor do pedido: R$ {Number(pedido?.valor_liquido || 0).toFixed(2)}
                      </p>
                      
                      {mensagemRepresentante && (
                        <div className="mt-3 p-3 bg-white rounded border">
                          <div className="flex items-center gap-2 mb-1">
                            <MessageSquare className="h-4 w-4 text-blue-500" />
                            <span className="text-xs font-semibold text-slate-700">Justificativa do Representante:</span>
                          </div>
                          <p className="text-sm text-slate-600 italic">{mensagemRepresentante}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              {/* Maior pedido */}
              <div className="flex items-center gap-4">
                <Badge variant="outline" className="text-sm">
                  Maior Pedido Emitido: <span className="font-bold ml-1">R$ {maiorPedido.toFixed(2)}</span>
                </Badge>
              </div>
              
              {/* Observação do cliente */}
              <div>
                <Label>Observação do Cadastro do Cliente</Label>
                <Textarea
                  value={observacaoCliente}
                  onChange={(e) => setObservacaoCliente(e.target.value)}
                  className="mt-1 h-20"
                  placeholder="Observações do cliente..."
                />
              </div>
              
              {/* Motivo liberação/bloqueio */}
              <div>
<Label>Motivo da Liberação/Bloqueio</Label>
  <Textarea
  value={motivoLiberacao}
  onChange={(e) => setMotivoLiberacao(e.target.value)}
  className="mt-1 h-16"
  placeholder="Informe o motivo..."
  />
  </div>
  
  {/* Campo para devolução - só aparece em pedidos fora do limite */}
  {pedidoForaLimite && (
    <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
      <Label className="text-orange-700 font-semibold flex items-center gap-2">
        <RotateCcw className="h-4 w-4" />
        Devolver para o Representante
      </Label>
      <p className="text-xs text-orange-600 mt-1 mb-2">
        Informe o motivo para devolver o pedido ao representante para ajustes.
      </p>
      <Textarea
        value={motivoDevolucao}
        onChange={(e) => setMotivoDevolucao(e.target.value)}
        className="mt-1 h-16 bg-white"
        placeholder="Ex: Valor abaixo do minimo para o prazo solicitado. Solicitar alteracao do prazo ou adicao de mais produtos."
      />
    </div>
  )}
  
  {/* Autenticação */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Usuário</Label>
                  <Input
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    placeholder="Digite o usuário"
                  />
                </div>
                <div>
                  <Label>Senha</Label>
                  <Input
                    type="password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="Digite a senha"
                  />
                </div>
              </div>
            </div>
          )}
          
          <DialogFooter>
            {!semPermissao && (
              <>
                <Button 
                  variant="destructive" 
                  onClick={() => handleLiberar("bloquear")}
                  disabled={loadingLiberar}
                  className="gap-2"
                >
<Lock className="h-4 w-4" />
  Bloquear
  </Button>
  {pedidoForaLimite && (
    <Button
      variant="outline"
      onClick={handleDevolver}
      disabled={loadingDevolver || !motivoDevolucao}
      className="gap-2 border-orange-300 text-orange-600 hover:bg-orange-50"
    >
      <RotateCcw className="h-4 w-4" />
      {loadingDevolver ? "Devolvendo..." : "Devolver"}
    </Button>
  )}
  <Button
  onClick={() => handleLiberar("liberar")}
  disabled={loadingLiberar}
  className="gap-2 bg-green-600 hover:bg-green-700"
  >
  <Unlock className="h-4 w-4" />
  Liberar
  </Button>
  </>
  )}
  <Button variant="outline" onClick={() => setLiberarOpen(false)} className="bg-transparent">
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Qtd Entregue */}
      <Dialog open={qtdEntregueOpen} onOpenChange={setQtdEntregueOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Confirmar Quantidade Entregue</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Checkbox
                id="todosEntregues"
                checked={todosEntregues}
                onCheckedChange={(checked) => handleTodosEntregues(checked as boolean)}
              />
              <Label htmlFor="todosEntregues" className="cursor-pointer">
                Todos os itens serão entregues
              </Label>
            </div>
            
            <div className="border rounded-md max-h-72 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Código</TableHead>
                    <TableHead className="text-xs">Descrição</TableHead>
                    <TableHead className="text-xs text-right">Qtd Pedido</TableHead>
                    <TableHead className="text-xs text-right">Qtd Entregue</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {itens.map((item) => {
                    const entregaItem = itensEntrega.find(e => e.id === item.id)
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="text-xs">{item.codigo_produto}</TableCell>
                        <TableCell className="text-xs">{item.descricao}</TableCell>
                        <TableCell className="text-xs text-right">{item.quantidade_pedido?.toFixed(2)}</TableCell>
                        <TableCell className="text-right">
                          <Input
                            type="number"
                            step="0.01"
                            value={entregaItem?.qtdEntregue || 0}
                            onChange={(e) => handleQtdChange(item.id, parseFloat(e.target.value) || 0)}
                            className="w-24 h-7 text-xs text-right ml-auto"
                            max={item.quantidade_pedido}
                          />
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setQtdEntregueOpen(false)} className="bg-transparent">
              Cancelar
            </Button>
            <Button 
              onClick={handleEntregar}
              disabled={loadingEntrega}
              className="gap-2 bg-green-600 hover:bg-green-700"
            >
              <Package className="h-4 w-4" />
              Entregar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Cancelar */}
      <Dialog open={cancelarOpen} onOpenChange={setCancelarOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar Pedido</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              O pedido será cancelado e ficará disponível apenas para consulta em "Pedidos Cancelados".
            </p>
            <div>
              <Label>Motivo do Cancelamento *</Label>
              <Textarea
                value={motivoCancelamento}
                onChange={(e) => setMotivoCancelamento(e.target.value)}
                className="mt-1 h-24"
                placeholder="Informe o motivo do cancelamento..."
              />
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelarOpen(false)} className="bg-transparent">
              Voltar
            </Button>
            <Button 
              variant="destructive"
              onClick={handleCancelar}
              disabled={loadingCancelar || !motivoCancelamento}
              className="gap-2"
            >
              <XCircle className="h-4 w-4" />
              Confirmar Cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
