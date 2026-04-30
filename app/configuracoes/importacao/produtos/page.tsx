"use client"

import { ArrowLeft, Download, Copy, Check } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { gerarExcel } from "@/lib/excel-utils"

export default function TemplateProdutosPage() {
  const [copied, setCopied] = useState(false)
  const { toast } = useToast()

  const colunas = [
    { nome: "codigo", tipo: "Texto", obrigatorio: "Sim", descricao: "Código interno do produto" },
    { nome: "codigo_barras", tipo: "Texto", obrigatorio: "Não", descricao: "Código de barras (EAN)" },
    { nome: "descricao", tipo: "Texto", obrigatorio: "Sim", descricao: "Descrição completa do produto" },
    { nome: "descricao_resumida", tipo: "Texto", obrigatorio: "Não", descricao: "Descrição resumida para cupom" },
    { nome: "unidade", tipo: "Texto", obrigatorio: "Sim", descricao: "Unidade de medida (UN, KG, CX, etc)" },
    { nome: "preco_custo", tipo: "Número", obrigatorio: "Não", descricao: "Preço de custo em reais" },
    { nome: "preco_venda", tipo: "Número", obrigatorio: "Sim", descricao: "Preço de venda em reais" },
    { nome: "preco_atacado", tipo: "Número", obrigatorio: "Não", descricao: "Preço por atacado em reais" },
    { nome: "preco_oferta", tipo: "Número", obrigatorio: "Não", descricao: "Preço de oferta/promoção em reais" },
    { nome: "margem_lucro", tipo: "Número", obrigatorio: "Não", descricao: "Margem de lucro em percentual" },
    { nome: "estoque_atual", tipo: "Número", obrigatorio: "Não", descricao: "Quantidade em estoque. Padrão: 0" },
    { nome: "estoque_minimo", tipo: "Número", obrigatorio: "Não", descricao: "Estoque mínimo para alerta" },
    { nome: "ncm", tipo: "Texto", obrigatorio: "Não", descricao: "Código NCM (8 dígitos)" },
    { nome: "cest", tipo: "Texto", obrigatorio: "Não", descricao: "Código CEST (7 dígitos)" },
    { nome: "origem_mercadoria", tipo: "Número", obrigatorio: "Não", descricao: "0=Nacional, 1=Importação direta, etc" },
    { nome: "aliquota_icms", tipo: "Número", obrigatorio: "Não", descricao: "Alíquota ICMS em percentual" },
    { nome: "aliquota_pis", tipo: "Número", obrigatorio: "Não", descricao: "Alíquota PIS em percentual" },
    { nome: "aliquota_cofins", tipo: "Número", obrigatorio: "Não", descricao: "Alíquota COFINS em percentual" },
    { nome: "aliquota_ipi", tipo: "Número", obrigatorio: "Não", descricao: "Alíquota IPI em percentual" },
    { nome: "disponivel_pdv", tipo: "Texto", obrigatorio: "Não", descricao: "S (Sim) ou N (Não). Padrão: S" },
    { nome: "disponivel_balcao", tipo: "Texto", obrigatorio: "Não", descricao: "S (Sim) ou N (Não). Padrão: S" },
    { nome: "disponivel_app_vendas", tipo: "Texto", obrigatorio: "Não", descricao: "S (Sim) ou N (Não). Padrão: S" },
    { nome: "ativo", tipo: "Texto", obrigatorio: "Não", descricao: "S (Sim) ou N (Não). Padrão: S" },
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
    const exemplo1 = [
      "001",
      "7891234567890",
      "Arroz Tipo 1 - 5kg",
      "ARROZ 5KG",
      "UN",
      "15.00",
      "22.90",
      "20.90",
      "19.90",
      "52.67",
      "100",
      "20",
      "10063021",
      "1700100",
      "0",
      "18",
      "1.65",
      "7.60",
      "0",
      "S",
      "S",
      "S",
      "S",
    ]
    const exemplo2 = [
      "002",
      "7899876543210",
      "Feijão Carioca - 1kg",
      "FEIJAO 1KG",
      "UN",
      "6.50",
      "9.90",
      "8.90",
      "7.90",
      "52.31",
      "200",
      "50",
      "07133319",
      "1700300",
      "0",
      "18",
      "1.65",
      "7.60",
      "0",
      "S",
      "S",
      "S",
      "S",
    ]

    gerarExcel(headers, [exemplo1, exemplo2], "template_produtos")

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
          <h1 className="text-3xl font-bold">Template de Produtos</h1>
          <p className="text-muted-foreground mt-1">Estrutura da planilha para importação de produtos</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Estrutura da Planilha</CardTitle>
              <CardDescription>Colunas obrigatórias e opcionais para importação de produtos</CardDescription>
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
                    {coluna.obrigatorio === "Sim" ? (
                      <span className="text-red-600 font-semibold">{coluna.obrigatorio}</span>
                    ) : (
                      <span className="text-muted-foreground">{coluna.obrigatorio}</span>
                    )}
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
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>codigo</TableHead>
                  <TableHead>codigo_barras</TableHead>
                  <TableHead>descricao</TableHead>
                  <TableHead>unidade</TableHead>
                  <TableHead>preco_custo</TableHead>
                  <TableHead>preco_venda</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>001</TableCell>
                  <TableCell>7891234567890</TableCell>
                  <TableCell>Arroz Tipo 1 - 5kg</TableCell>
                  <TableCell>UN</TableCell>
                  <TableCell>15.00</TableCell>
                  <TableCell>22.90</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>002</TableCell>
                  <TableCell>7899876543210</TableCell>
                  <TableCell>Feijão Carioca - 1kg</TableCell>
                  <TableCell>UN</TableCell>
                  <TableCell>6.50</TableCell>
                  <TableCell>9.90</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-emerald-50 border-emerald-200">
        <CardHeader>
          <CardTitle className="text-emerald-900">Como Usar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-emerald-800">
          <p>
            <strong>Opção 1 - Baixar Template:</strong> Clique em "Baixar Template Excel" e abra o arquivo. Os
            cabeçalhos já estarão corretos.
          </p>
          <p>
            <strong>Opção 2 - Copiar Colunas:</strong> Clique em "Copiar Colunas" e cole (Ctrl+V) na primeira linha do
            seu Excel.
          </p>
          <p>
            <strong>Importante:</strong> Os produtos serão importados para a empresa do usuário logado. Mantenha os nomes das colunas exatamente como mostrado.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
