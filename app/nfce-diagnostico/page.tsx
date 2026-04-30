"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export default function NFCeDiagnostico() {
  const [resultado, setResultado] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [copiado, setCopiado] = useState("")

  async function gerarXML() {
    setLoading(true)
    setResultado(null)
    setCopiado("")
    try {
      const res = await fetch("/api/nfce/debug-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ buscar_ultima: true }),
      })
      const data = await res.json()
      setResultado(data)
    } catch (err: any) {
      setResultado({ erro: err.message })
    }
    setLoading(false)
  }

  function copiar(texto: string, label: string) {
    navigator.clipboard.writeText(texto)
    setCopiado(label)
    setTimeout(() => setCopiado(""), 3000)
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Diagnostico NFC-e</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Gera o XML da NFC-e SEM transmitir. Copie e valide no site da SEFAZ.
          </p>
        </div>
        <Button onClick={gerarXML} disabled={loading} size="lg">
          {loading ? "Gerando..." : "Gerar XML da Ultima Venda"}
        </Button>
      </div>

      {resultado?.erro && (
        <Card className="border-destructive">
          <CardContent className="pt-4">
            <p className="text-destructive font-medium">Erro: {resultado.erro}</p>
          </CardContent>
        </Card>
      )}

      {resultado?.sucesso && (
        <>
          {/* Dados da NFC-e */}
          <Card>
            <CardHeader><CardTitle>Dados Gerais</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <p><strong>Chave de Acesso:</strong></p>
                <p className="font-mono text-xs break-all">{resultado.chaveAcesso}</p>
              </div>
              <div>
                <p><strong>Numero NFC-e:</strong> {resultado.numeroNFCe}</p>
                <p><strong>Total Itens:</strong> {resultado.totalItens} | <strong>Total Pagamentos:</strong> {resultado.totalPagamentos}</p>
              </div>
            </CardContent>
          </Card>

          {/* Empresa */}
          <Card>
            <CardHeader><CardTitle>Empresa</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-1">
              <p><strong>Razao Social:</strong> {resultado.empresa?.razao_social}</p>
              <p><strong>CNPJ:</strong> {resultado.empresa?.cnpj} | <strong>UF:</strong> {resultado.empresa?.uf} | <strong>CRT:</strong> {resultado.empresa?.crt}</p>
              <p><strong>Ambiente:</strong> {resultado.empresa?.ambiente === "1" ? "PRODUCAO" : resultado.empresa?.ambiente === "2" ? "HOMOLOGACAO" : resultado.empresa?.ambiente} | <strong>Serie:</strong> {resultado.empresa?.serie}</p>
              <p><strong>Municipio (IBGE):</strong> {resultado.empresa?.municipio}</p>
              <p><strong>CSC:</strong> {resultado.empresa?.csc} | <strong>ID CSC:</strong> {resultado.empresa?.id_csc}</p>
            </CardContent>
          </Card>

          {/* Venda */}
          <Card>
            <CardHeader><CardTitle>Venda</CardTitle></CardHeader>
            <CardContent className="text-sm">
              <p><strong>ID:</strong> {resultado.venda?.id} | <strong>Total:</strong> R$ {resultado.venda?.total?.toFixed(2)} | <strong>CPF:</strong> {resultado.venda?.cpf}</p>
            </CardContent>
          </Card>

          {/* Itens */}
          <Card>
            <CardHeader><CardTitle>Itens ({resultado.totalItens})</CardTitle></CardHeader>
            <CardContent>
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-1">Codigo</th>
                    <th className="text-left p-1">Descricao</th>
                    <th className="text-left p-1">NCM</th>
                    <th className="text-left p-1">CFOP</th>
                    <th className="text-right p-1">Qtd</th>
                    <th className="text-right p-1">Unitario</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.itens?.map((item: any, i: number) => (
                    <tr key={i} className="border-b">
                      <td className="p-1">{item.cod}</td>
                      <td className="p-1">{item.desc}</td>
                      <td className="p-1 font-mono">{item.ncm || "SEM NCM"}</td>
                      <td className="p-1">{item.cfop}</td>
                      <td className="p-1 text-right">{item.qtd}</td>
                      <td className="p-1 text-right">{item.unit?.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Pagamentos */}
          <Card>
            <CardHeader><CardTitle>Pagamentos ({resultado.totalPagamentos})</CardTitle></CardHeader>
            <CardContent>
              <table className="w-full text-xs">
                <thead><tr className="border-b"><th className="text-left p-1">Tipo</th><th className="text-right p-1">Valor</th></tr></thead>
                <tbody>
                  {resultado.pagamentos?.map((p: any, i: number) => (
                    <tr key={i} className="border-b"><td className="p-1">{p.tipo}</td><td className="p-1 text-right">R$ {p.valor?.toFixed(2)}</td></tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* XML NFe (sem enviNFe wrapper) */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>XML NFe (sem envelope)</CardTitle>
              <Button variant="outline" size="sm" onClick={() => copiar(resultado.xmlNFe, "xmlNFe")}>
                {copiado === "xmlNFe" ? "Copiado!" : "Copiar"}
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="bg-zinc-900 text-green-400 p-4 rounded text-[10px] leading-tight overflow-x-auto max-h-72 whitespace-pre-wrap break-all font-mono">
                {resultado.xmlNFe}
              </pre>
            </CardContent>
          </Card>

          {/* XML enviNFe (o que a SEFAZ valida) */}
          <Card className="border-blue-300">
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>XML enviNFe (para validar na SEFAZ)</CardTitle>
              <Button variant="default" size="sm" onClick={() => copiar(resultado.xmlEnviNFe, "xmlEnviNFe")}>
                {copiado === "xmlEnviNFe" ? "Copiado!" : "Copiar enviNFe"}
              </Button>
            </CardHeader>
            <CardContent>
              <pre className="bg-zinc-900 text-yellow-300 p-4 rounded text-[10px] leading-tight overflow-x-auto max-h-72 whitespace-pre-wrap break-all font-mono">
                {resultado.xmlEnviNFe}
              </pre>
            </CardContent>
          </Card>

          {/* Instrucoes */}
          <Card className="bg-blue-50 dark:bg-blue-950">
            <CardContent className="pt-4">
              <p className="font-semibold">Como validar:</p>
              <ol className="list-decimal ml-4 text-sm space-y-1 mt-2">
                <li>Clique em <strong>"Copiar enviNFe"</strong> acima</li>
                <li>Acesse o validador: <a href="https://www.sefaz.rs.gov.br/NFE/NFE-VAL.aspx" target="_blank" rel="noopener noreferrer" className="text-blue-600 underline font-medium">Validador SEFAZ RS</a></li>
                <li>Cole o XML no campo e clique em <strong>Validar</strong></li>
                <li>O validador mostrara exatamente qual tag ou campo esta errado</li>
              </ol>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
