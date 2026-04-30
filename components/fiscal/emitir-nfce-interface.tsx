"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"

interface Venda {
  id: string
  numero_cupom: string
  data_venda: string
  valor_total: number
  operadores: { nome: string }
  vendas_itens: any[]
  vendas_pagamentos: any[]
}

export function EmitirNFCeInterface({ vendas, empresa }: { vendas: Venda[]; empresa: any }) {
  const router = useRouter()
  const [processando, setProcessando] = useState<Record<string, boolean>>({})
  const [sucesso, setSucesso] = useState<Record<string, boolean>>({})
  const [erros, setErros] = useState<Record<string, string>>({})

  const emitirNFCe = async (venda: Venda) => {
    setProcessando((prev) => ({ ...prev, [venda.id]: true }))

    try {
      const res = await fetch("/api/nfce/emitir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          venda_id: venda.id,
          empresa_id: empresa.id,
          filial_id: empresa.filial_id || null,
        }),
      })
      const dados = await res.json()

      if (dados.sucesso) {
        setSucesso((prev) => ({ ...prev, [venda.id]: true }))
        router.refresh()
      } else {
        throw new Error(dados.erro || dados.error || "Erro ao emitir NFC-e")
      }
    } catch (err: any) {
      setErros((prev) => ({ ...prev, [venda.id]: err.message }))
    } finally {
      setProcessando((prev) => ({ ...prev, [venda.id]: false }))
    }
  }

  const emitirLote = async () => {
    for (const venda of vendas.slice(0, 10)) {
      await emitirNFCe(venda)
      // Aguardar 1 segundo entre emissões para evitar sobrecarga
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Vendas Pendentes</CardTitle>
            <Button onClick={emitirLote} disabled={vendas.length === 0 || Object.values(processando).some((p) => p)}>
              <FileText className="mr-2 h-4 w-4" />
              Emitir Lote (10 primeiras)
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {vendas.length === 0 ? (
            <div className="py-12 text-center">
              <CheckCircle2 className="mx-auto mb-4 h-16 w-16 text-green-600" />
              <p className="text-lg font-semibold text-gray-900">Nenhuma venda pendente!</p>
              <p className="text-gray-600">Todas as vendas finalizadas possuem NFCe emitida</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Cupom</TableHead>
                  <TableHead>Operador</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendas.map((venda) => (
                  <TableRow key={venda.id}>
                    <TableCell className="text-sm">{new Date(venda.data_venda).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>{venda.numero_cupom || "-"}</TableCell>
                    <TableCell>{venda.operadores.nome}</TableCell>
                    <TableCell className="text-right font-semibold">
                      R$ {Number(venda.valor_total).toFixed(2).replace(".", ",")}
                    </TableCell>
                    <TableCell>
                      {sucesso[venda.id] ? (
                        <Badge className="bg-green-600">
                          <CheckCircle2 className="mr-1 h-3 w-3" />
                          Emitida
                        </Badge>
                      ) : erros[venda.id] ? (
                        <Badge variant="destructive">
                          <AlertCircle className="mr-1 h-3 w-3" />
                          Erro
                        </Badge>
                      ) : processando[venda.id] ? (
                        <Badge variant="outline">
                          <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                          Processando
                        </Badge>
                      ) : (
                        <Badge variant="secondary">Pendente</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        onClick={() => emitirNFCe(venda)}
                        disabled={processando[venda.id] || sucesso[venda.id]}
                      >
                        {processando[venda.id] ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Emitindo...
                          </>
                        ) : (
                          "Emitir NFCe"
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {Object.keys(erros).length > 0 && (
            <div className="mt-4 space-y-2">
              {Object.entries(erros).map(([vendaId, erro]) => (
                <div key={vendaId} className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
                  <strong>Erro:</strong> {erro}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
