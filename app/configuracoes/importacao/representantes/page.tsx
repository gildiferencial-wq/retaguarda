"use client"

import { ArrowLeft, Download } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { gerarExcel } from "@/lib/excel-utils"
import { useToast } from "@/hooks/use-toast"

export default function TemplateRepresentantesPage() {
  const { toast } = useToast()

  const colunas = [
    { nome: "codigo", tipo: "Número", obrigatorio: "Não", descricao: "Código interno do representante/vendedor" },
    { nome: "nome", tipo: "Texto", obrigatorio: "Sim", descricao: "Nome completo do representante" },
    { nome: "email", tipo: "Email", obrigatorio: "Não", descricao: "Email de contato" },
    { nome: "telefone", tipo: "Texto", obrigatorio: "Não", descricao: "Telefone com DDD" },
    { nome: "tipo", tipo: "Texto", obrigatorio: "Sim", descricao: "EXTERNO ou BALCAO" },
    {
      nome: "comissao_percentual",
      tipo: "Número",
      obrigatorio: "Não",
      descricao: "Percentual de comissão (ex: 5 para 5%)",
    },
    {
      nome: "usuario_app",
      tipo: "Texto",
      obrigatorio: "Não",
      descricao: "Usuário para acesso ao app (somente externos)",
    },
    { nome: "ativo", tipo: "Texto", obrigatorio: "Não", descricao: "S (Sim) ou N (Não). Padrão: S" },
  ]

  const baixarTemplateExcel = () => {
    const headers = colunas.map((c) => c.nome)
    const exemplo1 = ["1", "José Silva", "jose@email.com", "11987654321", "EXTERNO", "5.00", "jose.silva", "S"]
    const exemplo2 = ["2", "Maria Santos", "maria@email.com", "11988887777", "BALCAO", "3.50", "maria.santos", "S"]

    gerarExcel(headers, [exemplo1, exemplo2], "template_representantes")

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
          <h1 className="text-3xl font-bold">Template de Representantes</h1>
          <p className="text-muted-foreground mt-1">Estrutura da planilha para importação de representantes</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Estrutura da Planilha</CardTitle>
              <CardDescription>Colunas obrigatórias e opcionais para importação de representantes</CardDescription>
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
                  <TableHead>nome</TableHead>
                  <TableHead>email</TableHead>
                  <TableHead>telefone</TableHead>
                  <TableHead>tipo</TableHead>
                  <TableHead>comissao_percentual</TableHead>
                  <TableHead>usuario_app</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <TableRow>
                  <TableCell>1</TableCell>
                  <TableCell>José Silva</TableCell>
                  <TableCell>jose@email.com</TableCell>
                  <TableCell>11987654321</TableCell>
                  <TableCell>EXTERNO</TableCell>
                  <TableCell>5.00</TableCell>
                  <TableCell>jose.silva</TableCell>
                </TableRow>
                <TableRow>
                  <TableCell>2</TableCell>
                  <TableCell>Maria Santos</TableCell>
                  <TableCell>maria@email.com</TableCell>
                  <TableCell>11988887777</TableCell>
                  <TableCell>BALCAO</TableCell>
                  <TableCell>3.50</TableCell>
                  <TableCell>maria.santos</TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
