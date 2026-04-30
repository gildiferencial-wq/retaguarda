"use client"

import React, { useState, useEffect } from "react"
import { createClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { User, Lock, DollarSign, AlertCircle, AlertTriangle, Wallet } from "lucide-react"
import { gerarComprovanteAberturaCaixa, gerarNomeArquivo } from "@/lib/pdv/geradores-txt"

interface AberturaCaixaUnificadoProps {
  open: boolean
  empresaId: string
  empresaNome?: string
  caixaExistente?: any // Caixa ja aberto - pula etapa de valor
  onSuccess: (caixa: any, operador: any, filial: any) => void
  onCancel: () => void
}

type Etapa = "login" | "valor"

export function AberturaCaixaUnificado({
  open,
  empresaId,
  empresaNome,
  caixaExistente,
  onSuccess,
  onCancel,
}: AberturaCaixaUnificadoProps) {
  // Estado do fluxo
  const [etapa, setEtapa] = useState<Etapa>("login")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  
  // Dados do login
  const [usuario, setUsuario] = useState("")
  const [senha, setSenha] = useState("")
  const [operadorLogado, setOperadorLogado] = useState<any>(null)
  const [filialLogada, setFilialLogada] = useState<any>(null)
  
  // Dados do caixa
  const [valorAbertura, setValorAbertura] = useState("100.00")
  const [numeroCaixa, setNumeroCaixa] = useState(1)
  
  // Estados para verificação de valor de gaveta do fechamento anterior
  const [showConfirmacaoGaveta, setShowConfirmacaoGaveta] = useState(false)
  const [valorGavetaAnterior, setValorGavetaAnterior] = useState(0)
  const [valorInformadoDiferente, setValorInformadoDiferente] = useState("")
  const [mostrarCampoValorDiferente, setMostrarCampoValorDiferente] = useState(false)
  const [divergenciaInicial, setDivergenciaInicial] = useState(false)

  // Reset apenas na primeira vez que abre (montagem)
  // Usar ref para evitar reset em re-renders
  const [jaInicializado, setJaInicializado] = useState(false)
  
  useEffect(() => {
    if (open && !jaInicializado) {
      setJaInicializado(true)
      setEtapa("login")
      setError("")
      setUsuario("")
      setSenha("")
      setOperadorLogado(null)
      setFilialLogada(null)
      setValorAbertura("100.00")
      
      // Verificar numero do caixa configurado
      const caixaFixo = localStorage.getItem("pdv_caixa_numero")
      if (caixaFixo) {
        setNumeroCaixa(parseInt(caixaFixo, 10))
      }
    }
    
    // Reset quando fecha
    if (!open) {
      setJaInicializado(false)
    }
  }, [open, jaInicializado])

  // ETAPA 1: Login do operador
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    
    if (!usuario.trim() || !senha.trim()) {
      setError("Informe usuario e senha")
      return
    }
    
    setLoading(true)
    
    try {
      const supabase = createClient()
      
      // Buscar operador pelo nome/codigo e senha
      // Se empresaId estiver definido, filtra por empresa; senao busca qualquer operador
      const usuarioInput = usuario.trim().toLowerCase()
      
      // Primeiro buscar por nome ou codigo (case insensitive)
      let query = supabase
        .from("operadores")
        .select("*, filiais(*), empresas(*), usuario_email")
        .eq("ativo", true)
      
      if (empresaId) {
        query = query.eq("empresa_id", empresaId)
      }
      
      const { data: operadoresEncontrados, error: errorOp } = await query
      
      if (errorOp || !operadoresEncontrados || operadoresEncontrados.length === 0) {
        setError("Nenhum operador encontrado")
        setLoading(false)
        return
      }
      
      // Filtrar manualmente por nome ou codigo (case insensitive) e senha
      const operadores = operadoresEncontrados.filter(op => {
        const nomeMatch = op.nome?.toLowerCase() === usuarioInput
        const codigoMatch = op.codigo?.toLowerCase() === usuarioInput || op.codigo === usuario.trim()
        const senhaMatch = op.senha_pdv === senha.trim()
        return (nomeMatch || codigoMatch) && senhaMatch
      })
      
      if (operadores.length === 0) {
        setError("Usuario ou senha incorretos")
        setLoading(false)
        return
      }
      
      const operador = operadores[0]
      
      if (!operador.filial_id) {
        setError("Operador sem filial cadastrada")
        setLoading(false)
        return
      }
      
      setOperadorLogado(operador)
      setFilialLogada(operador.filiais)
      
      // Se ja tem caixa existente passado como prop, verificar se é da mesma filial do operador
      if (caixaExistente) {
        // IMPORTANTE: Verificar se o caixa existente pertence à filial do operador
        if (caixaExistente.filial_id && caixaExistente.filial_id !== operador.filial_id) {
          // Caixa é de outra filial - não usar, limpar localStorage e buscar caixa correto
          localStorage.removeItem("pdv_caixa_id")
          // Continuar fluxo normal para buscar/criar caixa da filial correta
        } else {
          // Caixa é da mesma filial - pode usar
          await supabase
            .from("caixas")
            .update({ operador_atual_id: operador.id })
            .eq("id", caixaExistente.id)
          
          onSuccess(caixaExistente, operador, operador.filiais)
          return
        }
      }
      
      // Verificar se existe caixa ABERTO para esta FILIAL/empresa (pode haver multiplos, pegar mais recente)
      const empresaIdFinal = empresaId || operador.empresa_id
      const { data: caixasAbertos } = await supabase
        .from("caixas")
        .select("*")
        .eq("empresa_id", empresaIdFinal)
        .eq("filial_id", operador.filial_id)
        .eq("numero", numeroCaixa)
        .eq("status", "ABERTO")
        .order("data_abertura", { ascending: false })
        .limit(1)
      
      const caixaAberto = caixasAbertos?.[0]
      
      if (caixaAberto) {
        const dataAbertura = new Date(caixaAberto.data_abertura)
        const hoje = new Date()
        const mesmoDia = dataAbertura.toDateString() === hoje.toDateString()
        
        if (mesmoDia) {
          // Caixa ja aberto HOJE - continuar direto
          await supabase
            .from("caixas")
            .update({ operador_atual_id: operador.id })
            .eq("id", caixaAberto.id)
          
          onSuccess(caixaAberto, operador, operador.filiais)
          return
        }
        // Se caixa é de dia anterior, NÃO bloqueia
        // Simplesmente ignora e avança para criar novo caixa do dia
        // O aviso de caixa pendente aparecerá na tela de Fechamento
      }
      
      // Avanca para etapa de valor
      setEtapa("valor")
      
    } catch (err) {
      console.error("Erro no login:", err)
      setError("Erro ao fazer login")
    } finally {
      setLoading(false)
    }
  }

  // ETAPA 2: Confirmar valor e abrir caixa
  const handleAbrirCaixa = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    
    if (!operadorLogado) {
      setError("Operador nao identificado")
      return
    }
    
    setLoading(true)
    
    try {
      const supabase = createClient()
      
      // Usar empresa_id do operador logado (mais confiavel)
      const empresaIdFinal = operadorLogado.empresa_id || empresaId
      
      if (!empresaIdFinal) {
        setError("Empresa nao identificada. Verifique o cadastro do operador.")
        setLoading(false)
        return
      }
      
      // Verificar se ja existe um caixa ABERTO para este numero E FILIAL (pode haver multiplos, pegar o mais recente)
      const { data: caixasExistentes, error: erroBusca } = await supabase
        .from("caixas")
        .select("*")
        .eq("empresa_id", empresaIdFinal)
        .eq("filial_id", filialLogada.id)
        .eq("numero", numeroCaixa)
        .eq("status", "ABERTO")
        .order("data_abertura", { ascending: false })
        .limit(1)
      
      const caixaExistente = caixasExistentes?.[0]
      
      if (caixaExistente) {
        // Ja tem caixa aberto - usar ele
        // Salvar no localStorage para F1/F9 funcionar mesmo após recarregar
        localStorage.setItem("pdv_caixa_id", caixaExistente.id)
        localStorage.setItem("pdv_numero_caixa", String(numeroCaixa))
        localStorage.setItem("pdv_filial_id", filialLogada.id)
        onSuccess(caixaExistente, operadorLogado, filialLogada)
        return
      }
      
      // Verificar se o último fechamento deste caixa/filial tem valor de gaveta
      const { data: ultimoFechamento } = await supabase
        .from("caixas_fechamentos")
        .select("valor_gaveta_proximo")
        .eq("empresa_id", empresaIdFinal)
        .eq("filial_id", filialLogada.id)
        .not("valor_gaveta_proximo", "is", null)
        .gt("valor_gaveta_proximo", 0)
        .order("data_fechamento", { ascending: false })
        .limit(1)
        .maybeSingle()
      
      // Se há valor de gaveta do fechamento anterior e não foi confirmado ainda
      if (ultimoFechamento?.valor_gaveta_proximo > 0 && !showConfirmacaoGaveta) {
        setValorGavetaAnterior(ultimoFechamento.valor_gaveta_proximo)
        setValorAbertura(ultimoFechamento.valor_gaveta_proximo.toFixed(2))
        setShowConfirmacaoGaveta(true)
        setLoading(false)
        return
      }
      
      // SEMPRE criar um NOVO registro de caixa (nova chave UUID)
      // Cada abertura de caixa gera uma nova chave
      const dataAbertura = getDataBrasil()
      const valorAberturaFinal = parseFloat(valorAbertura) || 0
      const { data: novoCaixa, error: erroCaixa } = await supabase
        .from("caixas")
        .insert({
          empresa_id: empresaIdFinal,
          filial_id: filialLogada.id,
          numero: numeroCaixa,
          descricao: `Caixa ${numeroCaixa}`,
          status: "ABERTO",
          ativo: true,
          operador_atual_id: operadorLogado.id,
          data_abertura: dataAbertura,
          valor_abertura: valorAberturaFinal,
          divergencia_abertura: divergenciaInicial,
        })
        .select()
        .single()
      
      if (erroCaixa) throw new Error(erroCaixa.message)
      const caixa = novoCaixa
      
      // Se houve divergência no valor informado, registrar ocorrência
      if (divergenciaInicial && valorGavetaAnterior > 0) {
        await supabase.from("ocorrencias_caixa").insert({
          caixa_id: caixa.id,
          operador_id: operadorLogado.id,
          empresa_id: empresaIdFinal,
          filial_id: filialLogada.id,
          tipo: "DIVERGENCIA_ABERTURA",
          descricao: `Divergencia na abertura: Valor esperado R$ ${valorGavetaAnterior.toFixed(2)} - Valor informado R$ ${valorAberturaFinal.toFixed(2)} - Diferenca: R$ ${(valorAberturaFinal - valorGavetaAnterior).toFixed(2)}`,
          valor_esperado: valorGavetaAnterior,
          valor_informado: valorAberturaFinal,
          diferenca: valorAberturaFinal - valorGavetaAnterior,
          data_ocorrencia: new Date().toISOString(),
        })
      }
      
      // Criar movimento de abertura e salvar o ID
      const { data: movimentoAbertura } = await supabase.from("movimentos_caixa").insert({
        caixa_id: caixa.id,
        operador_id: operadorLogado.id,
        tipo: "ABERTURA",
        valor_inicial: valorAberturaFinal,
        valor_vendas: 0,
        valor_sangrias: 0,
        valor_final_sistema: parseFloat(valorAbertura),
        valor_final_informado: 0,
        valor_diferenca: 0,
      }).select("id").single()
      
      // Sucesso - retorna caixa aberto COM movimento_caixa_id
      // Salvar no localStorage para F1/F9 funcionar mesmo apos recarregar
      localStorage.setItem("pdv_caixa_id", caixa.id)
      localStorage.setItem("pdv_numero_caixa", String(numeroCaixa))
      localStorage.setItem("pdv_filial_id", filialLogada.id)
      if (movimentoAbertura?.id) {
        localStorage.setItem("pdv_movimento_caixa_id", movimentoAbertura.id)
      }
      const caixaAberto = { ...caixa, status: "ABERTO", valor_abertura: parseFloat(valorAbertura), data_abertura: dataAbertura, movimento_caixa_id: movimentoAbertura?.id }
      
      // Gerar e imprimir comprovante de abertura TXT
      try {
        const directoryHandleStr = localStorage.getItem("pdv_pasta_cupons_handle")
        if (directoryHandleStr) {
          const directoryHandle = JSON.parse(directoryHandleStr) as FileSystemDirectoryHandle
          
          // Buscar dados da empresa
          const { data: empresaData } = await supabase
            .from("empresas")
            .select("*")
            .eq("id", empresaIdFinal)
            .single()
          
          if (empresaData) {
            const conteudoTxt = gerarComprovanteAberturaCaixa(
              empresaData,
              filialLogada,
              { nome: operadorLogado.nome, codigo: operadorLogado.codigo },
              { numero: numeroCaixa, id: caixa.id },
              {
                dataAbertura: dataAbertura,
                valorAbertura: valorAberturaFinal,
                observacao: divergenciaInicial ? `Valor diferente do fechamento anterior. Esperado: R$ ${valorGavetaAnterior.toFixed(2)}` : undefined
              }
            )
            
            const nomeArquivo = gerarNomeArquivo("ABERTURA", numeroCaixa)
            const fileHandle = await directoryHandle.getFileHandle(nomeArquivo, { create: true })
            const writable = await fileHandle.createWritable()
            await writable.write(conteudoTxt)
            await writable.close()
          }
        }
      } catch (errPrint) {
        console.error("[v0] Erro ao imprimir comprovante abertura:", errPrint)
        // Não bloqueia o fluxo se a impressão falhar
      }
      
      onSuccess(caixaAberto, operadorLogado, filialLogada)
      
    } catch (err: any) {
      console.error("Erro ao abrir caixa:", err)
      setError(err.message || "Erro ao abrir caixa")
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70">
      <Card className="w-full max-w-md mx-4 shadow-2xl">
        {/* ETAPA: LOGIN */}
        {etapa === "login" && (
          <>
            <CardHeader className="text-center">
              <CardTitle className="text-xl">Abertura de Caixa {numeroCaixa}</CardTitle>
              {empresaNome && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mt-2">
                  <p className="text-sm font-medium text-blue-800">{empresaNome}</p>
                </div>
              )}
              <CardDescription>Informe seu usuario e senha</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="usuario" className="flex items-center gap-2">
                    <User className="h-4 w-4" />
                    Usuario (nome ou codigo)
                  </Label>
                  <Input
                    id="usuario"
                    value={usuario}
                    onChange={(e) => setUsuario(e.target.value)}
                    placeholder="Digite seu nome ou codigo"
                    autoFocus
                    autoComplete="off"
                  />
                </div>
                
                <div className="space-y-2">
                  <Label htmlFor="senha" className="flex items-center gap-2">
                    <Lock className="h-4 w-4" />
                    Senha
                  </Label>
                  <Input
                    id="senha"
                    type="password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="Digite sua senha"
                    autoComplete="off"
                  />
                </div>
                
                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={onCancel} className="flex-1 bg-transparent" disabled={loading}>
                    Cancelar
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading ? "Verificando..." : "Continuar"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </>
        )}
        
        {/* ETAPA: VALOR DE ABERTURA */}
        {etapa === "valor" && (
          <>
            <CardHeader className="text-center">
              <CardTitle className="text-xl">Valor de Abertura</CardTitle>
              <CardDescription>
                Ola, {operadorLogado?.nome}! Informe o valor em dinheiro na gaveta.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAbrirCaixa} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="valor" className="flex items-center gap-2">
                    <DollarSign className="h-4 w-4" />
                    Valor de Abertura (R$)
                  </Label>
                  <Input
                    id="valor"
                    type="number"
                    step="0.01"
                    value={valorAbertura}
                    onChange={(e) => setValorAbertura(e.target.value)}
                    autoFocus
                  />
                </div>
                
                {error && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={onCancel} className="flex-1 bg-transparent" disabled={loading}>
                    Cancelar
                  </Button>
                  <Button type="submit" className="flex-1" disabled={loading}>
                    {loading ? "Abrindo..." : "Confirmar"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </>
        )}
        
        
      </Card>
      
      {/* Dialog de Confirmação de Valor de Gaveta */}
      <Dialog open={showConfirmacaoGaveta} onOpenChange={(open) => {
        if (!open) {
          setShowConfirmacaoGaveta(false)
          setMostrarCampoValorDiferente(false)
          setValorInformadoDiferente("")
          setDivergenciaInicial(false)
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-blue-600" />
              Valor Inicial do Caixa
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <p className="text-sm text-blue-800">
                O operador anterior deixou <strong>R$ {valorGavetaAnterior.toFixed(2).replace(".", ",")}</strong> na gaveta.
              </p>
              <p className="text-sm text-blue-700 mt-2">
                O valor inicial do caixa e este?
              </p>
            </div>
            
            {mostrarCampoValorDiferente && (
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <p className="text-sm text-amber-800 font-medium">Atencao: Divergencia de Valor</p>
                </div>
                <p className="text-xs text-amber-700">
                  Informe o valor encontrado na gaveta. Esta ocorrencia sera registrada.
                </p>
                <div>
                  <Label htmlFor="valor-diferente">Valor na Gaveta</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-lg font-medium text-slate-600">R$</span>
                    <Input
                      id="valor-diferente"
                      type="number"
                      step="0.01"
                      min="0"
                      value={valorInformadoDiferente}
                      onChange={(e) => setValorInformadoDiferente(e.target.value)}
                      className="text-lg font-medium"
                      autoFocus
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="flex gap-2">
            {!mostrarCampoValorDiferente ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setMostrarCampoValorDiferente(true)
                    setValorInformadoDiferente("")
                  }}
                >
                  Nao, valor diferente
                </Button>
                <Button
                  onClick={() => {
                    setShowConfirmacaoGaveta(false)
                    setDivergenciaInicial(false)
                    // Continuar com o valor de gaveta como valor de abertura
                    const form = document.querySelector("form") as HTMLFormElement
                    if (form) form.requestSubmit()
                  }}
                  className="bg-green-600 hover:bg-green-700"
                >
                  Sim, confirmar
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setMostrarCampoValorDiferente(false)
                    setValorInformadoDiferente("")
                  }}
                >
                  Voltar
                </Button>
                <Button
                  onClick={() => {
                    const novoValor = parseFloat(valorInformadoDiferente) || 0
                    setValorAbertura(novoValor.toFixed(2))
                    setDivergenciaInicial(true)
                    setShowConfirmacaoGaveta(false)
                    // Continuar com o valor diferente
                    setTimeout(() => {
                      const form = document.querySelector("form") as HTMLFormElement
                      if (form) form.requestSubmit()
                    }, 100)
                  }}
                  className="bg-amber-600 hover:bg-amber-700"
                  disabled={!valorInformadoDiferente}
                >
                  Confirmar com Divergencia
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
