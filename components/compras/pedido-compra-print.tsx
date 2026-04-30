"use client"

import { forwardRef } from "react"

interface ItemPedido {
  codigo: string
  descricao: string
  quantidade: number
  preco_unitario: number
  total: number
}

interface PedidoPrintProps {
  numeroPedido: number
  dataPedido: string
  fornecedor: string
  cnpjFornecedor?: string
  condicaoPagamento?: string
  itens: ItemPedido[]
  total: number
  observacoes?: string
  empresa: string
  cnpjEmpresa?: string
}

export const PedidoCompraPrint = forwardRef<HTMLDivElement, PedidoPrintProps>(
  ({ numeroPedido, dataPedido, fornecedor, cnpjFornecedor, condicaoPagamento, itens, total, observacoes, empresa, cnpjEmpresa }, ref) => {
    return (
      <div ref={ref} className="print-content p-8 bg-white text-black min-h-[297mm] w-[210mm] mx-auto">
        {/* Cabeçalho */}
        <div className="border-b-2 border-black pb-4 mb-6">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold">{empresa}</h1>
              {cnpjEmpresa && <p className="text-sm">CNPJ: {cnpjEmpresa}</p>}
            </div>
            <div className="text-right">
              <h2 className="text-xl font-bold">PEDIDO DE COMPRA</h2>
              <p className="text-lg font-semibold">Nº {numeroPedido}</p>
              <p className="text-sm">Data: {new Date(dataPedido).toLocaleDateString("pt-BR")}</p>
            </div>
          </div>
        </div>

        {/* Dados do Fornecedor */}
        <div className="mb-6 p-4 border border-gray-300 rounded">
          <h3 className="font-bold mb-2 text-sm uppercase text-gray-600">Dados do Fornecedor</h3>
          <p className="font-semibold">{fornecedor}</p>
          {cnpjFornecedor && <p className="text-sm">CNPJ: {cnpjFornecedor}</p>}
          {condicaoPagamento && <p className="text-sm mt-1">Condição de Pagamento: {condicaoPagamento}</p>}
        </div>

        {/* Tabela de Itens */}
        <div className="mb-6">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 p-2 text-left w-16">Cód.</th>
                <th className="border border-gray-300 p-2 text-left">Descrição</th>
                <th className="border border-gray-300 p-2 text-center w-20">Qtde</th>
                <th className="border border-gray-300 p-2 text-right w-24">Vlr. Unit.</th>
                <th className="border border-gray-300 p-2 text-right w-24">Total</th>
              </tr>
            </thead>
            <tbody>
              {itens.map((item, idx) => (
                <tr key={idx} className={idx % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                  <td className="border border-gray-300 p-2 text-xs">{item.codigo}</td>
                  <td className="border border-gray-300 p-2">{item.descricao}</td>
                  <td className="border border-gray-300 p-2 text-center">{item.quantidade}</td>
                  <td className="border border-gray-300 p-2 text-right">
                    {item.preco_unitario.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </td>
                  <td className="border border-gray-300 p-2 text-right font-medium">
                    {item.total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-200 font-bold">
                <td colSpan={4} className="border border-gray-300 p-2 text-right">TOTAL DO PEDIDO:</td>
                <td className="border border-gray-300 p-2 text-right">
                  {total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Observações */}
        {observacoes && (
          <div className="mb-6 p-4 border border-gray-300 rounded">
            <h3 className="font-bold mb-2 text-sm uppercase text-gray-600">Observações</h3>
            <p className="text-sm whitespace-pre-wrap">{observacoes}</p>
          </div>
        )}

        {/* Avisos Importantes - Rodapé */}
        <div className="mt-auto border-t-2 border-black pt-4">
          <h3 className="font-bold text-sm uppercase text-red-600 mb-2">AVISOS IMPORTANTES</h3>
          <ul className="text-xs space-y-1">
            <li className="flex items-start gap-2">
              <span className="text-red-600 font-bold">•</span>
              <span>Qualquer condição fora do combinado neste pedido, <strong>NÃO SERÁ LIBERADO O RECEBIMENTO</strong> da mercadoria.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-600 font-bold">•</span>
              <span>Este pedido está sujeito à <strong>aprovação da diretoria</strong>. A confirmação será enviada após o aceite.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-600 font-bold">•</span>
              <span>É obrigatório informar o número deste pedido na Nota Fiscal.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-600 font-bold">•</span>
              <span>Entregas somente de Segunda a Sexta das 08:00 às 17:00.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-red-600 font-bold">•</span>
              <span>O faturamento só será autorizado após liberação formal com data e vencimentos estabelecidos.</span>
            </li>
          </ul>
        </div>

        {/* Assinaturas */}
        <div className="mt-8 flex justify-between">
          <div className="text-center">
            <div className="border-t border-black w-48 pt-2">
              <p className="text-xs">Responsável pelo Pedido</p>
            </div>
          </div>
          <div className="text-center">
            <div className="border-t border-black w-48 pt-2">
              <p className="text-xs">Aprovação da Diretoria</p>
            </div>
          </div>
        </div>

        {/* Data de Impressão */}
        <div className="mt-4 text-center text-xs text-gray-500">
          Impresso em {new Date().toLocaleDateString("pt-BR")} às {new Date().toLocaleTimeString("pt-BR")}
        </div>
      </div>
    )
  }
)

PedidoCompraPrint.displayName = "PedidoCompraPrint"
