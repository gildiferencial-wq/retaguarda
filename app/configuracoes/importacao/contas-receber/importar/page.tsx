"use client"

import type React from "react"

import { ArrowLeft, Upload, AlertTriangle, CheckCircle2, FileSpreadsheet } from "lucide-react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createBrowserClient } from "@/lib/supabase/client"
import { lerExcel } from "@/lib/excel-utils"

function parseData(valor: any): string | null {
  if (!valor) return null
  
  // Se já for uma data válida do Excel (número)
  if (typeof valor === 'number') {
    const data = new Date((valor - 25569) * 86400 * 1000)
    return data.toISOString().split('T')[0]
  }
  
  // Se for string no formato DD/MM/AAAA
  const str = String(valor)
  if (str.includes('/')) {
    const partes = str.split('/')
    if (partes.length === 3) {
      return `${partes[2]}-${partes[1].padStart(2, '0')}-${partes[0].padStart(2, '0')}`
    }
  }
  
  return str
}

export default function ImportarContasReceberPage() {
  const [file, setFile] = useState<File | null>(null)
  const [importing, setImporting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [resultados, setResultados] = useState({ importados: 0, erros: 0 })
  const [listaErros, setListaErros] = useState<{ linha: number; campo: string; motivo: string }[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState<string>("")
  const [progresso, setProgresso] = useState(0)
  const [loading, setLoading] = useState(true)
  const supabase = createBrowserClient()

  useEffect(() => {
    const loadEmpresa = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id, empresas:empresa_id(nome_fantasia)")
          .eq("id", user.id)
          .single()
        
        if (operador) {
          setEmpresaId(operador.empresa_id)
          setEmpresaNome((operador.empresas as { nome_fantasia: string })?.nome_fantasia || "")
        }
      }
      setLoading(false)
    }
    loadEmpresa()
  }, [supabase])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
    }
  }

  const handleImport = async () => {
    if (!file || !empresaId) return

    setImporting(true)
    setProgresso(5)
    let importados = 0
    let erros = 0
    const errosDetalhados: { linha: number; campo: string; motivo: string }[] = []

    try {
      const dados = await lerExcel(file)
      
      if (dados.length === 0) {
        alert("Planilha vazia ou formato inválido")
        setImporting(false)
        return
      }

      setProgresso(10)

      // SEMPRE limpa a tabela antes de importar
      const { error: deleteError } = await supabase
        .from("contas_receber")
        .delete()
        .eq("empresa_id", empresaId)
        .not("id", "is", null)
      
      if (deleteError) {
        console.error("[v0] Erro ao deletar contas a receber:", deleteError)
      }

      setProgresso(15)

      // Buscar clientes para mapear CPF/CNPJ -> ID
      const { data: clientes } = await supabase
        .from("clientes")
        .select("id, cpf_cnpj, nome")
        .eq("empresa_id", empresaId)
      
      const mapaClientes: Record<string, { id: string; nome: string }> = {}
      if (clientes) {
        for (const cli of clientes) {
          if (cli.cpf_cnpj) {
            const cpfCnpjLimpo = cli.cpf_cnpj.replace(/[^\d]/g, "")
            mapaClientes[cpfCnpjLimpo] = { id: cli.id, nome: cli.nome || "" }
          }
        }
      }

      // Buscar filiais para mapear Código -> ID
      const { data: filiais } = await supabase
        .from("filiais")
        .select("id, codigo, nome")
        .eq("empresa_id", empresaId)
        .eq("ativa", true)
      
      const mapaFiliais: Record<string, string> = {}
      if (filiais) {
        for (const fil of filiais) {
          if (fil.codigo) {
            mapaFiliais[fil.codigo] = fil.id
          }
        }
      }

      setProgresso(20)

      for (let i = 0; i < dados.length; i++) {
        const linha = dados[i]
        const numLinha = i + 2
        
        setProgresso(20 + Math.round((i / dados.length) * 75))
        
        try {
          // Validar campos obrigatórios
          if (!linha.filial_codigo) {
            errosDetalhados.push({ linha: numLinha, campo: "filial_codigo", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }
          if (!linha.numero_titulo) {
            errosDetalhados.push({ linha: numLinha, campo: "numero_titulo", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }
          if (!linha.data_vencimento) {
            errosDetalhados.push({ linha: numLinha, campo: "data_vencimento", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }
          if (!linha.valor) {
            errosDetalhados.push({ linha: numLinha, campo: "valor", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }

          // Buscar filial pelo código
          const filialCodigo = String(linha.filial_codigo).padStart(3, "0")
          const filialId = mapaFiliais[filialCodigo]
          if (!filialId) {
            errosDetalhados.push({ linha: numLinha, campo: "filial_codigo", motivo: `Filial com código "${filialCodigo}" não encontrada` })
            erros++
            continue
          }

          // Buscar cliente pelo CPF/CNPJ
          let clienteId: string | null = null
          let clienteNome = ""
          if (linha.cliente_cpf_cnpj) {
            const cpfCnpjLimpo = String(linha.cliente_cpf_cnpj).replace(/[^\d]/g, "")
            const cliente = mapaClientes[cpfCnpjLimpo]
            if (cliente) {
              clienteId = cliente.id
              clienteNome = cliente.nome
            }
          }

          const status = String(linha.status || "ABERTO").toUpperCase()
          const valor = Number.parseFloat(String(linha.valor).replace(",", "."))

          const conta = {
            empresa_id: empresaId,
            filial_id: filialId,
            titulo: String(linha.numero_titulo),
            numero_bancario: linha.numero_bancario ? String(linha.numero_bancario) : null,
            cliente_id: clienteId,
            cliente_nome: clienteNome || linha.cliente_nome || null,
            data_emissao: parseData(linha.data_emissao) || parseData(linha.data_vencimento),
            data_vencimento: parseData(linha.data_vencimento),
            valor_documento: valor,
            valor_baixa: status === "PAGO" ? valor : null,
            data_baixa: status === "PAGO" ? parseData(linha.data_vencimento) : null,
            observacao: linha.descricao ? String(linha.descricao) : null,
            situacao: status === "PAGO" ? "PAGO" : "ABERTO",
          }

          const { error } = await supabase.from("contas_receber").insert(conta)
          
          if (error) {
            const campoMatch = error.message.match(/column "(\w+)"/)
            const campoErro = campoMatch ? campoMatch[1] : "registro"
            errosDetalhados.push({ linha: numLinha, campo: campoErro, motivo: error.message })
            erros++
          } else {
            importados++
          }
        } catch (err: any) {
          errosDetalhados.push({ linha: numLinha, campo: "sistema", motivo: err.message || "Erro desconhecido" })
          erros++
        }
      }

      setProgresso(100)
      setResultados({ importados, erros })
      setListaErros(errosDetalhados)
      setSuccess(true)
    } catch (err) {
      console.error("Erro na importação:", err)
      alert("Erro ao processar o arquivo. Verifique o formato.")
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="container mx-auto p-6 space-y-6 max-w-4xl">
      <div className="flex items-center gap-4">
        <Link href="/configuracoes/importacao">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Importar Contas a Receber</h1>
          <p className="text-muted-foreground mt-1">Faca upload da planilha Excel com os titulos a receber</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[200px]">
          <p className="text-muted-foreground">Carregando...</p>
        </div>
      ) : !empresaId ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Você precisa estar logado e vinculado a uma empresa para importar contas a receber.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert className="bg-green-50 border-green-200">
            <FileSpreadsheet className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">
              As contas a receber serão importadas para a empresa: <strong>{empresaNome}</strong>
            </AlertDescription>
          </Alert>

          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>ATENÇÃO:</strong> Todos os títulos a receber existentes serão removidos antes da importação. Esta ação é irreversível!
            </AlertDescription>
          </Alert>

          {success ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Importação Concluída!</h3>
                  <p className="text-muted-foreground mb-2">
                    <span className="text-green-600 font-semibold">{resultados.importados}</span> títulos importados com sucesso.
                  </p>
                  {resultados.erros > 0 && (
                    <div className="w-full max-w-2xl mb-4">
                      <p className="text-red-600 font-semibold mb-2">
                        {resultados.erros} registro(s) com erro:
                      </p>
                      <div className="max-h-60 overflow-y-auto border rounded-lg">
                        <table className="w-full text-sm">
                          <thead className="bg-muted sticky top-0">
                            <tr>
                              <th className="px-3 py-2 text-left">Linha</th>
                              <th className="px-3 py-2 text-left">Campo</th>
                              <th className="px-3 py-2 text-left">Motivo</th>
                            </tr>
                          </thead>
                          <tbody>
                            {listaErros.map((erro, idx) => (
                              <tr key={idx} className="border-t">
                                <td className="px-3 py-2">{erro.linha}</td>
                                <td className="px-3 py-2">{erro.campo}</td>
                                <td className="px-3 py-2 text-red-600">{erro.motivo}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <Link href="/financeiro/contas-receber">
                      <Button>Ver Contas a Receber</Button>
                    </Link>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSuccess(false)
                        setFile(null)
                        setProgresso(0)
                      }}
                    >
                      Nova Importação
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Upload da Planilha</CardTitle>
                <CardDescription>Selecione o arquivo Excel (.xlsx) para importar</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="border-2 border-dashed rounded-lg p-8 text-center">
                  <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleFileChange}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload">
                    <Button variant="outline" asChild>
                      <span>Selecionar Arquivo</span>
                    </Button>
                  </label>
                  {file && (
                    <p className="mt-4 text-sm text-muted-foreground">
                      Arquivo selecionado: <span className="font-semibold">{file.name}</span>
                    </p>
                  )}
                </div>

                {importing && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>Progresso</span>
                      <span>{progresso}%</span>
                    </div>
                    <div className="w-full bg-muted rounded-full h-2">
                      <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progresso}%` }} />
                    </div>
                  </div>
                )}

                <div className="flex gap-3">
                  <Button className="flex-1" disabled={!file || importing} onClick={handleImport}>
                    {importing ? "Importando..." : "Iniciar Importação"}
                  </Button>
                  <Link href="/configuracoes/importacao/contas-receber">
                    <Button variant="outline">Ver Template</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
