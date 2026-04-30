"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { getDataBrasil } from "@/lib/utils"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CheckCircle, XCircle, ShieldCheck, Printer } from "lucide-react"
import { gerarComprovanteSangria, gerarNomeArquivo } from "@/lib/pdv/geradores-txt"

export function SangriaDialog({
  open,
  onClose,
  caixa,
  operador,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  caixa: any
  operador: any
  onSuccess: () => void
}) {
  const [valor, setValor] = useState("")
  const [observacao, setObservacao] = useState("")
  const [codigoSupervisor, setCodigoSupervisor] = useState("")
  const [senhaSupervisor, setSenhaSupervisor] = useState("")
  const [loading, setLoading] = useState(false)
  const [autorizacaoStatus, setAutorizacaoStatus] = useState<"idle" | "validando" | "autorizado" | "negado">("idle")
  const [supervisorAutorizado, setSupervisorAutorizado] = useState<string | null>(null)

  // TEMPORARIO: Desabilitar validacao de supervisor para sangria
  const operadorJaSupervisor = true

  const validarAutorizacao = async () => {
    if (!codigoSupervisor || !senhaSupervisor) {
      alert("Digite o codigo e a senha do supervisor")
      return false
    }

    setAutorizacaoStatus("validando")
    const supabase = createClient()

    // Buscar operadores da empresa e filtrar localmente (evita problemas com case-sensitivity)
    const { data: operadores } = await supabase
      .from("operadores")
      .select("id, nome, nivel_acesso, codigo, senha_pdv")
      .eq("empresa_id", operador.empresa_id)
      .eq("ativo", true)
    
    // Filtrar por codigo ou nome (case-insensitive) E senha_pdv
    const codigoBusca = codigoSupervisor.trim().toLowerCase()
    
    const supervisor = operadores?.find(op => 
      (op.codigo?.toLowerCase() === codigoBusca || op.nome?.toLowerCase().includes(codigoBusca)) &&
      op.senha_pdv === senhaSupervisor
    )
    
    // Verificar se o nivel de acesso e supervisor ou superior (case-insensitive)
    const nivelSupervisor = (supervisor?.nivel_acesso || "").toUpperCase()
    const temPermissao = nivelSupervisor === "SUPERVISOR" || 
                         nivelSupervisor === "GERENTE" || 
                         nivelSupervisor === "ADMIN" ||
                         nivelSupervisor === "ADMINISTRADOR"

    if (supervisor && temPermissao) {
      setAutorizacaoStatus("autorizado")
      setSupervisorAutorizado(`${supervisor.nome} (${supervisor.nivel_acesso})`)
      return true
    } else {
      setAutorizacaoStatus("negado")
      setSupervisorAutorizado(null)
      if (supervisor && !temPermissao) {
        alert(`O operador "${supervisor.nome}" nao tem nivel de supervisor ou superior. Nivel atual: ${supervisor.nivel_acesso}`)
      }
      return false
    }
  }

  const realizarSangria = async () => {
    const valorNum = Number.parseFloat(valor)
    if (!valorNum || valorNum <= 0) {
      alert("Digite um valor valido")
      return
    }

    // Se o operador nao e supervisor, precisa validar autorizacao
    if (!operadorJaSupervisor) {
      if (autorizacaoStatus !== "autorizado") {
        const autorizado = await validarAutorizacao()
        if (!autorizado) {
          alert("Autorizacao negada! Codigo ou senha de supervisor invalidos.")
          return
        }
      }
    }

    setLoading(true)
    const supabase = createClient()

    try {
      // Usar operador_id do caixa se o operador.id nao for UUID valido
      const operadorIdValido = operador.id && operador.id.length === 36 ? operador.id : caixa.operador_id
      
      // Registrar sangria na tabela correta
      const dadosSangria = {
        caixa_id: caixa.id,
        valor: valorNum,
        operador_id: operadorIdValido,
        motivo: observacao || "Sangria",
        data_sangria: getDataBrasil(),
        filial_id: operador.filial_id || caixa.filial_id || null,
      }
      
      const { data: sangria, error } = await supabase
        .from("sangrias")
        .insert(dadosSangria)
        .select()
        .single()

      if (error) {
        console.error("[v0] Erro detalhado sangria:", error)
        throw new Error(error.message || "Erro ao inserir sangria")
      }
      
      // Buscar local de cobranca destino das configuracoes do PDV
      const { data: configPdv } = await supabase
        .from("configuracoes_pdv")
        .select("local_cobranca_destino_id")
        .eq("empresa_id", operador.empresa_id)
        .maybeSingle()
      
      let localCobrancaDestino = configPdv?.local_cobranca_destino_id

      // Se nao tem config, buscar local TESOURARIA
      if (!localCobrancaDestino) {
        const { data: localTesouraria } = await supabase
          .from("locais_cobranca")
          .select("id")
          .eq("empresa_id", operador.empresa_id)
          .ilike("nome", "%tesouraria%")
          .limit(1)
          .maybeSingle()
        
        if (localTesouraria) {
          localCobrancaDestino = localTesouraria.id
        }
      }
      
      // Registrar movimento na conta de cobranca (CREDITO = entrada de dinheiro na tesouraria)
      if (localCobrancaDestino) {
        const filialIdSangria = operador.filial_id || null
        
        // Buscar saldo atual POR FILIAL (saldos_local_cobranca)
        let saldoAnterior = 0
        if (filialIdSangria) {
          const { data: saldoFilialData } = await supabase
            .from("saldos_local_cobranca")
            .select("saldo_atual")
            .eq("local_cobranca_id", localCobrancaDestino)
            .eq("filial_id", filialIdSangria)
            .maybeSingle()
          saldoAnterior = Number(saldoFilialData?.saldo_atual) || 0
        } else {
          const { data: localData } = await supabase
            .from("locais_cobranca")
            .select("saldo_atual")
            .eq("id", localCobrancaDestino)
            .single()
          saldoAnterior = Number(localData?.saldo_atual) || 0
        }
        
        const saldoPosterior = saldoAnterior + valorNum

        const { error: erroMov } = await supabase.from("movimentos_cobranca").insert({
          empresa_id: operador.empresa_id || caixa.empresa_id,
          local_cobranca_id: localCobrancaDestino,
          filial_id: filialIdSangria,
          data_movimento: getDataBrasil(),
          tipo: "CREDITO",
          valor: valorNum,
          origem: "SANGRIA",
          documento_id: sangria?.id,
          descricao: `Sangria Caixa ${caixa.numero || "PDV"} - ${observacao || "Retirada de valores"}`,
          operador_id: operadorIdValido,
          caixa_id: caixa.id,
          saldo_anterior: saldoAnterior,
          saldo_posterior: saldoPosterior,
        })
        if (erroMov) {
          console.error("[v0] Erro ao gravar em movimentos_cobranca:", erroMov)
        } else {
          // Atualizar saldo_atual POR FILIAL
          if (filialIdSangria) {
            await supabase
              .from("saldos_local_cobranca")
              .update({ saldo_atual: saldoPosterior })
              .eq("local_cobranca_id", localCobrancaDestino)
              .eq("filial_id", filialIdSangria)
          }
          // Atualizar saldo global (soma de todas as filiais)
          const { data: todosSaldos } = await supabase
            .from("saldos_local_cobranca")
            .select("saldo_atual")
            .eq("local_cobranca_id", localCobrancaDestino)
          const somaGlobal = (todosSaldos || []).reduce((acc: number, s: any) => acc + (s.saldo_atual || 0), 0)
          await supabase
            .from("locais_cobranca")
            .update({ saldo_atual: somaGlobal })
            .eq("id", localCobrancaDestino)
        }
      }

      // Gerar e imprimir comprovante TXT
      try {
        const directoryHandleStr = localStorage.getItem("pdv_pasta_cupons_handle")
        if (directoryHandleStr) {
          const directoryHandle = JSON.parse(directoryHandleStr) as FileSystemDirectoryHandle
          
          // Buscar dados da empresa e filial
          const { data: empresaData } = await supabase
            .from("empresas")
            .select("*")
            .eq("id", operador.empresa_id)
            .single()
          
          let filialData = null
          if (operador.filial_id) {
            const { data: filial } = await supabase
              .from("filiais")
              .select("*")
              .eq("id", operador.filial_id)
              .single()
            filialData = filial
          }
          
          if (empresaData) {
            const conteudoTxt = gerarComprovanteSangria(
              empresaData,
              filialData,
              { nome: operador.nome, codigo: operador.codigo },
              { numero: caixa.numero, id: caixa.id },
              {
                dataSangria: getDataBrasil(),
                valor: valorNum,
                motivo: observacao || "Sangria",
                supervisorAutorizou: supervisorAutorizado || undefined,
                sequencial: sangria?.id ? parseInt(sangria.id.substring(0, 8), 16) % 999999 : undefined
              }
            )
            
            const nomeArquivo = gerarNomeArquivo("SANGRIA", caixa.numero)
            const fileHandle = await directoryHandle.getFileHandle(nomeArquivo, { create: true })
            const writable = await fileHandle.createWritable()
            await writable.write(conteudoTxt)
            await writable.close()
          }
        }
      } catch (errPrint) {
        console.error("[v0] Erro ao imprimir comprovante sangria:", errPrint)
        // Não bloqueia o fluxo se a impressão falhar
      }
      
      alert("Sangria realizada com sucesso!")
      // Fechar o dialog e notificar sucesso para atualizar a tela
      onClose()
      onSuccess()
    } catch (err: any) {
      console.error("[v0] Erro ao realizar sangria:", err)
      alert(`Erro ao realizar sangria: ${err?.message || "Erro desconhecido"}`)
    } finally {
      setLoading(false)
    }
  }

  const limparAutorizacao = () => {
    setCodigoSupervisor("")
    setSenhaSupervisor("")
    setAutorizacaoStatus("idle")
    setSupervisorAutorizado(null)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Sangria de Caixa</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="rounded-lg bg-red-50 p-4">
            <p className="text-sm text-gray-600">
              A sangria remove dinheiro do caixa e requer autorizacao de supervisor
            </p>
          </div>

          <div>
            <Label>Valor da Sangria (R$)</Label>
            <Input
              type="number"
              step="0.01"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0.00"
              autoFocus
              className="text-lg"
            />
          </div>

          <div>
            <Label>Observacao</Label>
            <Textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Motivo da sangria"
              rows={3}
            />
          </div>

          {/* Secao de Autorizacao de Supervisor */}
          {!operadorJaSupervisor && (
            <div className="space-y-3 border-t pt-4">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                <ShieldCheck className="h-4 w-4" />
                Autorizacao de Supervisor
              </div>

              {autorizacaoStatus === "autorizado" ? (
                <div className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <div>
                      <p className="text-sm font-medium text-green-700">Autorizado por: {supervisorAutorizado}</p>
                      <p className="text-xs text-green-600">Sangria liberada</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={limparAutorizacao}>
                    Alterar
                  </Button>
                </div>
              ) : (
                <>
                  <div>
                    <Label>Codigo do Supervisor</Label>
                    <Input
                      type="text"
                      value={codigoSupervisor}
                      onChange={(e) => {
                        setCodigoSupervisor(e.target.value)
                        setAutorizacaoStatus("idle")
                      }}
                      placeholder="Digite o codigo do supervisor"
                    />
                  </div>

                  <div>
                    <Label>Senha do Supervisor</Label>
                    <Input
                      type="password"
                      value={senhaSupervisor}
                      onChange={(e) => {
                        setSenhaSupervisor(e.target.value)
                        setAutorizacaoStatus("idle")
                      }}
                      placeholder="Digite a senha do supervisor"
                    />
                  </div>

                  {autorizacaoStatus === "negado" && (
                    <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
                      <XCircle className="h-5 w-5 text-red-600" />
                      <div>
                        <p className="text-sm font-medium text-red-700">Autorizacao negada</p>
                        <p className="text-xs text-red-600">Codigo ou senha de supervisor invalidos</p>
                      </div>
                    </div>
                  )}

                  <Button
                    variant="outline"
                    onClick={validarAutorizacao}
                    disabled={autorizacaoStatus === "validando" || !codigoSupervisor || !senhaSupervisor}
                    className="w-full bg-transparent"
                  >
                    {autorizacaoStatus === "validando" ? "Validando..." : "Validar Autorizacao"}
                  </Button>
                </>
              )}
            </div>
          )}

          {operadorJaSupervisor && (
            <div className="flex items-center gap-2 p-3 bg-blue-50 border border-blue-200 rounded-lg">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-blue-700">Operador: {operador.nome}</p>
                <p className="text-xs text-blue-600">Nivel: {operador.nivel_acesso} - Autorizacao automatica</p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button 
              onClick={realizarSangria} 
              disabled={loading || (!operadorJaSupervisor && autorizacaoStatus !== "autorizado")} 
              variant="destructive"
            >
              {loading ? "Processando..." : "Realizar Sangria"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
