import {
  ArrowLeft,
  Download,
  Upload,
  FileSpreadsheet,
  Users,
  Building2,
  DollarSign,
  CreditCard,
  UserCheck,
  Package,
  FileText,
  Hash,
} from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"

export default function ImportacaoDadosPage() {
  const importacoes = [
    {
      titulo: "Produtos",
      descricao: "Importar cadastro de produtos",
      icone: Package,
      cor: "bg-emerald-500",
      arquivo: "template-produtos.xlsx",
    },
    {
      titulo: "Clientes",
      descricao: "Importar cadastro de clientes",
      icone: Users,
      cor: "bg-blue-500",
      arquivo: "template-clientes.xlsx",
    },
    {
      titulo: "Fornecedores",
      descricao: "Importar cadastro de fornecedores",
      icone: Building2,
      cor: "bg-purple-500",
      arquivo: "template-fornecedores.xlsx",
    },
    {
      titulo: "Contas a Receber",
      descricao: "Importar títulos a receber",
      icone: DollarSign,
      cor: "bg-green-500",
      arquivo: "template-contas-receber.xlsx",
    },
    {
      titulo: "Contas a Pagar",
      descricao: "Importar títulos a pagar",
      icone: CreditCard,
      cor: "bg-red-500",
      arquivo: "template-contas-pagar.xlsx",
    },
    {
      titulo: "Representantes",
      descricao: "Importar representantes externos",
      icone: UserCheck,
      cor: "bg-orange-500",
      arquivo: "template-representantes.xlsx",
    },
  ]

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/configuracoes">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Importação de Dados</h1>
          <p className="text-muted-foreground mt-1">Importe dados em massa através de planilhas Excel</p>
        </div>
      </div>

      <Alert>
        <FileSpreadsheet className="h-4 w-4" />
        <AlertDescription>
          Baixe o template correspondente, preencha os dados seguindo o formato especificado e faça o upload da planilha
          preenchida.
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {importacoes.map((importacao) => {
          const Icone = importacao.icone
          return (
            <Card key={importacao.titulo} className="hover:shadow-lg transition-shadow">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className={`${importacao.cor} p-2 rounded-lg`}>
                    <Icone className="h-5 w-5 text-white" />
                  </div>
                  <CardTitle className="text-lg">{importacao.titulo}</CardTitle>
                </div>
                <CardDescription>{importacao.descricao}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link
                  href={`/configuracoes/importacao/${importacao.arquivo.replace("template-", "").replace(".xlsx", "")}`}
                >
                  <Button variant="outline" className="w-full bg-transparent" size="sm">
                    <Download className="h-4 w-4 mr-2" />
                    Baixar Template
                  </Button>
                </Link>
                <Link
                  href={`/configuracoes/importacao/${importacao.arquivo.replace("template-", "").replace(".xlsx", "")}/importar`}
                >
                  <Button className="w-full" size="sm">
                    <Upload className="h-4 w-4 mr-2" />
                    Importar Planilha
                  </Button>
                </Link>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Card especial para importação de PDF */}
      <Card className="border-amber-200 bg-amber-50/30">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="bg-amber-500 p-2 rounded-lg">
              <FileText className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg">Importar Produtos de PDF</CardTitle>
              <CardDescription>Extraia produtos de tabelas em arquivos PDF (Tabela Acwreta)</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Link href="/configuracoes/importacao/produtos-pdf">
            <Button className="w-full">
              <FileText className="h-4 w-4 mr-2" />
              Importar de PDF
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Card para importação de NCM */}
      <Card className="border-indigo-200 bg-indigo-50/30">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="bg-indigo-500 p-2 rounded-lg">
              <Hash className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg">Importar Tabela NCM</CardTitle>
              <CardDescription>Importe a tabela completa de NCM (Nomenclatura Comum do Mercosul)</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          <Link href="/configuracoes/importacao/ncm">
            <Button variant="outline" className="w-full bg-transparent" size="sm">
              <Download className="h-4 w-4 mr-2" />
              Ver Estrutura / Template
            </Button>
          </Link>
          <Link href="/configuracoes/importacao/ncm/importar">
            <Button className="w-full bg-indigo-600 hover:bg-indigo-700" size="sm">
              <Upload className="h-4 w-4 mr-2" />
              Importar Planilha NCM
            </Button>
          </Link>
        </CardContent>
      </Card>

      {/* Card para importação de fotos de PDF */}
      <Card className="border-cyan-200 bg-cyan-50/30">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="bg-cyan-500 p-2 rounded-lg">
              <Package className="h-5 w-5 text-white" />
            </div>
            <div>
              <CardTitle className="text-lg">Importar Fotos de Produtos (PDF)</CardTitle>
              <CardDescription>Leia códigos de barras no PDF e grave as fotos nos produtos cadastrados</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Link href="/configuracoes/importacao/produtos-fotos-pdf">
            <Button className="w-full bg-cyan-600 hover:bg-cyan-700">
              <Upload className="h-4 w-4 mr-2" />
              Procurar e Gravar Fotos
            </Button>
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Instruções de Importação</CardTitle>
          <CardDescription>Siga estas orientações para garantir o sucesso da importação</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">1. Baixe o Template</h3>
            <p className="text-sm text-muted-foreground">
              Clique em "Baixar Template" no card correspondente para obter a planilha com as colunas corretas.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">2. Preencha os Dados</h3>
            <p className="text-sm text-muted-foreground">
              Não altere os nomes das colunas. Preencha os dados respeitando o formato especificado em cada coluna.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">3. Faça o Upload</h3>
            <p className="text-sm text-muted-foreground">
              Clique em "Importar Planilha" e selecione o arquivo preenchido. O sistema validará e importará os dados.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">4. Revise os Resultados</h3>
            <p className="text-sm text-muted-foreground">
              Após a importação, revise o relatório para verificar registros importados com sucesso e possíveis erros.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
