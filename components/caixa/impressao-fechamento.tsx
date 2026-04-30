"use client"

import { forwardRef } from "react"

interface ImpressaoFechamentoProps {
  caixa: any
  operador: any
  filial?: any
  valorAbertura: number
  totalVendas: number
  totalSangrias: number
  qtdCupons: number
  recebimentos: {
    tipo: string
    label: string
    valorSistema: number
    valorInformado: number
    diferenca: number
  }[]
  observacoes?: string
}

export const ImpressaoFechamento = forwardRef<HTMLDivElement, ImpressaoFechamentoProps>(
  function ImpressaoFechamento(
    {
      caixa,
      operador,
      filial,
      valorAbertura,
      totalVendas,
      totalSangrias,
      qtdCupons,
      recebimentos,
      observacoes,
    },
    ref
  ) {
    const dataAtual = new Date()
    const valorDinheiroSistema = (recebimentos.find(r => r.tipo === "DINHEIRO")?.valorSistema || 0) + valorAbertura - totalSangrias

    return (
      <div ref={ref} className="p-4 bg-white text-black font-mono text-sm" style={{ width: "80mm" }}>
        {/* Cabeçalho */}
        <div className="text-center border-b border-dashed border-black pb-2 mb-2">
          <h1 className="text-lg font-bold">FECHAMENTO DE CAIXA</h1>
          <p className="text-xs">{filial?.nome || "Filial"}</p>
        </div>

        {/* Informações do Caixa */}
        <div className="border-b border-dashed border-black pb-2 mb-2">
          <div className="flex justify-between">
            <span>Caixa:</span>
            <span className="font-bold">{caixa?.numero || "-"}</span>
          </div>
          <div className="flex justify-between">
            <span>Operador:</span>
            <span>{operador?.nome || "-"}</span>
          </div>
          <div className="flex justify-between">
            <span>Data:</span>
            <span>{dataAtual.toLocaleDateString("pt-BR")}</span>
          </div>
          <div className="flex justify-between">
            <span>Hora:</span>
            <span>{dataAtual.toLocaleTimeString("pt-BR")}</span>
          </div>
        </div>

        {/* Resumo Geral */}
        <div className="border-b border-dashed border-black pb-2 mb-2">
          <h2 className="font-bold text-center mb-1">RESUMO GERAL</h2>
          <div className="flex justify-between">
            <span>Caixa Inicial:</span>
            <span>R$ {valorAbertura.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Vendas:</span>
            <span>R$ {totalVendas.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span>Qtd. Cupons:</span>
            <span>{qtdCupons}</span>
          </div>
          <div className="flex justify-between">
            <span>Total Sangrias:</span>
            <span>R$ {totalSangrias.toFixed(2)}</span>
          </div>
          <div className="flex justify-between font-bold border-t border-black pt-1 mt-1">
            <span>Saldo Gaveta:</span>
            <span>R$ {valorDinheiroSistema.toFixed(2)}</span>
          </div>
        </div>

        {/* Recebimentos por Forma */}
        <div className="border-b border-dashed border-black pb-2 mb-2">
          <h2 className="font-bold text-center mb-1">FORMAS DE RECEBIMENTO</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-black">
                <th className="text-left">Forma</th>
                <th className="text-right">Sistema</th>
                <th className="text-right">Inform.</th>
              </tr>
            </thead>
            <tbody>
              {recebimentos.map((rec) => (
                <tr key={rec.tipo}>
                  <td className="text-left">{rec.label}</td>
                  <td className="text-right">{rec.valorSistema.toFixed(2)}</td>
                  <td className="text-right">{rec.valorInformado.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Diferenças */}
        {recebimentos.some(r => Math.abs(r.diferenca) > 0.01) && (
          <div className="border-b border-dashed border-black pb-2 mb-2">
            <h2 className="font-bold text-center mb-1">DIFERENCAS</h2>
            {recebimentos
              .filter(r => Math.abs(r.diferenca) > 0.01)
              .map((rec) => (
                <div key={rec.tipo} className="flex justify-between">
                  <span>{rec.label}:</span>
                  <span className={rec.diferenca > 0 ? "" : "text-red-600"}>
                    {rec.diferenca > 0 ? "+" : ""}R$ {rec.diferenca.toFixed(2)}
                  </span>
                </div>
              ))}
          </div>
        )}

        {/* Observações */}
        {observacoes && (
          <div className="border-b border-dashed border-black pb-2 mb-2">
            <h2 className="font-bold text-center mb-1">OBSERVACOES</h2>
            <p className="text-xs">{observacoes}</p>
          </div>
        )}

        {/* Assinatura */}
        <div className="mt-6 pt-4">
          <div className="border-t border-black mt-8 pt-1 text-center">
            <p className="text-xs">Assinatura do Operador</p>
          </div>
          <div className="border-t border-black mt-8 pt-1 text-center">
            <p className="text-xs">Assinatura do Supervisor</p>
          </div>
        </div>

        {/* Rodapé */}
        <div className="text-center mt-4 text-xs">
          <p>--------------------------------</p>
          <p>Sistema Masystem</p>
          <p>Impresso em {dataAtual.toLocaleString("pt-BR")}</p>
        </div>
      </div>
    )
  }
)
