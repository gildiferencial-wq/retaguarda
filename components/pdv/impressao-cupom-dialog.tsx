"use client"

import { useEffect, useRef, type RefObject, useState } from "react"
import { ImpressaoCupom } from "./impressao-cupom"

// Componente para imprimir a segunda via de convênio (confissão de dívida)
function ConfissaoDividaVia({
  empresa,
  filial,
  vendaNumero,
  valorTotal,
  clienteConvenio,
  dataVenda,
}: {
  empresa: any
  filial?: any
  vendaNumero: number
  valorTotal: number
  clienteConvenio: { nome: string; cpf_cnpj: string }
  dataVenda: string
}) {
  const formatCpfCnpj = (doc: string) => {
    if (!doc) return ""
    const clean = doc.replace(/\D/g, "")
    if (clean.length === 11) {
      return clean.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
    } else if (clean.length === 14) {
      return clean.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5")
    }
    return doc
  }

  return (
    <div style={{ fontFamily: "'Courier New', monospace", fontSize: "10px", width: "80mm", padding: "2mm" }}>
      <div style={{ textAlign: "center", marginBottom: "5px" }}>
        <div style={{ fontSize: "12px", fontWeight: "bold" }}>{empresa?.nome_fantasia || empresa?.razao_social || "EMPRESA"}</div>
        {filial?.nome && <div style={{ fontSize: "9px" }}>{filial.nome}</div>}
        {filial?.logradouro && (
          <div style={{ fontSize: "9px" }}>
            {filial.logradouro}{filial.numero ? `, ${filial.numero}` : ""}{filial.bairro ? ` - ${filial.bairro}` : ""}
          </div>
        )}
        {filial?.cidade && (
          <div style={{ fontSize: "9px" }}>
            {filial.cidade}{filial.uf ? `/${filial.uf}` : ""}{filial.cep ? ` - ${filial.cep}` : ""}
          </div>
        )}
        <div style={{ fontSize: "8px", marginTop: "3px" }}>
          CNPJ: {filial?.cnpj || empresa?.cnpj || ""}
        </div>
      </div>
      
      <div style={{ borderTop: "1px dashed #000", borderBottom: "1px dashed #000", padding: "5px 0", margin: "5px 0", textAlign: "center" }}>
        <div style={{ fontSize: "14px", fontWeight: "bold" }}>CONFISSAO DE DIVIDA</div>
        <div style={{ fontSize: "10px" }}>2a VIA - CONTROLE DA EMPRESA</div>
      </div>
      
      <div style={{ borderBottom: "1px dashed #000", paddingBottom: "8px", marginBottom: "8px" }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Cupom:</span>
          <span style={{ fontWeight: "bold" }}>{String(vendaNumero).padStart(6, "0")}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between" }}>
          <span>Data:</span>
          <span>{new Date(dataVenda).toLocaleDateString("pt-BR")} {new Date(dataVenda).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: "5px" }}>
          <span style={{ fontSize: "12px", fontWeight: "bold" }}>VALOR:</span>
          <span style={{ fontSize: "14px", fontWeight: "bold" }}>R$ {valorTotal.toFixed(2).replace(".", ",")}</span>
        </div>
      </div>
      
      <div style={{ marginBottom: "10px" }}>
        <div style={{ fontWeight: "bold", marginBottom: "5px" }}>CLIENTE:</div>
        <div>{clienteConvenio.nome}</div>
        <div>CPF/CNPJ: {formatCpfCnpj(clienteConvenio.cpf_cnpj)}</div>
      </div>
      
      <div style={{ borderTop: "1px dashed #000", paddingTop: "8px", marginTop: "10px", fontSize: "9px", lineHeight: "1.4" }}>
        <p style={{ marginBottom: "8px" }}>
          Declaro, para os devidos fins, que reconheco a divida acima descrita
          referente a compra realizada atraves do sistema de convenio, comprometendo-me
          a quitar o valor total no vencimento acordado.
        </p>
        <p style={{ marginBottom: "15px" }}>
          Estou ciente de que o nao pagamento na data acordada acarretara a inclusao
          do meu nome nos orgaos de protecao ao credito (SPC/SERASA), alem das medidas
          judiciais cabiveis para a cobranca do valor devido.
        </p>
      </div>
      
      <div style={{ marginTop: "25px", borderTop: "1px solid #000", paddingTop: "5px", textAlign: "center" }}>
        <div style={{ marginBottom: "20px" }}>
          <div style={{ borderBottom: "1px solid #000", width: "80%", margin: "30px auto 5px" }} />
          <div style={{ fontSize: "9px" }}>Assinatura do Cliente</div>
        </div>
        <div style={{ fontSize: "8px" }}>{clienteConvenio.nome}</div>
        <div style={{ fontSize: "8px" }}>CPF/CNPJ: {formatCpfCnpj(clienteConvenio.cpf_cnpj)}</div>
      </div>
      
      <div style={{ marginTop: "15px", textAlign: "center", fontSize: "8px", borderTop: "1px dashed #000", paddingTop: "5px" }}>
        <div>Documento gerado em {new Date().toLocaleDateString("pt-BR")} as {new Date().toLocaleTimeString("pt-BR")}</div>
        <div style={{ fontWeight: "bold", marginTop: "3px" }}>*** 2a VIA - RETIDA PELA EMPRESA ***</div>
      </div>
    </div>
  )
}

interface NfceResultado {
  sucesso: boolean
  chave_acesso?: string
  protocolo?: string
  numero?: number
  erro?: string
  qrcode_url?: string
  xmlCompleto?: string
  xmlNFe?: string
}

interface ImpressaoCupomDialogProps {
  open: boolean
  valorTotal: number
  troco: number
  cupomRef: RefObject<HTMLDivElement>
  empresa: any
  filial?: any
  vendaNumero: number
  valorSubtotal?: number
  valorDesconto?: number
  valorAcrescimo?: number
  itens: any[]
  operador: any
  caixa?: any
  pagamentoFinal?: { forma: string; valor_pago: number; troco: number } | null
  pagamentosRegistrados?: { forma: string; valor: number }[]
  nfceResultado?: NfceResultado | null
  nfceEmitindo?: boolean
  onPrint: () => void
  onSkip: () => void
  // Dados para segunda via de convênio
  isConvenio?: boolean
  clienteConvenio?: { nome: string; cpf_cnpj: string } | null
}

export function ImpressaoCupomDialog({
  open,
  valorTotal,
  troco,
  cupomRef,
  empresa,
  filial,
  vendaNumero,
  valorSubtotal,
  valorDesconto,
  valorAcrescimo,
  itens,
  operador,
  caixa,
  pagamentoFinal,
  pagamentosRegistrados,
  nfceResultado,
  nfceEmitindo,
  onPrint,
  onSkip,
  isConvenio,
  clienteConvenio,
}: ImpressaoCupomDialogProps) {
  // Capturar teclas S e N (so se NFC-e nao tiver erro com XML para copiar)
  const temXmlParaCopiar = nfceResultado && !nfceResultado.sucesso && nfceResultado.xmlCompleto
  useEffect(() => {
    if (!open) return

    const handleKeyDown = (e: KeyboardEvent) => {
      // Se tem XML para copiar, bloquear atalhos S/N para nao fechar sem copiar
      if (temXmlParaCopiar) return

      const key = e.key.toUpperCase()
      
      if (key === "S") {
        e.preventDefault()
        e.stopPropagation()
        onPrint()
      } else if (key === "N") {
        e.preventDefault()
        e.stopPropagation()
        onSkip()
      }
    }

    window.addEventListener("keydown", handleKeyDown, true)
    return () => window.removeEventListener("keydown", handleKeyDown, true)
  }, [open, onPrint, onSkip, temXmlParaCopiar])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60">
      {/* Card centralizado */}
      <div className="bg-white rounded-xl shadow-2xl p-6 max-w-sm w-full mx-4 text-center">
        <h2 className="text-xl font-bold text-gray-900 mb-2">
          Imprimir Cupom?
        </h2>
        
        <p className="text-2xl font-bold text-green-600 mb-1">
          R$ {valorTotal.toFixed(2).replace(".", ",")}
        </p>
        
        {troco > 0 && (
          <p className="text-4xl font-bold text-amber-600 mb-4">
            Troco: R$ {troco.toFixed(2).replace(".", ",")}
          </p>
        )}

        {/* Aviso de convenio - 2 vias */}
        {isConvenio && clienteConvenio && (
          <div className="my-3 py-2 px-3 bg-amber-50 rounded-lg text-sm border border-amber-200">
            <span className="font-bold text-amber-800">CONVENIO - 2 VIAS</span>
            <p className="text-xs text-amber-700 mt-1">
              Sera impresso o cupom do cliente e a confissao de divida
            </p>
          </div>
        )}

        {/* Status NFC-e */}
        {nfceEmitindo && (
          <div className="flex items-center justify-center gap-2 my-3 py-2 px-3 bg-blue-50 rounded-lg">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
            <span className="text-sm text-blue-700 font-medium">Emitindo NFC-e...</span>
          </div>
        )}
        {nfceResultado && !nfceEmitindo && (
          <div className={`my-3 py-2 px-3 rounded-lg text-sm font-medium ${
            nfceResultado.sucesso
              ? "bg-green-50 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}>
            {nfceResultado.sucesso ? (
              <span>NFC-e #{nfceResultado.numero} autorizada - Prot: {nfceResultado.protocolo}</span>
            ) : (
              <div className="flex flex-col gap-1">
                <span className="font-bold">NFC-e rejeitada</span>
                <span className="text-xs">{nfceResultado.erro || (nfceResultado as any).error || "Motivo nao informado pela SEFAZ."}</span>
                {nfceResultado.xmlCompleto && (
                  <div className="mt-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        navigator.clipboard.writeText(nfceResultado.xmlCompleto || "")
                        const btn = e.currentTarget
                        btn.textContent = "COPIADO!"
                        setTimeout(() => { btn.textContent = "COPIAR XML PARA VALIDAR" }, 2000)
                      }}
                      className="w-full py-2 bg-blue-600 text-white rounded font-bold text-xs hover:bg-blue-700"
                    >
                      COPIAR XML PARA VALIDAR
                    </button>
                    <p className="text-[9px] text-gray-500 mt-1">Cole em: sefaz.rs.gov.br/NFE/NFE-VAL.aspx</p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
        
        <div className="flex gap-6 justify-center mt-6">
          <div 
            className="cursor-pointer px-10 py-5 bg-green-600 hover:bg-green-700 text-white rounded-xl text-center transition-all transform hover:scale-105"
            onClick={onPrint}
          >
            <span className="text-4xl font-bold block">S</span>
            <p className="text-sm mt-1">Imprimir</p>
          </div>
          <div 
            className="cursor-pointer px-10 py-5 bg-gray-500 hover:bg-gray-600 text-white rounded-xl text-center transition-all transform hover:scale-105"
            onClick={onSkip}
          >
            <span className="text-4xl font-bold block">N</span>
            <p className="text-sm mt-1">Nao</p>
          </div>
        </div>
        
        <p className="text-xs text-gray-400 mt-4">
          Tecle S para imprimir ou N para continuar
        </p>
      </div>
      
      {/* Cupom oculto para impressao */}
      <div className="hidden">
        <div ref={cupomRef}>
          <ImpressaoCupom
            empresa={empresa || {
              razao_social: "EMPRESA NAO CONFIGURADA",
              cnpj: "00.000.000/0000-00"
            }}
            filial={filial}
            venda={{
              numero: vendaNumero,
              data_venda: new Date().toISOString(),
              valor_subtotal: valorSubtotal || valorTotal,
              valor_desconto: valorDesconto || 0,
              valor_acrescimo: valorAcrescimo || 0,
              valor_total: valorTotal
            }}
            itens={itens
              .filter(item => item.status !== "CANCELADO" && !item.cancelado)
              .map((item, idx) => ({
              sequencia: item.sequencia || idx + 1,
              codigo_produto: item.codigo_produto || item.codigo || "",
              descricao: item.descricao_produto || item.descricao || item.nome || "PRODUTO",
              quantidade: item.quantidade || 1,
              preco_unitario: item.preco_unitario || item.preco || 0,
              valor_total: item.preco_final || item.valor_total || (item.quantidade * item.preco_unitario) || 0
            }))}
            operador={operador || { nome: "OPERADOR", codigo: "00" }}
            pagamentos={pagamentosRegistrados && pagamentosRegistrados.length > 0 ? pagamentosRegistrados : undefined}
            pagamento={pagamentoFinal || undefined}
            caixa={caixa}
            nfce={nfceResultado?.sucesso ? {
              chave_acesso: nfceResultado.chave_acesso,
              protocolo: nfceResultado.protocolo,
              numero: nfceResultado.numero,
              qrcode_url: nfceResultado.qrcode_url,
            } : null}
          />
        </div>
        
        {/* Segunda via - Confissao de Divida (somente para convenio) */}
        {isConvenio && clienteConvenio && (
          <div id="confissao-divida-print" style={{ pageBreakBefore: "always" }}>
            <ConfissaoDividaVia
              empresa={empresa}
              filial={filial}
              vendaNumero={vendaNumero}
              valorTotal={valorTotal}
              clienteConvenio={clienteConvenio}
              dataVenda={new Date().toISOString()}
            />
          </div>
        )}
      </div>
    </div>
  )
}
