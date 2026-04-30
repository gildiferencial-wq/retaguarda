"use client"

import type React from "react"

import { ArrowLeft, Upload, AlertTriangle, CheckCircle2, FileSpreadsheet } from "lucide-react"
import Link from "next/link"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { createBrowserClient } from "@/lib/supabase/client"
import { lerExcel } from "@/lib/excel-utils"

export default function ImportarClientesPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<"add" | "replace">("replace") // Sempre limpa a tabela antes de importar
  const [importing, setImporting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [resultados, setResultados] = useState({ importados: 0, erros: 0 })
  const [listaErros, setListaErros] = useState<{ linha: number; campo: string; motivo: string }[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState<string>("")
  const [progresso, setProgresso] = useState(0)
  const [totalRegistros, setTotalRegistros] = useState(0)
  const [registrosProcessados, setRegistrosProcessados] = useState(0)
  const [loading, setLoading] = useState(true)
  const supabase = createBrowserClient()

  useEffect(() => {
    // Buscar empresa_id do usuário logado via company_users
    const loadEmpresa = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        console.log("[v0] Importacao Clientes - Usuario:", user.email, user.id)
        
        // CORRECAO: Buscar via company_users (tabela correta)
        const { data: companyUser, error: cuError } = await supabase
          .from("company_users")
          .select("empresa_id, empresas:empresa_id(nome_fantasia)")
          .eq("user_id", user.id)
          .maybeSingle()
        
        console.log("[v0] CompanyUser:", companyUser, "Erro:", cuError)
        
        if (companyUser?.empresa_id) {
          setEmpresaId(companyUser.empresa_id)
          setEmpresaNome((companyUser.empresas as { nome_fantasia: string })?.nome_fantasia || "")
          console.log("[v0] Empresa para importacao clientes:", companyUser.empresa_id)
        } else {
          // Fallback para operadores (PDV)
          const { data: operador } = await supabase
            .from("operadores")
            .select("empresa_id, empresas:empresa_id(nome_fantasia)")
            .eq("id", user.id)
            .maybeSingle()
          
          if (operador?.empresa_id) {
            setEmpresaId(operador.empresa_id)
            setEmpresaNome((operador.empresas as { nome_fantasia: string })?.nome_fantasia || "")
          } else {
            console.log("[v0] ERRO: Usuario sem empresa vinculada!")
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
    let importados = 0
    let erros = 0
    const errosDetalhados: { linha: number; campo: string; motivo: string }[] = []

    try {
      // Ler o arquivo Excel
      const dados = await lerExcel(file)
      
      if (dados.length === 0) {
        alert("Planilha vazia ou formato inválido")
        setImporting(false)
        return
      }

      setTotalRegistros(dados.length)
      setProgresso(5)

      // Se modo substituir, deletar clientes APENAS da empresa do usuario
      if (mode === "replace") {
        console.log("[v0] MODO SUBSTITUIR - Deletando clientes APENAS da empresa:", empresaId)
        
        // Contar clientes antes
        const { count: countAntes } = await supabase
          .from("clientes")
          .select("*", { count: "exact", head: true })
          .eq("empresa_id", empresaId)
        
        console.log("[v0] Clientes da empresa ANTES de deletar:", countAntes)
        
        const { error: deleteError } = await supabase
          .from("clientes")
          .delete()
          .eq("empresa_id", empresaId)
          .not("id", "is", null)
        
        if (deleteError) {
          console.error("[v0] Erro ao deletar clientes:", deleteError)
        } else {
          console.log("[v0] Clientes da empresa deletados com sucesso!")
        }
        
        // Verificar outras empresas NAO afetadas
        const { count: countOutras } = await supabase
          .from("clientes")
          .select("*", { count: "exact", head: true })
          .neq("empresa_id", empresaId)
        
        console.log("[v0] Clientes de OUTRAS empresas (nao afetados):", countOutras)
      }

      setProgresso(10)

      // Buscar todos os representantes para mapear codigo -> id
      const { data: representantes } = await supabase
        .from("representantes")
        .select("id, codigo")
        .eq("empresa_id", empresaId)
      
      const mapaVendedores: Record<number, string> = {}
      if (representantes) {
        for (const rep of representantes) {
          if (rep.codigo) {
            mapaVendedores[rep.codigo] = rep.id
          }
        }
      }

      setProgresso(15)

      // Preparar todos os clientes válidos para inserção em lote
      const clientesValidos: any[] = []
      const linhasClientes: number[] = [] // Para rastrear qual linha corresponde a qual cliente
      
      for (let i = 0; i < dados.length; i++) {
        const linha = dados[i]
        const numLinha = i + 2
        
        // Validar campos obrigatórios - apenas razao_social é obrigatório
        // Aceitar tanto "razao_social" quanto "nome_razao_social" da planilha
        const razaoSocial = linha.razao_social || linha.nome_razao_social
        if (!razaoSocial) {
          errosDetalhados.push({ linha: numLinha, campo: "razao_social", motivo: "Campo obrigatório não preenchido" })
          erros++
          continue
        }

        // Buscar vendedor_id pelo codigo_vendedor
        let vendedorId: string | null = null
        if (linha.codigo_vendedor) {
          const codigoVendedor = Number.parseInt(String(linha.codigo_vendedor))
          vendedorId = mapaVendedores[codigoVendedor] || null
        }

        // Limpar CPF/CNPJ (campo opcional)
        const cpfCnpjOriginal = linha.cpf_cnpj || ""
        const cpfCnpjLimpo = String(cpfCnpjOriginal).replace(/[^\d]/g, "")
        
        // Determinar tipo_pessoa automaticamente
        let tipoPessoa = "F"
        if (linha.tipo_pessoa) {
          tipoPessoa = String(linha.tipo_pessoa).toUpperCase()
        } else if (cpfCnpjLimpo.length === 14) {
          tipoPessoa = "J"
        }
        
        const ativo = String(linha.ativo || "S").toUpperCase()
        
        // Aceitar tanto "nome_fantasia" quanto "fantasia" da planilha
        const nomeFantasia = linha.nome_fantasia || linha.fantasia
        
        // Aceitar tanto "logradouro" quanto "endereco" da planilha
        const endereco = linha.logradouro || linha.endereco
        
        // Aceitar tanto "estado" quanto "uf" da planilha
        const uf = linha.estado || linha.uf

        clientesValidos.push({
          empresa_id: empresaId,
          codigo: linha.codigo ? Number.parseInt(String(linha.codigo)) : null,
          vendedor_id: vendedorId,
          nome_razao_social: String(razaoSocial),
          fantasia: nomeFantasia ? String(nomeFantasia) : null,
          cpf_cnpj: cpfCnpjLimpo || null,
          tipo_pessoa: tipoPessoa === "J" ? "J" : "F",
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
          limite_credito: linha.limite_credito ? Number.parseFloat(String(linha.limite_credito)) : 0,
          ativo: ativo !== "N",
        })
        linhasClientes.push(numLinha)
      }

      setProgresso(25)

      // Usar UPSERT em lotes de 100 para melhor performance
      // UPSERT: se existir (mesmo codigo+empresa), atualiza; se nao, insere
      const TAMANHO_LOTE = 100
      const totalLotes = Math.ceil(clientesValidos.length / TAMANHO_LOTE)
      
      for (let lote = 0; lote < totalLotes; lote++) {
        const inicio = lote * TAMANHO_LOTE
        const fim = Math.min(inicio + TAMANHO_LOTE, clientesValidos.length)
        const loteClientes = clientesValidos.slice(inicio, fim)
        const loteLinhas = linhasClientes.slice(inicio, fim)
        
        try {
          const { error } = await supabase
            .from("clientes")
            .upsert(loteClientes, { 
              onConflict: "empresa_id,codigo",
              ignoreDuplicates: false 
            })
          
          if (error) {
            // Se erro no lote, tentar inserir um por um para identificar o problema
            for (let j = 0; j < loteClientes.length; j++) {
              const { error: errIndividual } = await supabase
                .from("clientes")
                .upsert(loteClientes[j], { 
                  onConflict: "empresa_id,codigo",
                  ignoreDuplicates: false 
                })
              if (errIndividual) {
                const campoMatch = errIndividual.message.match(/column "(\w+)"/)
                const campoErro = campoMatch ? campoMatch[1] : "registro"
                errosDetalhados.push({ linha: loteLinhas[j], campo: campoErro, motivo: errIndividual.message })
                erros++
              } else {
                importados++
              }
            }
          } else {
            importados += loteClientes.length
          }
        } catch (err: any) {
          // Se erro no lote, registrar erro para cada item
          for (let j = 0; j < loteClientes.length; j++) {
            errosDetalhados.push({ linha: loteLinhas[j], campo: "sistema", motivo: err.message || "Erro desconhecido" })
            erros++
          }
        }
        
        // Atualizar progresso
        const progressoAtual = 25 + Math.round(((lote + 1) / totalLotes) * 70)
        setProgresso(progressoAtual)
        setRegistrosProcessados(fim)
      }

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
          <h1 className="text-3xl font-bold">Importar Clientes</h1>
          <p className="text-muted-foreground mt-1">Faça upload da planilha Excel com os dados dos clientes</p>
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
            Você precisa estar logado e vinculado a uma empresa para importar clientes.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert className="bg-blue-50 border-blue-200">
            <FileSpreadsheet className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              Os clientes serão importados para a empresa: <strong>{empresaNome}</strong>
            </AlertDescription>
          </Alert>

          {success ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Importação Concluída!</h3>
                  <p className="text-muted-foreground mb-2">
                    <span className="text-green-600 font-semibold">{resultados.importados}</span> clientes importados com sucesso.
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
                    <Link href="/cadastros/clientes">
                      <Button>Ver Clientes</Button>
                    </Link>
                    <Button
                      variant="outline"
                      onClick={() => {
                        setSuccess(false)
                        setFile(null)
                      }}
                    >
                      Nova Importação
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Modo de Importação</CardTitle>
                  <CardDescription>Escolha como os dados serão importados</CardDescription>
                </CardHeader>
                <CardContent>
                  <RadioGroup value={mode} onValueChange={(value) => setMode(value as "add" | "replace")}>
                    <div className="flex items-start space-x-3 space-y-0 rounded-md border p-4">
                      <RadioGroupItem value="add" id="add" />
                      <div className="space-y-1 leading-none flex-1">
                        <Label htmlFor="add" className="font-semibold text-base cursor-pointer">
                          Adicionar aos Dados Existentes
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          Os novos clientes serão adicionados sem remover os existentes
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start space-x-3 space-y-0 rounded-md border p-4">
                      <RadioGroupItem value="replace" id="replace" />
                      <div className="space-y-1 leading-none flex-1">
                        <Label htmlFor="replace" className="font-semibold text-base cursor-pointer">
                          Substituir Todos os Dados
                        </Label>
                        <p className="text-sm text-muted-foreground">
                          ATENÇÃO: Todos os clientes existentes serão removidos antes da importação
                        </p>
                      </div>
                    </div>
                  </RadioGroup>

                  {mode === "replace" && (
                    <Alert className="mt-4">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        Esta ação é irreversível! Todos os clientes atuais serão permanentemente excluídos.
                      </AlertDescription>
                    </Alert>
                  )}
                </CardContent>
              </Card>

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

                  <div className="flex gap-3">
                    <Button className="flex-1" disabled={!file || importing} onClick={handleImport}>
                      {importing ? "Importando..." : "Iniciar Importação"}
                    </Button>
                  </div>

                  {importing && (
                    <div className="space-y-3 mt-4">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Progresso da importação</span>
                        <span className="font-medium">{progresso}%</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                        <div 
                          className="bg-primary h-full rounded-full transition-all duration-300"
                          style={{ width: `${progresso}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground">
                        <span>{registrosProcessados} de {totalRegistros} registros processados</span>
                        <span>Lote de 100 registros por vez</span>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
              <div className="flex gap-3 mt-4">
                <Link href="/configuracoes/importacao/clientes">
                  <Button variant="outline">Ver Template</Button>
                </Link>
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}
