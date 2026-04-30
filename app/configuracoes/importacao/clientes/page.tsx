"use client"

import { ArrowLeft, Download, Copy, Check } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useState } from "react"
import { useToast } from "@/hooks/use-toast"
import { gerarExcel } from "@/lib/excel-utils"

export default function TemplateClientesPage() {
  const [copied, setCopied] = useState(false)
  const { toast } = useToast()

  const colunas = [
    { nome: "codigo", tipo: "Número", obrigatorio: "Não", descricao: "Código interno do cliente" },
    { nome: "codigo_vendedor", tipo: "Número", obrigatorio: "Não", descricao: "Código do vendedor/representante responsável" },
    { nome: "razao_social", tipo: "Texto", obrigatorio: "Sim", descricao: "Razão social ou nome do cliente" },
    { nome: "nome_fantasia", tipo: "Texto", obrigatorio: "Não", descricao: "Nome fantasia" },
    { nome: "cpf_cnpj", tipo: "Texto", obrigatorio: "Não", descricao: "CPF (11 dígitos) ou CNPJ (14 dígitos) sem pontuação" },
    { nome: "tipo_pessoa", tipo: "Texto", obrigatorio: "Não", descricao: "F (Física) ou J (Jurídica). Detectado automaticamente pelo CPF/CNPJ" },
    { nome: "email", tipo: "Email", obrigatorio: "Não", descricao: "Email de contato" },
    { nome: "telefone", tipo: "Texto", obrigatorio: "Não", descricao: "Telefone com DDD" },
    { nome: "celular", tipo: "Texto", obrigatorio: "Não", descricao: "Celular com DDD" },
    { nome: "cep", tipo: "Texto", obrigatorio: "Não", descricao: "CEP sem pontuação" },
    { nome: "endereco", tipo: "Texto", obrigatorio: "Não", descricao: "Rua, avenida, etc" },
    { nome: "numero", tipo: "Texto", obrigatorio: "Não", descricao: "Número do endereço" },
    { nome: "complemento", tipo: "Texto", obrigatorio: "Não", descricao: "Complemento do endereço" },
    { nome: "bairro", tipo: "Texto", obrigatorio: "Não", descricao: "Bairro" },
    { nome: "cidade", tipo: "Texto", obrigatorio: "Não", descricao: "Nome da cidade" },
    { nome: "uf", tipo: "Texto", obrigatorio: "Não", descricao: "UF do estado (2 letras)" },
    { nome: "limite_credito", tipo: "Número", obrigatorio: "Não", descricao: "Limite de crédito em reais" },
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
      "1001",
      "",
      "João Silva",
      "",
      "12345678901",
      "",
      "joao@email.com",
      "11987654321",
      "11999887766",
      "01310100",
      "Av Paulista",
      "1000",
      "",
      "Bela Vista",
      "São Paulo",
      "SP",
      "5000.00",
      "S",
    ]
    const exemplo2 = [
      "1002",
      "",
      "Empresa ABC Ltda",
      "ABC Comércio",
      "12345678000190",
      "",
      "contato@empresaabc.com",
      "1133334444",
      "11988776655",
      "04543011",
      "Av Brigadeiro",
      "2000",
      "Sala 10",
      "Itaim",
      "São Paulo",
      "SP",
      "50000.00",
      "S",
    ]

    gerarExcel(headers, [exemplo1, exemplo2], "template_clientes")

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
          <h1 className="text-3xl font-bold">Template de Clientes</h1>
          <p className="text-muted-foreground mt-1">Estrutura da planilha para importação de clientes</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Estrutura da Planilha</CardTitle>
              <CardDescription>Colunas obrigatórias e opcionais para importação de clientes</CardDescription>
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
                  <TableHead>codigo_vendedor</TableHead>
                  <TableHead>razao_social</TableHead>
                  <TableHead>cpf_cnpj</TableHead>
                  <TableHead>tipo_pessoa</TableHead>
                  <TableHead>email</TableHead>
                  <TableHead>limite_credito</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>1001</TableCell>
                  <TableCell>5</TableCell>
                  <TableCell>João Silva</TableCell>
                  <TableCell>12345678901</TableCell>
                  <TableCell>F</TableCell>
                  <TableCell>joao@email.com</TableCell>
                  <TableCell>5000.00</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>1002</TableCell>
                  <TableCell>5</TableCell>
                  <TableCell>Empresa ABC Ltda</TableCell>
                  <TableCell>12345678000190</TableCell>
                  <TableCell>J</TableCell>
                  <TableCell>contato@empresaabc.com</TableCell>
                  <TableCell>50000.00</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
          <CardTitle className="text-blue-900">Como Usar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-blue-800">
          <p>
            <strong>Opção 1 - Baixar Template:</strong> Clique em "Baixar Template Excel" e abra o arquivo. Os
            cabeçalhos já estarão corretos.
          </p>
          <p>
            <strong>Opção 2 - Copiar Colunas:</strong> Clique em "Copiar Colunas" e cole (Ctrl+V) na primeira linha do
            seu Excel.
          </p>
          <p>
            <strong>Importante:</strong> Mantenha os nomes das colunas exatamente como mostrado na tabela acima.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
