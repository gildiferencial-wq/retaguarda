"use client"
import { ArrowLeft, Download } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { gerarExcel } from "@/lib/excel-utils"
import { useToast } from "@/hooks/use-toast"

export default function TemplateFornecedoresPage() {
  const { toast } = useToast()

  const colunas = [
    { nome: "codigo", tipo: "Número", obrigatorio: "Sim", descricao: "Código único do fornecedor" },
    { nome: "tipo_pessoa", tipo: "Texto", obrigatorio: "Sim", descricao: "F (Física) ou J (Jurídica)" },
    { nome: "cnpj_cpf", tipo: "Texto", obrigatorio: "Sim", descricao: "CNPJ (14 dígitos) ou CPF (11 dígitos) sem pontuação" },
    { nome: "razao_social", tipo: "Texto", obrigatorio: "Sim", descricao: "Razão social do fornecedor" },
    { nome: "nome_fantasia", tipo: "Texto", obrigatorio: "Não", descricao: "Nome fantasia" },
    { nome: "email", tipo: "Email", obrigatorio: "Não", descricao: "Email de contato" },
    { nome: "telefone", tipo: "Texto", obrigatorio: "Não", descricao: "Telefone com DDD" },
    { nome: "celular", tipo: "Texto", obrigatorio: "Não", descricao: "Celular com DDD" },
    { nome: "contato_nome", tipo: "Texto", obrigatorio: "Não", descricao: "Nome do contato principal" },
    { nome: "cep", tipo: "Texto", obrigatorio: "Não", descricao: "CEP sem pontuação" },
    { nome: "logradouro", tipo: "Texto", obrigatorio: "Não", descricao: "Rua, avenida, etc" },
    { nome: "numero", tipo: "Texto", obrigatorio: "Não", descricao: "Número do endereço" },
    { nome: "complemento", tipo: "Texto", obrigatorio: "Não", descricao: "Complemento do endereço" },
    { nome: "bairro", tipo: "Texto", obrigatorio: "Não", descricao: "Bairro" },
    { nome: "cidade", tipo: "Texto", obrigatorio: "Não", descricao: "Nome da cidade" },
    { nome: "estado", tipo: "Texto", obrigatorio: "Não", descricao: "UF do estado (2 letras)" },
    { nome: "prazo_pagamento", tipo: "Número", obrigatorio: "Não", descricao: "Prazo de pagamento em dias" },
    { nome: "ativo", tipo: "Texto", obrigatorio: "Não", descricao: "S (Sim) ou N (Não). Padrão: S" },
  ]

  const baixarTemplateExcel = () => {
    const headers = colunas.map((c) => c.nome)
    const exemplo1 = [
      "1",
      "J",
      "12345678000190",
      "Distribuidora XYZ Ltda",
      "Distribuidora XYZ",
      "vendas@distribuidoraxyz.com",
      "1133334444",
      "11988776655",
      "Carlos Silva",
      "01310100",
      "Av Paulista",
      "500",
      "Andar 5",
      "Bela Vista",
      "São Paulo",
      "SP",
      "30",
      "S",
    ]
    const exemplo2 = [
      "2",
      "F",
      "12345678901",
      "João da Silva",
      "João Silva",
      "joao@email.com",
      "1144445555",
      "11999887766",
      "João",
      "04543011",
      "Av Brigadeiro",
      "1500",
      "",
      "Itaim",
      "São Paulo",
      "SP",
      "45",
      "S",
    ]

    gerarExcel(headers, [exemplo1, exemplo2], "template_fornecedores")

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
          <h1 className="text-3xl font-bold">Template de Fornecedores</h1>
          <p className="text-muted-foreground mt-1">Estrutura da planilha para importação de fornecedores</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Estrutura da Planilha</CardTitle>
              <CardDescription>Colunas obrigatórias e opcionais para importação de fornecedores</CardDescription>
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
                  <TableHead>codigo</TableHead>
                  <TableHead>tipo_pessoa</TableHead>
                  <TableHead>cnpj_cpf</TableHead>
                  <TableHead>razao_social</TableHead>
                  <TableHead>telefone</TableHead>
                  <TableHead>prazo_pagamento</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>1</TableCell>
                  <TableCell>J</TableCell>
                  <TableCell>12345678000190</TableCell>
                  <TableCell>Distribuidora XYZ Ltda</TableCell>
                  <TableCell>1133334444</TableCell>
                  <TableCell>30</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>2</TableCell>
                  <TableCell>F</TableCell>
                  <TableCell>12345678901</TableCell>
                  <TableCell>João da Silva</TableCell>
                  <TableCell>1144445555</TableCell>
                  <TableCell>45</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
