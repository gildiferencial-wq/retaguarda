"use client"

import React, { useState, useEffect, useRef } from "react"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Upload, Shield, CheckCircle, AlertTriangle, Trash2, Eye, EyeOff, Save, Building2 } from "lucide-react"
import Link from "next/link"

interface Certificado {
  id: number
  nome_arquivo: string
  validade_inicio: string
  validade_fim: string
  cnpj_certificado: string
  razao_social_certificado: string
  tipo: string
  ativo: boolean
  ultima_consulta_sefaz: string | null
  filial_id: string | null
  senha_certificado: string | null
}

interface Filial {
  id: string
  razao_social: string
  nome_fantasia: string
  cnpj: string
}

export default function CertificadoDigitalPage() {
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  )

  const [certificados, setCertificados] = useState<Certificado[]>([])
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [filialSelecionada, setFilialSelecionada] = useState<string>("")
  const [certificadoAtual, setCertificadoAtual] = useState<Certificado | null>(null)
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [salvandoSenha, setSalvandoSenha] = useState(false)
  const [senha, setSenha] = useState("")
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [erro, setErro] = useState("")
  const [sucesso, setSucesso] = useState("")
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    carregarFiliais()
    carregarCertificados()
  }, [])

  useEffect(() => {
    // Quando a filial muda, encontrar o certificado correspondente
    if (filialSelecionada && certificados.length > 0) {
      const cert = certificados.find(c => c.filial_id === filialSelecionada)
      setCertificadoAtual(cert || null)
    } else if (filialSelecionada === "" && certificados.length > 0) {
      // Certificado sem filial (geral)
      const cert = certificados.find(c => !c.filial_id)
      setCertificadoAtual(cert || null)
    }
  }, [filialSelecionada, certificados])

  async function carregarFiliais() {
    // Primeiro, pegar a empresa do usuario logado
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    
    // Buscar empresa_id via company_users (padrao do sistema)
    let empId: string | null = null
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .maybeSingle()

    if (companyUser?.empresa_id) {
      empId = companyUser.empresa_id
    } else {
      // Fallback para operadores (usa id, nao user_id)
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("id", user.id)
        .maybeSingle()
      if (operador?.empresa_id) empId = operador.empresa_id
    }
    
    if (!empId) return
    
    // Buscar as filiais da empresa do usuario
    // Tabela filiais usa: nome (nao razao_social), ativa (nao ativo)
    const { data, error } = await supabase
      .from("filiais")
      .select("id, nome, cnpj, codigo")
      .eq("empresa_id", empId)
      .eq("ativa", true)
      .order("nome")
    
    if (data && data.length > 0) {
      // Mapear para formato esperado pelo componente
      const filiaisMapeadas = data.map(f => ({
        id: f.id,
        razao_social: f.nome,
        nome_fantasia: f.nome,
        cnpj: f.cnpj,
        codigo: f.codigo
      }))
      setFiliais(filiaisMapeadas)
      setFilialSelecionada(filiaisMapeadas[0].id)
    } else {
      // Se nao tem filiais cadastradas, buscar a empresa principal como fallback
      const { data: empresa } = await supabase
        .from("empresas")
        .select("id, razao_social, nome_fantasia, cnpj")
        .eq("id", empId)
        .single()
      
      if (empresa) {
        setFiliais([empresa])
        setFilialSelecionada(empresa.id)
      }
    }
  }

  async function carregarCertificados() {
    setLoading(true)
    const { data } = await supabase
      .from("certificado_digital")
      .select("*")
      .eq("ativo", true)
      .order("created_at", { ascending: false })
    
    if (data) {
      setCertificados(data)
    }
    setLoading(false)
  }

  async function salvarSenha() {
    if (!certificadoAtual) {
      setErro("Selecione uma filial com certificado configurado")
      return
    }

    if (!senha.trim()) {
      setErro("Digite a senha do certificado")
      return
    }

    setSalvandoSenha(true)
    setErro("")
    setSucesso("")

    try {
      const { error } = await supabase
        .from("certificado_digital")
        .update({ 
          senha_certificado: senha,
          updated_at: new Date().toISOString()
        })
        .eq("id", certificadoAtual.id)

      if (error) throw error

      setSucesso("Senha salva com sucesso!")
      setSenha("")
      carregarCertificados()
    } catch (error: any) {
      setErro(error.message || "Erro ao salvar senha")
    }
    setSalvandoSenha(false)
  }

  async function handleUploadCertificado(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return

    if (!senha) {
      setErro("Digite a senha do certificado antes de enviar o arquivo")
      return
    }

    if (!filialSelecionada) {
      setErro("Selecione a filial para este certificado")
      return
    }

    const ext = file.name.split('.').pop()?.toLowerCase()
    if (ext !== 'pfx' && ext !== 'p12') {
      setErro("Arquivo inválido. Use um certificado A1 (.pfx ou .p12)")
      return
    }

    setUploading(true)
    setErro("")
    setSucesso("")

    try {
      const reader = new FileReader()
      reader.onload = async () => {
        const base64 = (reader.result as string).split(',')[1]
        
        const response = await fetch('/api/certificado/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            certificado_base64: base64,
            senha: senha,
            nome_arquivo: file.name,
            filial_id: filialSelecionada
          })
        })

        const result = await response.json()

        if (!response.ok) {
          setErro(result.error || "Erro ao processar certificado")
        } else {
          setSucesso("Certificado configurado com sucesso para a filial!")
          setSenha("")
          carregarCertificados()
        }
        setUploading(false)
      }
      reader.readAsDataURL(file)
    } catch (error: any) {
      setErro(error.message || "Erro ao enviar certificado")
      setUploading(false)
    }
  }

  async function removerCertificado() {
    if (!certificadoAtual) return
    if (!confirm("Tem certeza que deseja remover o certificado desta filial?")) return

    await supabase
      .from("certificado_digital")
      .update({ ativo: false })
      .eq("id", certificadoAtual.id)

    setCertificadoAtual(null)
    carregarCertificados()
    setSucesso("Certificado removido")
  }

  const validadeExpirada = certificadoAtual && new Date(certificadoAtual.validade_fim) < new Date()
  const validadeProxima = certificadoAtual && !validadeExpirada && 
    new Date(certificadoAtual.validade_fim) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

  const filialAtual = filiais.find(f => f.id === filialSelecionada)
  
  const [testandoCertificado, setTestandoCertificado] = useState(false)
  const [resultadoTeste, setResultadoTeste] = useState<{sucesso: boolean, mensagem: string} | null>(null)
  
  async function testarCertificado() {
    if (!certificadoAtual) {
      setErro("Nenhum certificado configurado para testar")
      return
    }
    
    if (!certificadoAtual.senha_certificado) {
      setErro("Configure a senha do certificado antes de testar")
      return
    }
    
    setTestandoCertificado(true)
    setResultadoTeste(null)
    setErro("")
    
    try {
      const response = await fetch('/api/certificado/testar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          certificado_id: certificadoAtual.id,
          filial_id: filialSelecionada
        })
      })
      
      const result = await response.json()
      
      if (response.ok) {
        setResultadoTeste({ sucesso: true, mensagem: result.message || "Certificado validado com sucesso!" })
        
        // Atualizar ultima consulta
        await supabase
          .from("certificado_digital")
          .update({ ultima_consulta_sefaz: new Date().toISOString() })
          .eq("id", certificadoAtual.id)
        
        carregarCertificados()
      } else {
        setResultadoTeste({ sucesso: false, mensagem: result.error || "Erro ao testar certificado" })
      }
    } catch (error: any) {
      setResultadoTeste({ sucesso: false, mensagem: error.message || "Erro de conexao ao testar" })
    }
    
    setTestandoCertificado(false)
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="bg-white border-b px-6 py-4 flex items-center gap-4">
        <Link href="/dashboard?module=8">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-slate-900">Certificado Digital</h1>
          <p className="text-sm text-slate-500">Configure o certificado A1 para cada filial</p>
        </div>
      </div>

      <div className="p-6 max-w-4xl mx-auto space-y-6">
        {erro && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{erro}</AlertDescription>
          </Alert>
        )}

        {sucesso && (
          <Alert className="bg-emerald-50 border-emerald-200">
            <CheckCircle className="h-4 w-4 text-emerald-600" />
            <AlertDescription className="text-emerald-800">{sucesso}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="text-center py-12 text-slate-500">Carregando certificados...</div>
        ) : (
          <>
            {/* Um card para cada filial com seu certificado */}
            {filiais.map((filial) => {
              const cert = certificados.find(c => c.filial_id === filial.id)
              const expirado = cert && new Date(cert.validade_fim) < new Date()
              const expiraEmBreve = cert && !expirado && new Date(cert.validade_fim) < new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)

              return (
                <Card key={filial.id} className={cert ? "border-emerald-200" : "border-amber-200"}>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${cert ? "bg-emerald-100" : "bg-amber-100"}`}>
                          <Building2 className={`h-5 w-5 ${cert ? "text-emerald-600" : "text-amber-600"}`} />
                        </div>
                        <div>
                          <CardTitle className="text-base">{filial.nome_fantasia || filial.razao_social}</CardTitle>
                          <CardDescription>CNPJ: {filial.cnpj}</CardDescription>
                        </div>
                      </div>
                      {cert ? (
                        expirado ? (
                          <Badge variant="destructive">Expirado</Badge>
                        ) : expiraEmBreve ? (
                          <Badge className="bg-amber-500 text-white">Expira em breve</Badge>
                        ) : (
                          <Badge className="bg-emerald-500 text-white">Valido</Badge>
                        )
                      ) : (
                        <Badge variant="outline" className="text-amber-600 border-amber-300">Sem certificado</Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent>
                    {cert ? (
                      <div className="space-y-4">
                        {/* Info do certificado */}
                        <div className="flex items-center gap-3 p-3 bg-slate-50 rounded-lg">
                          <Shield className="h-5 w-5 text-blue-600 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="font-medium text-sm truncate">{cert.nome_arquivo}</p>
                            <p className="text-xs text-slate-500">CNPJ: {cert.cnpj_certificado}</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                          <div>
                            <p className="text-slate-500 text-xs">Valido de:</p>
                            <p className="font-medium">{new Date(cert.validade_inicio).toLocaleDateString('pt-BR')}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Valido ate:</p>
                            <p className="font-medium">{new Date(cert.validade_fim).toLocaleDateString('pt-BR')}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Tipo:</p>
                            <p className="font-medium">{cert.tipo}</p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-xs">Ultima consulta:</p>
                            <p className="font-medium">
                              {cert.ultima_consulta_sefaz 
                                ? new Date(cert.ultima_consulta_sefaz).toLocaleString('pt-BR')
                                : 'Nunca'}
                            </p>
                          </div>
                        </div>

                        {/* Senha */}
                        <div className="border-t pt-3">
                          <Label className="text-xs">Senha do Certificado</Label>
                          <div className="flex gap-2 mt-1">
                            <div className="relative flex-1">
                              <Input
                                type={mostrarSenha && filialSelecionada === filial.id ? "text" : "password"}
                                value={filialSelecionada === filial.id ? senha : ""}
                                onChange={(e) => { setFilialSelecionada(filial.id); setSenha(e.target.value) }}
                                onFocus={() => { setFilialSelecionada(filial.id); setCertificadoAtual(cert) }}
                                placeholder={cert.senha_certificado ? "******* (configurada)" : "Digite a senha"}
                                className="pr-10 h-9 text-sm"
                              />
                              <button
                                type="button"
                                onClick={() => { setFilialSelecionada(filial.id); setMostrarSenha(!mostrarSenha) }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                              >
                                {mostrarSenha && filialSelecionada === filial.id ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                              </button>
                            </div>
                            <Button 
                              size="sm"
                              onClick={() => { setFilialSelecionada(filial.id); setCertificadoAtual(cert); salvarSenha() }} 
                              disabled={salvandoSenha || (filialSelecionada === filial.id ? !senha.trim() : true)}
                              className="bg-blue-600 hover:bg-blue-700 h-9"
                            >
                              <Save className="h-3 w-3 mr-1" />
                              Salvar
                            </Button>
                          </div>
                          {cert.senha_certificado && (
                            <p className="text-[10px] text-emerald-600 mt-1 flex items-center gap-1">
                              <CheckCircle className="h-3 w-3" />
                              Senha configurada
                            </p>
                          )}
                        </div>

                        {/* Acoes */}
                        <div className="flex gap-2">
                          <Button 
                            size="sm"
                            onClick={() => { setFilialSelecionada(filial.id); setCertificadoAtual(cert); testarCertificado() }} 
                            disabled={testandoCertificado || !cert.senha_certificado}
                            className="bg-emerald-600 hover:bg-emerald-700"
                          >
                            <Shield className="h-3 w-3 mr-1" />
                            {testandoCertificado && filialSelecionada === filial.id ? "Testando..." : "Testar"}
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => { setFilialSelecionada(filial.id); setCertificadoAtual(cert); removerCertificado() }}>
                            <Trash2 className="h-3 w-3 mr-1" />
                            Remover
                          </Button>
                        </div>

                        {resultadoTeste && filialSelecionada === filial.id && (
                          <Alert className={resultadoTeste.sucesso ? "bg-emerald-50 border-emerald-200" : ""} variant={resultadoTeste.sucesso ? "default" : "destructive"}>
                            {resultadoTeste.sucesso ? <CheckCircle className="h-4 w-4 text-emerald-600" /> : <AlertTriangle className="h-4 w-4" />}
                            <AlertDescription className={resultadoTeste.sucesso ? "text-emerald-800" : ""}>{resultadoTeste.mensagem}</AlertDescription>
                          </Alert>
                        )}
                      </div>
                    ) : (
                      /* Filial SEM certificado - mostrar upload */
                      <div className="space-y-3">
                        <div className="text-center py-4">
                          <Shield className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                          <p className="text-sm text-slate-500">Nenhum certificado configurado</p>
                        </div>
                        <div>
                          <Label className="text-xs">Senha do Certificado</Label>
                          <div className="relative mt-1">
                            <Input
                              type={mostrarSenha && filialSelecionada === filial.id ? "text" : "password"}
                              value={filialSelecionada === filial.id ? senha : ""}
                              onChange={(e) => { setFilialSelecionada(filial.id); setSenha(e.target.value) }}
                              onFocus={() => setFilialSelecionada(filial.id)}
                              placeholder="Digite a senha do certificado antes de enviar"
                              className="pr-10 h-9 text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => { setFilialSelecionada(filial.id); setMostrarSenha(!mostrarSenha) }}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                            >
                              {mostrarSenha && filialSelecionada === filial.id ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            </button>
                          </div>
                        </div>
                        <input
                          type="file"
                          accept=".pfx,.p12"
                          id={`cert-upload-${filial.id}`}
                          onChange={(e) => { setFilialSelecionada(filial.id); handleUploadCertificado(e) }}
                          className="hidden"
                        />
                        <Button
                          onClick={() => { setFilialSelecionada(filial.id); document.getElementById(`cert-upload-${filial.id}`)?.click() }}
                          disabled={uploading || !(filialSelecionada === filial.id && senha)}
                          className="w-full h-14 border-2 border-dashed bg-slate-50 hover:bg-slate-100 text-slate-600"
                          variant="outline"
                        >
                          {uploading && filialSelecionada === filial.id ? (
                            <span className="text-sm">Processando certificado...</span>
                          ) : (
                            <div className="flex flex-col items-center">
                              <Upload className="h-5 w-5 mb-1" />
                              <span className="text-xs">Selecionar arquivo .pfx ou .p12</span>
                            </div>
                          )}
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}

            {filiais.length === 0 && (
              <Card>
                <CardContent className="text-center py-12">
                  <Building2 className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-500">Nenhuma filial encontrada</p>
                  <p className="text-sm text-slate-400 mt-1">Cadastre filiais em Configuracoes para configurar certificados</p>
                </CardContent>
              </Card>
            )}

            <Alert>
              <Shield className="h-4 w-4" />
              <AlertDescription>
                <strong>Seguranca:</strong> Cada filial deve ter seu proprio certificado digital A1 para emissao de NF-e, NFC-e, CT-e, MDF-e e consultas ao SEFAZ.
              </AlertDescription>
            </Alert>
          </>
        )}
      </div>
    </div>
  )
}
