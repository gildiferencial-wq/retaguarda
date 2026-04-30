"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export default function NFCeDiagnosticoPage() {
  const [vendaId, setVendaId] = useState("")
  const [empresaId, setEmpresaId] = useState("")
  const [resultado, setResultado] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  async function diagnosticar() {
    if (!vendaId || !empresaId) {
      alert("Informe venda_id e empresa_id")
      return
    }
    setLoading(true)
    try {
      const res = await fetch("/api/nfce/validar-xml", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ venda_id: vendaId, empresa_id: empresaId }),
      })
      const data = await res.json()
      setResultado(data)
    } catch (err: any) {
      setResultado({ erro: err.message })
    }
    setLoading(false)
  }

  return (
    <div className="container mx-auto p-6 max-w-6xl">
      <h1 className="text-2xl font-bold mb-6">Diagnostico NFC-e - Validar XML</h1>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Dados da Venda</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-4 items-end">
          <div className="flex-1">
            <Label>Venda ID (UUID)</Label>
            <Input value={vendaId} onChange={(e) => setVendaId(e.target.value)} placeholder="ID da venda" />
          </div>
          <div className="flex-1">
            <Label>Empresa ID (UUID)</Label>
            <Input value={empresaId} onChange={(e) => setEmpresaId(e.target.value)} placeholder="ID da empresa" />
          </div>
          <Button onClick={diagnosticar} disabled={loading}>
            {loading ? "Gerando..." : "Gerar XML de Diagnostico"}
          </Button>
        </CardContent>
      </Card>

      {resultado && (
        <>
          {resultado.erro && (
            <Card className="mb-4 border-red-300 bg-red-50">
              <CardContent className="pt-4">
                <p className="text-red-700 font-bold">Erro:</p>
                <pre className="text-sm text-red-600 whitespace-pre-wrap">{resultado.erro}</pre>
                {resultado.stack && <pre className="text-xs text-red-400 mt-2">{resultado.stack}</pre>}
              </CardContent>
            </Card>
          )}

          {resultado.problemas && (
            <Card className="mb-4">
              <CardHeader>
                <CardTitle>Problemas Detectados</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-1">
                  {resultado.problemas.map((p: string, i: number) => (
                    <li key={i} className={p.includes("ALERTA") ? "text-red-600 font-bold" : "text-foreground"}>
                      {p}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          {resultado.dados && (
            <Card className="mb-4">
              <CardHeader>
                <CardTitle>Dados Utilizados</CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="text-xs whitespace-pre-wrap bg-muted p-3 rounded overflow-auto max-h-60">
                  {JSON.stringify(resultado.dados, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}

          {resultado.xml_bruto && (
            <Card className="mb-4">
              <CardHeader>
                <CardTitle>XML Bruto (antes da assinatura)</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Chave: {resultado.chave_acesso} | Tamanho: {resultado.tamanho_xml} chars
                </p>
              </CardHeader>
              <CardContent>
                <textarea
                  readOnly
                  value={formatXml(resultado.xml_bruto)}
                  className="w-full h-96 font-mono text-xs bg-muted p-3 rounded border"
                />
                <Button
                  className="mt-2"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(resultado.xml_bruto)
                    alert("XML copiado!")
                  }}
                >
                  Copiar XML
                </Button>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function formatXml(xml: string): string {
  let formatted = ""
  let indent = ""
  xml.split(/>\s*</).forEach((node) => {
    if (node.match(/^\/\w/)) {
      indent = indent.substring(2)
    }
    formatted += indent + "<" + node + ">\n"
    if (node.match(/^<?\w[^>]*[^/]$/) && !node.startsWith("?") && !node.includes("![CDATA")) {
      indent += "  "
    }
  })
  return formatted.substring(1, formatted.length - 2)
}
