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

export default function ImportarFornecedoresPage() {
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
        // Tentar buscar primeiro em usuarios, depois em operadores
        const { data: usuario } = await supabase
          .from("usuarios")
          .select("empresa_id, empresas:empresa_id(nome_fantasia)")
          .eq("id", user.id)
          .single()
        
        if (usuario?.empresa_id) {
          setEmpresaId(usuario.empresa_id)
          setEmpresaNome((usuario.empresas as { nome_fantasia: string })?.nome_fantasia || "")
        } else {
          // Fallback para operadores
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
        .from("fornecedores")
        .delete()
        .eq("empresa_id", empresaId)
        .not("id", "is", null)
      
      if (deleteError) {
        console.error("[v0] Erro ao deletar fornecedores:", deleteError)
      }

      setProgresso(20)

      for (let i = 0; i < dados.length; i++) {
        const linha = dados[i]
        const numLinha = i + 2
        
        setProgresso(20 + Math.round((i / dados.length) * 75))
        
        try {
          // Validar campos obrigatórios
          const codigo = linha.codigo
          if (!codigo) {
            errosDetalhados.push({ linha: numLinha, campo: "codigo", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }

          const tipoPessoa = String(linha.tipo_pessoa || "J").toUpperCase()
          if (tipoPessoa !== "F" && tipoPessoa !== "J") {
            errosDetalhados.push({ linha: numLinha, campo: "tipo_pessoa", motivo: "Deve ser F (Física) ou J (Jurídica)" })
            erros++
            continue
          }

          const cpfCnpjOriginal = linha.cnpj_cpf || linha.cpf_cnpj || linha.cnpj || ""
          const cpfCnpjLimpo = String(cpfCnpjOriginal).replace(/[^\d]/g, "")
          if (!cpfCnpjLimpo) {
            errosDetalhados.push({ linha: numLinha, campo: "cnpj_cpf", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }

          const razaoSocial = linha.razao_social || linha.nome_razao_social
          if (!razaoSocial) {
            errosDetalhados.push({ linha: numLinha, campo: "razao_social", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }
          
          const nomeFantasia = linha.nome_fantasia || linha.fantasia
          const endereco = linha.logradouro || linha.endereco
          const uf = linha.estado || linha.uf

          const fornecedor = {
            empresa_id: empresaId,
            codigo: Number.parseInt(String(codigo)),
            tipo_pessoa: tipoPessoa,
            cpf_cnpj: cpfCnpjLimpo,
            razao_social: String(razaoSocial),
            nome_fantasia: nomeFantasia ? String(nomeFantasia) : null,
            email: linha.email ? String(linha.email) : null,
            telefone: linha.telefone ? String(linha.telefone) : null,
            celular: linha.celular ? String(linha.celular) : null,
            cep: linha.cep ? String(linha.cep) : null,
            endereco: endereco ? String(endereco) : null,
            numero: linha.numero ? String(linha.numero) : null,
            complemento: linha.complemento ? String(linha.complemento) : null,
            bairro: linha.bairro ? String(linha.bairro) : null,
            cidade: linha.cidade ? String(linha.cidade) : null,
            uf: uf ? String(uf) : null,
            ativo: String(linha.ativo || "S").toUpperCase() !== "N",
          }

          const { error } = await supabase.from("fornecedores").insert(fornecedor)
          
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
          <h1 className="text-3xl font-bold">Importar Fornecedores</h1>
          <p className="text-muted-foreground mt-1">Faça upload da planilha Excel com os dados dos fornecedores</p>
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
            Você precisa estar logado e vinculado a uma empresa para importar fornecedores.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert className="bg-purple-50 border-purple-200">
            <FileSpreadsheet className="h-4 w-4 text-purple-600" />
            <AlertDescription className="text-purple-800">
              Os fornecedores serão importados para a empresa: <strong>{empresaNome}</strong>
            </AlertDescription>
          </Alert>

          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              <strong>ATENÇÃO:</strong> Todos os fornecedores existentes serão removidos antes da importação. Esta ação é irreversível!
            </AlertDescription>
          </Alert>

          {success ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Importação Concluída!</h3>
                  <p className="text-muted-foreground mb-2">
                    <span className="text-green-600 font-semibold">{resultados.importados}</span> fornecedores importados com sucesso.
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
                    <Link href="/cadastros/fornecedores">
                      <Button>Ver Fornecedores</Button>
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
                  <Link href="/configuracoes/importacao/fornecedores">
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
