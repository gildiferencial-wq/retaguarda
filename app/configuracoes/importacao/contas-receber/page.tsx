"use client"

import { ArrowLeft, Download } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { gerarExcel } from "@/lib/excel-utils"
import { useToast } from "@/hooks/use-toast"

export default function TemplateContasReceberPage() {
  const { toast } = useToast()

  const colunas = [
    { nome: "filial_codigo", tipo: "Texto", obrigatorio: "Sim", descricao: "Código da filial (ex: 001, 002)" },
    {
      nome: "cliente_cpf_cnpj",
      tipo: "Texto",
      obrigatorio: "Não",
      descricao: "CPF/CNPJ do cliente (11 ou 14 dígitos)",
    },
    { nome: "cliente_nome", tipo: "Texto", obrigatorio: "Não", descricao: "Nome do cliente (se não tiver CPF/CNPJ cadastrado)" },
    { nome: "numero_titulo", tipo: "Texto", obrigatorio: "Sim", descricao: "Número único do título" },
    { nome: "numero_bancario", tipo: "Texto", obrigatorio: "Não", descricao: "Número bancário/nosso número" },
    { nome: "data_emissao", tipo: "Data", obrigatorio: "Sim", descricao: "Data de emissão (DD/MM/AAAA)" },
    { nome: "data_vencimento", tipo: "Data", obrigatorio: "Sim", descricao: "Data de vencimento (DD/MM/AAAA)" },
    { nome: "valor", tipo: "Número", obrigatorio: "Sim", descricao: "Valor do título em reais" },
    { nome: "descricao", tipo: "Texto", obrigatorio: "Não", descricao: "Descrição ou observação" },
    { nome: "status", tipo: "Texto", obrigatorio: "Não", descricao: "ABERTO ou PAGO. Padrão: ABERTO" },
  ]

  const baixarTemplateExcel = () => {
    const headers = colunas.map((c) => c.nome)
    const exemplo1 = ["001", "12345678901", "João da Silva", "001/2026", "", "01/01/2026", "31/01/2026", "1500.00", "Venda de produtos", "ABERTO"]
    const exemplo2 = [
      "002",
      "12345678000190",
      "Empresa XYZ Ltda",
      "002/2026",
      "12345",
      "05/01/2026",
      "05/02/2026",
      "8500.00",
      "Prestação de serviços",
      "PAGO",
    ]

    gerarExcel(headers, [exemplo1, exemplo2], "template_contas_receber")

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
          <h1 className="text-3xl font-bold">Template de Contas a Receber</h1>
          <p className="text-muted-foreground mt-1">Estrutura da planilha para importação de títulos a receber</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Estrutura da Planilha</CardTitle>
              <CardDescription>Colunas obrigatórias e opcionais para importação de contas a receber</CardDescription>
            </div>
            <Button onClick={baixarTemplateExcel}>
              <Download className="h-4 w-4 mr-2" />
              Baixar Template Excel
            </Button>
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
                  <TableHead>filial_codigo</TableHead>
                  <TableHead>cliente_cpf_cnpj</TableHead>
                  <TableHead>numero_titulo</TableHead>
                  <TableHead>data_vencimento</TableHead>
                  <TableHead>valor</TableHead>
                  <TableHead>status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>001</TableCell>
                  <TableCell>12345678901</TableCell>
                  <TableCell>001/2026</TableCell>
                  <TableCell>31/01/2026</TableCell>
                  <TableCell>1500.00</TableCell>
                  <TableCell>ABERTO</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>002</TableCell>
                  <TableCell>12345678000190</TableCell>
                  <TableCell>002/2026</TableCell>
                  <TableCell>05/02/2026</TableCell>
                  <TableCell>8500.00</TableCell>
                  <TableCell>PAGO</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
