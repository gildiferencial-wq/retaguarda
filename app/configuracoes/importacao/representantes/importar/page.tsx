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

export default function ImportarRepresentantesPage() {
  const [file, setFile] = useState<File | null>(null)
  const [mode, setMode] = useState<"add" | "replace">("replace") // Sempre limpa a tabela antes de importar
  const [importing, setImporting] = useState(false)
  const [success, setSuccess] = useState(false)
  const [resultados, setResultados] = useState({ importados: 0, erros: 0 })
  const [listaErros, setListaErros] = useState<{ linha: number; campo: string; motivo: string }[]>([])
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [empresaNome, setEmpresaNome] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const supabase = createBrowserClient()

  useEffect(() => {
    const loadEmpresa = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      
      if (user) {
        console.log("[v0] Importacao Representantes - Usuario:", user.email, user.id)
        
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
          console.log("[v0] Empresa para importacao representantes:", companyUser.empresa_id)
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
      const dados = await lerExcel(file)
      
      if (dados.length === 0) {
        alert("Planilha vazia ou formato inválido")
        setImporting(false)
        return
      }

      if (mode === "replace") {
        console.log("[v0] MODO SUBSTITUIR - Deletando representantes APENAS da empresa:", empresaId)
        
        // Contar representantes antes
        const { count: countAntes } = await supabase
          .from("representantes")
          .select("*", { count: "exact", head: true })
          .eq("empresa_id", empresaId)
        
        console.log("[v0] Representantes da empresa ANTES de deletar:", countAntes)
        
        const { error: deleteError } = await supabase
          .from("representantes")
          .delete()
          .eq("empresa_id", empresaId)
          .not("id", "is", null)
        
        if (deleteError) {
          console.error("[v0] Erro ao deletar representantes:", deleteError)
        } else {
          console.log("[v0] Representantes da empresa deletados com sucesso!")
        }
        
        // Verificar outras empresas NAO afetadas
        const { count: countOutras } = await supabase
          .from("representantes")
          .select("*", { count: "exact", head: true })
          .neq("empresa_id", empresaId)
        
        console.log("[v0] Representantes de OUTRAS empresas (nao afetados):", countOutras)
      }

      for (let i = 0; i < dados.length; i++) {
        const linha = dados[i]
        const numLinha = i + 2 // +2 porque linha 1 é o cabeçalho e array começa em 0
        
        try {
          // Validar campos obrigatórios
          if (!linha.nome) {
            errosDetalhados.push({ linha: numLinha, campo: "nome", motivo: "Campo obrigatório não preenchido" })
            erros++
            continue
          }
          if (!linha.tipo) {
            errosDetalhados.push({ linha: numLinha, campo: "tipo", motivo: "Campo obrigatório não preenchido (EXTERNO ou BALCAO)" })
            erros++
            continue
          }

          // Verificar se usuario_app ja existe para outro representante
          let usuarioApp = linha.usuario_app || null
          if (usuarioApp) {
            const { data: existente } = await supabase
              .from("representantes")
              .select("id, empresa_id, codigo")
              .eq("usuario_app", usuarioApp)
              .maybeSingle()
            
            // Se existe e nao e o mesmo representante desta empresa, nao usar
            if (existente && (existente.empresa_id !== empresaId || existente.codigo !== Number.parseInt(linha.codigo))) {
              console.log("[v0] usuario_app ja existe para outro representante, ignorando:", usuarioApp)
              usuarioApp = null
            }
          }

          const representante = {
            empresa_id: empresaId,
            codigo: linha.codigo ? Number.parseInt(linha.codigo) : null,
            nome: linha.nome,
            email: linha.email || null,
            telefone: linha.telefone || null,
            tipo: linha.tipo?.toUpperCase() === "BALCAO" ? "BALCAO" : "EXTERNO",
            comissao_percentual: linha.comissao_percentual ? Number.parseFloat(linha.comissao_percentual) : 0,
            usuario_app: usuarioApp,
            ativo: linha.ativo?.toUpperCase() !== "N",
          }

          // Usar UPSERT: se existir (mesmo codigo+empresa), atualiza; se nao, insere
          // Isso evita erro de constraint e preserva relacionamentos existentes
          const { error } = await supabase
            .from("representantes")
            .upsert(representante, { 
              onConflict: "empresa_id,codigo",
              ignoreDuplicates: false 
            })
          
          if (error) {
            // Extrair o campo do erro se possível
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
          <h1 className="text-3xl font-bold">Importar Representantes</h1>
          <p className="text-muted-foreground mt-1">Faça upload da planilha Excel com os dados dos representantes/vendedores</p>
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
            Você precisa estar logado e vinculado a uma empresa para importar representantes.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <Alert className="bg-orange-50 border-orange-200">
            <FileSpreadsheet className="h-4 w-4 text-orange-600" />
            <AlertDescription className="text-orange-800">
              Os representantes serão importados para a empresa: <strong>{empresaNome}</strong>
            </AlertDescription>
          </Alert>

          {success ? (
            <Card>
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle2 className="h-16 w-16 text-green-600 mb-4" />
                  <h3 className="text-xl font-semibold mb-2">Importação Concluída!</h3>
                  <p className="text-muted-foreground mb-2">
                    <span className="text-green-600 font-semibold">{resultados.importados}</span> representantes importados com sucesso.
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
                    <Link href="/cadastros/representantes">
                      <Button>Ver Representantes</Button>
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
                          Os novos representantes serão adicionados sem remover os existentes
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
                          ATENÇÃO: Todos os representantes existentes serão removidos antes da importação
                        </p>
                      </div>
                    </div>
                  </RadioGroup>

                  {mode === "replace" && (
                    <Alert className="mt-4">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertDescription>
                        Esta ação é irreversível! Todos os representantes atuais serão permanentemente excluídos.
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
                    <Link href="/configuracoes/importacao/representantes">
                      <Button variant="outline">Ver Template</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}
