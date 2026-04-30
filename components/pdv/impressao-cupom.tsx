"use client"

import { forwardRef } from "react"

interface ItemVenda {
  sequencia: number
  codigo_produto: string
  descricao: string
  quantidade: number
  preco_unitario: number
  valor_total: number
}

interface Pagamento {
  forma: string
  valor: number
}

interface ImpressaoCupomProps {
  empresa: {
    razao_social: string
    nome_fantasia?: string
    cnpj: string
    inscricao_estadual?: string
    endereco?: string
    numero?: string
    bairro?: string
    cidade?: string
    uf?: string
    cep?: string
    telefone?: string
    logo_url?: string
  }
  filial?: {
    nome: string
    codigo: string
    cnpj?: string
    inscricao_estadual?: string
    logradouro?: string
    numero?: string
    complemento?: string
    bairro?: string
    cidade?: string
    uf?: string
    cep?: string
    telefone?: string
  }
  venda: {
    numero?: number
    data_venda: string
    valor_subtotal: number
    valor_desconto: number
    valor_acrescimo: number
    valor_total: number
  }
  itens: ItemVenda[]
  operador: {
    nome: string
    codigo: string
  }
  pagamentos?: Pagamento[]
  pagamento?: {
    forma: string
    valor_pago: number
    troco: number
  }
  caixa?: {
    numero: number
  }
  numeroControle?: string
  nfce?: {
    chave_acesso?: string
    protocolo?: string
    numero?: number
    qrcode_url?: string
  } | null
}

export const ImpressaoCupom = forwardRef<HTMLDivElement, ImpressaoCupomProps>(
  ({ empresa, filial, venda, itens, operador, pagamentos, pagamento, caixa, numeroControle, nfce }, ref) => {
    const formatCurrency = (value: number) => {
      return value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }

    const formatDate = (dateString: string) => {
      const date = new Date(dateString)
      return date.toLocaleDateString("pt-BR")
    }

    const formatTime = (dateString: string) => {
      const date = new Date(dateString)
      return date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
    }

    // Linha tracejada igual ao cupom fisico
    const linha = "----------------------------------------"

    // Calcular valor aproximado de tributos (~45% do total)
    const valorTributos = venda.valor_total * 0.45

    // Estilo base para todo o cupom - NEGRITO
    const estiloBase = {
      fontFamily: "'Courier New', Courier, monospace",
      fontWeight: "bold" as const,
      letterSpacing: "0px",
    }

    // Largura do cupom: 58mm = ~219px, 80mm = ~302px
    // Usamos 48mm (~180px) de area util para garantir que nao corta
    const larguraCupom = "180px"

    return (
      <div
        ref={ref}
        style={{
          ...estiloBase,
          width: larguraCupom,
          maxWidth: larguraCupom,
          backgroundColor: "white",
          color: "black",
          padding: "4px",
          fontSize: "11px",
          lineHeight: "1.3",
          overflow: "hidden",
        }}
      >
        {/* CABECALHO - Centralizado igual cupom fisico */}
        <div style={{ textAlign: "center", marginBottom: "3px" }}>
          <div style={{ fontSize: "11px", fontWeight: "bold" }}>
            {empresa.nome_fantasia || empresa.razao_social}
          </div>
          {filial?.nome && (
            <div style={{ fontSize: "9px" }}>{filial.nome.toUpperCase()}</div>
          )}
          {filial?.logradouro && (
            <div style={{ fontSize: "8px" }}>
              {filial.logradouro}, {filial.numero || "S/N"} - {filial.bairro || ""}
            </div>
          )}
          {(filial?.cidade || filial?.uf || filial?.cep) && (
            <div style={{ fontSize: "8px" }}>
              {filial?.cidade || ""}/{filial?.uf || ""} - {filial?.cep || ""}
            </div>
          )}
        </div>

        {/* CNPJ e IE na mesma linha */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "7px", marginBottom: "3px" }}>
          <span>CNPJ:{filial?.cnpj || empresa.cnpj}</span>
          <span>IE:{filial?.inscricao_estadual || empresa.inscricao_estadual || "ISENTO"}</span>
        </div>

        {/* NUMERO DO CUPOM - Destaque */}
        {venda.numero && (
          <div style={{ textAlign: "center", fontSize: "10px", fontWeight: "bold", margin: "3px 0", border: "1px solid black", padding: "1px" }}>
            CUPOM N. {String(venda.numero).padStart(6, "0")}
          </div>
        )}

        {/* Linha separadora */}
        <div style={{ fontSize: "8px", marginBottom: "2px" }}>------------------------</div>

        {/* CABECALHO DOS ITENS - Compacto */}
        <div style={{ fontSize: "8px", marginBottom: "2px" }}>
          # |DESC| QTD x VLR| TOTAL
        </div>

        {/* Linha separadora */}
        <div style={{ fontSize: "8px", marginBottom: "3px" }}>------------------------</div>

        {/* ITENS - Formato compacto para caber no papel */}
        {itens.filter((item: any) => item.status !== "CANCELADO" && !item.cancelado).map((item, index) => (
          <div key={index} style={{ marginBottom: "3px", fontSize: "10px" }}>
            <div>
              {String(item.sequencia || index + 1).padStart(2, "0")} {item.descricao.toUpperCase().substring(0, 12)}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{Number(item.quantidade).toFixed(0)}x {formatCurrency(item.preco_unitario)}</span>
              <span>{formatCurrency(item.valor_total)}</span>
            </div>
          </div>
        ))}

        {/* Linha separadora antes do subtotal */}
        <div style={{ fontSize: "9px", margin: "3px 0", borderTop: "1px solid black" }} />

        {/* SUBTOTAL */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
          <span>SUBTOTAL</span>
          <span>{formatCurrency(venda.valor_subtotal)}</span>
        </div>

        {/* DESCONTO (se houver) */}
        {venda.valor_desconto > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
            <span>DESCONTO</span>
            <span>-{formatCurrency(venda.valor_desconto)}</span>
          </div>
        )}

        {/* TOTAL - Destaque maior */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "12px", fontWeight: "bold" }}>
          <span>TOTAL</span>
          <span>{formatCurrency(venda.valor_total)}</span>
        </div>

        {/* FORMA DE PAGAMENTO */}
        <div style={{ marginTop: "6px" }}>
          <div style={{ fontSize: "9px", fontWeight: "bold" }}>FORMA DE PAGAMENTO</div>
          {pagamentos && pagamentos.length > 0 ? (
            pagamentos.map((pag, index) => (
              <div key={index} style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
                <span>{pag.forma.toUpperCase()}</span>
                <span>{formatCurrency(pag.valor)}</span>
              </div>
            ))
          ) : pagamento && (
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
              <span>{pagamento.forma.toUpperCase()}</span>
              <span>{formatCurrency(pagamento.valor_pago)}</span>
            </div>
          )}
        </div>

        {/* VALOR RECEBIDO E TROCO (se houver) */}
        {pagamento && pagamento.troco > 0 && (
          <div style={{ marginTop: "3px", borderTop: "1px dashed black", paddingTop: "3px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px" }}>
              <span>RECEBIDO</span>
              <span>{formatCurrency(pagamento.valor_pago)}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", fontWeight: "bold" }}>
              <span>TROCO</span>
              <span>{formatCurrency(pagamento.troco)}</span>
            </div>
          </div>
        )}

        {/* Linha separadora */}
        <div style={{ fontSize: "8px", margin: "4px 0" }}>------------------------</div>

        {/* TRIBUTOS E AGRADECIMENTO */}
        <div style={{ textAlign: "center", fontSize: "8px" }}>
          Tributos aprox: R$ {formatCurrency(valorTributos)}
        </div>
        <div style={{ textAlign: "center", fontSize: "9px", fontWeight: "bold", margin: "3px 0" }}>
          OBRIGADO E VOLTE SEMPRE
        </div>

        {/* Linha separadora */}
        <div style={{ fontSize: "8px", margin: "3px 0" }}>------------------------</div>

        {/* SECAO NFC-e - Quando autorizada */}
        {nfce && nfce.chave_acesso && (
          <>
            <div style={{ textAlign: "center", fontSize: "7px", fontWeight: "bold", margin: "3px 0" }}>
              DANFE NFC-e - Doc.Aux.NFe Consumidor Eletron.
            </div>
            
            {/* QR Code - Menor para caber */}
            {nfce.qrcode_url && (
              <div style={{ textAlign: "center", margin: "4px 0" }}>
                <img 
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(nfce.qrcode_url)}`}
                  alt="QR Code NFC-e"
                  style={{ width: "100px", height: "100px", margin: "0 auto", display: "block" }}
                  crossOrigin="anonymous"
                />
              </div>
            )}

            {/* Chave de acesso */}
            <div style={{ textAlign: "center", fontSize: "6px", margin: "3px 0", wordBreak: "break-all" }}>
              Chave de Acesso:
              <br />
              {nfce.chave_acesso.replace(/(.{4})/g, "$1 ").trim()}
            </div>

            {/* Protocolo e numero */}
            <div style={{ textAlign: "center", fontSize: "7px" }}>
              NFC-e n. {nfce.numero} | Prot. {nfce.protocolo}
            </div>

            <div style={{ fontSize: "8px", margin: "3px 0" }}>------------------------</div>
          </>
        )}

        {/* RODAPE - Igual cupom fisico */}
        <div style={{ fontSize: "8px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>CTRL:{numeroControle || String(venda.numero || 0).padStart(6, "0")}</span>
            <span>Op:{operador.nome.substring(0, 6).toUpperCase()}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>PDV:{String(caixa?.numero || 1).padStart(2, "0")}</span>
            <span>{formatDate(venda.data_venda)} {formatTime(venda.data_venda)}</span>
          </div>
        </div>
      </div>
    )
  }
)

ImpressaoCupom.displayName = "ImpressaoCupom"
