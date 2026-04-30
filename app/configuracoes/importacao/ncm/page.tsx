"use client"

import { ArrowLeft, Download, Copy, Check, Info } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { gerarExcel } from "@/lib/excel-utils"

export default function TemplateNCMPage() {
  const [copied, setCopied] = useState(false)
  const { toast } = useToast()

  const colunas = [
    { nome: "Codigo", tipo: "Texto", obrigatorio: "Sim", descricao: "Código NCM (formato: XX.XX.XX.XX ou XXXXXXXX)" },
    { nome: "Descricao", tipo: "Texto", obrigatorio: "Sim", descricao: "Descrição do NCM" },
  ]

  const copiarColunas = () => {
    const nomesColunas = colunas.map((c) => c.nome).join("\t")
    navigator.clipboard.writeText(nomesColunas)
    setCopied(true)
    toast({
      title: "Colunas copiadas!",
      description: "Cole diretamente na primeira linha do Excel",
    })
    setTimeout(() => setCopied(false), 2000)
  }

  const baixarTemplateExcel = () => {
    const headers = colunas.map((c) => c.nome)
    const exemplos = [
      ["01", "Animais vivos."],
      ["01.01", "Cavalos, asininos e muares, vivos."],
      ["0101.2", "- Cavalos:"],
      ["0101.21.00", "-- Reprodutores de raça pura"],
      ["0101.29.00", "-- Outros"],
      ["0101.30.00", "- Asininos"],
      ["0101.90.00", "- Outros"],
    ]

    gerarExcel(headers, exemplos, "template_ncm")

    toast({
      title: "Template baixado!",
      description: "Abra o arquivo no Excel e preencha os dados",
    })
  }

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/configuracoes/importacao">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Template de NCM</h1>
          <p className="text-muted-foreground mt-1">Estrutura da planilha para importação da tabela NCM</p>
        </div>
      </div>

      <Alert className="bg-indigo-50 border-indigo-200">
        <Info className="h-4 w-4 text-indigo-600" />
        <AlertDescription className="text-indigo-800">
          <strong>Importante:</strong> O NCM completo possui 8 dígitos. Códigos com menos de 8 dígitos são considerados 
          <strong> títulos</strong> ou <strong>subtítulos</strong> e serão exibidos apenas para referência, não podendo ser vinculados a produtos.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Estrutura da Planilha</CardTitle>
              <CardDescription>Colunas obrigatórias para importação da tabela NCM</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={copiarColunas}>
                {copied ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />}
                {copied ? "Copiado!" : "Copiar Colunas"}
              </Button>
              <Button onClick={baixarTemplateExcel}>
                <Download className="h-4 w-4 mr-2" />
                Baixar Template Excel
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome da Coluna</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Obrigatório</TableHead>
                <TableHead>Descrição</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {colunas.map((coluna) => (
                <TableRow key={coluna.nome}>
                  <TableCell className="font-mono">{coluna.nome}</TableCell>
                  <TableCell>{coluna.tipo}</TableCell>
                  <TableCell>
                    <span className="text-red-600 font-semibold">{coluna.obrigatorio}</span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{coluna.descricao}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Exemplo de Preenchimento</CardTitle>
          <CardDescription>Observe como os níveis hierárquicos são identificados pelo número de dígitos</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Codigo</TableHead>
                  <TableHead>Descricao</TableHead>
                  <TableHead>Tipo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow className="bg-slate-100">
                  <TableCell className="font-mono">01</TableCell>
                  <TableCell>Animais vivos.</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-slate-200 text-slate-700">Capítulo (2 dígitos)</Badge>
                  </TableCell>
                </TableRow>
                <TableRow className="bg-blue-50">
                  <TableCell className="font-mono">01.01</TableCell>
                  <TableCell>Cavalos, asininos e muares, vivos.</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-blue-100 text-blue-700">Posição (4 dígitos)</Badge>
                  </TableCell>
                </TableRow>
                <TableRow className="bg-purple-50">
                  <TableCell className="font-mono">0101.2</TableCell>
                  <TableCell>- Cavalos:</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="bg-purple-100 text-purple-700">Subposição (5-6 dígitos)</Badge>
                  </TableCell>
                </TableRow>
                <TableRow className="bg-emerald-50">
                  <TableCell className="font-mono font-bold">0101.21.00</TableCell>
                  <TableCell>-- Reprodutores de raça pura</TableCell>
                  <TableCell>
                    <Badge className="bg-emerald-500">NCM Completo (8 dígitos)</Badge>
                  </TableCell>
                </TableRow>
                <TableRow className="bg-emerald-50">
                  <TableCell className="font-mono font-bold">0101.29.00</TableCell>
                  <TableCell>-- Outros</TableCell>
                  <TableCell>
                    <Badge className="bg-emerald-500">NCM Completo (8 dígitos)</Badge>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Legenda de Cores na Importação</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-3 p-3 bg-slate-100 rounded-lg">
              <div className="w-4 h-4 bg-slate-400 rounded"></div>
              <div>
                <p className="font-medium">Capítulo</p>
                <p className="text-sm text-muted-foreground">2 dígitos - Título principal</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
              <div className="w-4 h-4 bg-blue-400 rounded"></div>
              <div>
                <p className="font-medium">Posição</p>
                <p className="text-sm text-muted-foreground">4 dígitos - Subtítulo nível 1</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-purple-50 rounded-lg">
              <div className="w-4 h-4 bg-purple-400 rounded"></div>
              <div>
                <p className="font-medium">Subposição</p>
                <p className="text-sm text-muted-foreground">5-6 dígitos - Subtítulo nível 2</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 bg-emerald-50 rounded-lg border-2 border-emerald-300">
              <div className="w-4 h-4 bg-emerald-500 rounded"></div>
              <div>
                <p className="font-medium text-emerald-700">NCM Completo</p>
                <p className="text-sm text-emerald-600">8 dígitos - Disponível para produtos</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-indigo-50 border-indigo-200">
        <CardHeader>
          <CardTitle className="text-indigo-900">Como Usar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-indigo-800">
          <p>
            <strong>1. Baixe o Template:</strong> Clique em "Baixar Template Excel" para obter um arquivo com exemplos.
          </p>
          <p>
            <strong>2. Prepare os Dados:</strong> Cole os dados da tabela NCM completa no arquivo Excel. As colunas devem ser "Codigo" e "Descricao".
          </p>
          <p>
            <strong>3. Importe:</strong> Faça o upload do arquivo na página de importação. O sistema identificará automaticamente os níveis hierárquicos.
          </p>
          <p>
            <strong>Importante:</strong> Apenas os NCMs com 8 dígitos ficarão disponíveis para vinculação aos produtos. Os títulos e subtítulos são apenas para organização e visualização.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
