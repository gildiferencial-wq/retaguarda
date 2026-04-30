"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Switch } from "@/components/ui/switch"
import { ArrowLeft, Save, FileText, Shield, Building2, AlertTriangle, CheckCircle, Info, Zap, User, Mail, Phone } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"

interface Filial {
  id: string
  nome: string
  cnpj: string
  codigo_ibge_municipio: string | null
}

interface ConfigFilial {
  filial_id: string
  csc_nfce: string
  id_csc_nfce: string
  cnpj_software_house: string
  serie_nfce: number
  ambiente_nfce: string
  numero_nfce_atual: number
}

export default function ConfiguracoesFiscalPage() {
  const router = useRouter()
  const supabase = createClient()

  const [filiais, setFiliais] = useState<Filial[]>([])
  const [configs, setConfigs] = useState<Record<string, ConfigFilial>>({})
  const [usarNfce, setUsarNfce] = useState(false)
  const [regimeTributario, setRegimeTributario] = useState("simples_nacional")
  const [crt, setCrt] = useState("1")
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<{ tipo: "success" | "error"; texto: string } | null>(null)
  const [empresaId, setEmpresaId] = useState("")
  
  // Dados do contador/escritorio contabil
  const [contador, setContador] = useState({
    id: "",
    nome_completo: "",
    crc: "",
    cpf_cnpj: "",
    razao_social_escritorio: "",
    email: "",
    email_secundario: "",
    telefone: "",
    celular: "",
    enviar_xml_automatico: true,
    dia_envio: 1,
    enviar_nfce: true,
    enviar_nfe: true,
  })

  useEffect(() => {
    carregarDados()
  }, [])

  async function carregarDados() {
    setLoading(true)

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) {
        router.push("/auth/login")
        return
      }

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
        const { data: operador } = await supabase
          .from("operadores")
          .select("empresa_id")
          .eq("id", user.id)
          .maybeSingle()
        if (operador?.empresa_id) empId = operador.empresa_id
      }

      if (!empId) {
        setLoading(false)
        return
      }
      setEmpresaId(empId)

      // Buscar configuracoes da empresa (regime, nfce habilitado)
      const { data: empresa } = await supabase
        .from("empresas")
        .select("usar_nfce, regime_tributario, crt")
        .eq("id", empId)
        .single()

      if (empresa) {
        setUsarNfce(empresa.usar_nfce || false)
        setRegimeTributario(empresa.regime_tributario || "simples_nacional")
        setCrt(empresa.crt || "1")
      }

      // Buscar filiais com dados fiscais
      const { data: filiaisData } = await supabase
        .from("filiais")
        .select(
          "id, nome, cnpj, codigo_ibge_municipio, csc_nfce, csc_id_nfce, cnpj_software_house, serie_nfce, ambiente_nfce, numero_nfce_atual"
        )
        .eq("empresa_id", empId)
        .eq("ativa", true)
        .order("nome")

      if (filiaisData && filiaisData.length > 0) {
        setFiliais(
          filiaisData.map((f) => ({
            id: f.id,
            nome: f.nome,
            cnpj: f.cnpj,
            codigo_ibge_municipio: f.codigo_ibge_municipio,
          }))
        )

        // Montar configs por filial
        const cfgs: Record<string, ConfigFilial> = {}
        for (const f of filiaisData) {
          cfgs[f.id] = {
            filial_id: f.id,
            csc_nfce: f.csc_nfce || "",
            id_csc_nfce: f.csc_id_nfce || "",
            cnpj_software_house: f.cnpj_software_house || "",
            serie_nfce: f.serie_nfce || 1,
            ambiente_nfce: f.ambiente_nfce || "2",
            numero_nfce_atual: f.numero_nfce_atual || 0,
          }
        }
        setConfigs(cfgs)
      }
      
      // Buscar contador/escritorio contabil
      const { data: contadorData } = await supabase
        .from("contadores")
        .select("*")
        .eq("empresa_id", empId)
        .eq("ativo", true)
        .maybeSingle()
      
      if (contadorData) {
        setContador({
          id: contadorData.id,
          nome_completo: contadorData.nome_completo || "",
          crc: contadorData.crc || "",
          cpf_cnpj: contadorData.cpf_cnpj || "",
          razao_social_escritorio: contadorData.razao_social_escritorio || "",
          email: contadorData.email || "",
          email_secundario: contadorData.email_secundario || "",
          telefone: contadorData.telefone || "",
          celular: contadorData.celular || "",
          enviar_xml_automatico: contadorData.enviar_xml_automatico ?? true,
          dia_envio: contadorData.dia_envio || 1,
          enviar_nfce: contadorData.enviar_nfce ?? true,
          enviar_nfe: contadorData.enviar_nfe ?? true,
        })
      }
    } catch (error) {
      console.error("Erro ao carregar dados:", error)
    }
    setLoading(false)
  }

  function updateConfig(filialId: string, field: string, value: string | number) {
    setConfigs((prev) => ({
      ...prev,
      [filialId]: { ...prev[filialId], [field]: value },
    }))
  }

  async function salvarConfiguracoes() {
    setSalvando(true)
    setMensagem(null)

    try {
      // Salvar na empresa principal
      const { error: erroEmpresa } = await supabase
        .from("empresas")
        .update({
          usar_nfce: usarNfce,
          regime_tributario: regimeTributario,
          crt: crt,
        })
        .eq("id", empresaId)

      if (erroEmpresa) throw erroEmpresa

      // Salvar config de cada filial
      for (const filialId of Object.keys(configs)) {
        const cfg = configs[filialId]
        const { error } = await supabase
          .from("filiais")
          .update({
            csc_nfce: cfg.csc_nfce || null,
            csc_id_nfce: cfg.id_csc_nfce || null,
            cnpj_software_house: cfg.cnpj_software_house || null,
            serie_nfce: cfg.serie_nfce,
            ambiente_nfce: cfg.ambiente_nfce,
            numero_nfce_atual: cfg.numero_nfce_atual,
          })
          .eq("id", filialId)
        if (error) throw error
      }
      
      // Salvar contador (upsert)
      if (contador.nome_completo && contador.crc && contador.email) {
        if (contador.id) {
          // Update
          await supabase
            .from("contadores")
            .update({
              nome_completo: contador.nome_completo,
              crc: contador.crc,
              cpf_cnpj: contador.cpf_cnpj,
              razao_social_escritorio: contador.razao_social_escritorio,
              email: contador.email,
              email_secundario: contador.email_secundario,
              telefone: contador.telefone,
              celular: contador.celular,
              enviar_xml_automatico: contador.enviar_xml_automatico,
              dia_envio: contador.dia_envio,
              enviar_nfce: contador.enviar_nfce,
              enviar_nfe: contador.enviar_nfe,
            })
            .eq("id", contador.id)
        } else {
          // Insert
          const { data: novoContador } = await supabase
            .from("contadores")
            .insert({
              empresa_id: empresaId,
              nome_completo: contador.nome_completo,
              crc: contador.crc,
              cpf_cnpj: contador.cpf_cnpj,
              razao_social_escritorio: contador.razao_social_escritorio,
              email: contador.email,
              email_secundario: contador.email_secundario,
              telefone: contador.telefone,
              celular: contador.celular,
              enviar_xml_automatico: contador.enviar_xml_automatico,
              dia_envio: contador.dia_envio,
              enviar_nfce: contador.enviar_nfce,
              enviar_nfe: contador.enviar_nfe,
            })
            .select("id")
            .single()
          
          if (novoContador) {
            setContador(prev => ({ ...prev, id: novoContador.id }))
          }
        }
      }

      setMensagem({ tipo: "success", texto: "Configuracoes de todas as filiais e contador salvas com sucesso!" })
    } catch (error: any) {
      setMensagem({ tipo: "error", texto: `Erro ao salvar: ${error.message}` })
    }
    setSalvando(false)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-muted-foreground">Carregando configuracoes...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">Configuracoes Fiscais - NFCe</h1>
            <p className="text-sm text-slate-500">
              Configure os parametros para emissao de Nota Fiscal ao Consumidor Eletronica
            </p>
          </div>
        </div>
      </div>

      <div className="p-6 max-w-4xl mx-auto space-y-6">
        {/* Mensagem */}
        {mensagem && (
          <Alert
            variant={mensagem.tipo === "error" ? "destructive" : "default"}
            className={mensagem.tipo === "success" ? "bg-green-50 border-green-200" : ""}
          >
            {mensagem.tipo === "success" ? (
              <CheckCircle className="h-4 w-4 text-green-600" />
            ) : (
              <AlertTriangle className="h-4 w-4" />
            )}
            <AlertDescription className={mensagem.tipo === "success" ? "text-green-800" : ""}>
              {mensagem.texto}
            </AlertDescription>
          </Alert>
        )}

        {/* Toggle Usar NFC-e (global para empresa) */}
        <Card className={usarNfce ? "border-green-300 bg-green-50/30" : ""}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className={`h-5 w-5 ${usarNfce ? "text-green-600" : "text-slate-400"}`} />
              Emissao de NFC-e
            </CardTitle>
            <CardDescription>Habilite para emitir Nota Fiscal ao Consumidor Eletronica no PDV</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-sm">Usar NFC-e no PDV?</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {usarNfce
                    ? "Habilitado - O PDV emitira NFC-e ao finalizar vendas"
                    : "Desabilitado - O PDV opera sem emissao fiscal"}
                </p>
              </div>
              <Switch checked={usarNfce} onCheckedChange={setUsarNfce} />
            </div>
            {!usarNfce && (
              <Alert className="mt-4 bg-amber-50 border-amber-200">
                <Info className="h-4 w-4 text-amber-600" />
                <AlertDescription className="text-amber-800 text-xs">
                  Com NFC-e desabilitado, o PDV continuara funcionando normalmente sem emissao fiscal. Habilite quando
                  estiver pronto para emitir notas.
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Regime Tributario (global para empresa) */}
        <Card>
          <CardHeader>
            <CardTitle>Regime Tributario</CardTitle>
            <CardDescription>
              Configuracao do regime tributario da empresa (aplica a todas as filiais)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Regime Tributario</Label>
                <Select value={regimeTributario} onValueChange={setRegimeTributario}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="simples_nacional">Simples Nacional</SelectItem>
                    <SelectItem value="mei">MEI - Microempreendedor Individual</SelectItem>
                    <SelectItem value="lucro_presumido">Lucro Presumido</SelectItem>
                    <SelectItem value="lucro_real">Lucro Real</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>CRT - Codigo de Regime Tributario</Label>
                <Select value={crt} onValueChange={setCrt}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 - Simples Nacional</SelectItem>
                    <SelectItem value="2">2 - Simples Nacional (Excesso)</SelectItem>
                    <SelectItem value="3">3 - Regime Normal</SelectItem>
                    <SelectItem value="4">4 - Simples Nacional - MEI</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cards por filial */}
        {filiais.length === 0 ? (
          <Card>
            <CardContent className="text-center py-12">
              <Building2 className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-muted-foreground">Nenhuma filial ativa encontrada</p>
              <p className="text-sm text-slate-400 mt-1">Cadastre filiais para configurar as notas fiscais</p>
            </CardContent>
          </Card>
        ) : (
          filiais.map((filial) => {
            const cfg = configs[filial.id]
            if (!cfg) return null

            return (
              <Card key={filial.id} className="border-blue-200">
                <CardHeader className="bg-blue-50/50 border-b">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <Building2 className="h-5 w-5 text-blue-600" />
                      </div>
                      <div>
                        <CardTitle className="text-base">{filial.nome}</CardTitle>
                        <CardDescription>
                          {"CNPJ: "}
                          {filial.cnpj}
                          {filial.codigo_ibge_municipio ? ` | IBGE: ${filial.codigo_ibge_municipio}` : ""}
                        </CardDescription>
                      </div>
                    </div>
                    {cfg.ambiente_nfce === "1" ? (
                      <span className="text-xs font-medium bg-red-100 text-red-700 px-2 py-1 rounded">
                        Producao
                      </span>
                    ) : (
                      <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-1 rounded">
                        Homologacao
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="pt-4 space-y-4">
                  {/* CSC */}
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5 mb-3">
                      <Shield className="h-4 w-4 text-amber-600" />
                      CSC - Codigo de Seguranca do Contribuinte
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">ID do Token (CSC ID)</Label>
                        <Input
                          placeholder="Ex: 000001"
                          value={cfg.id_csc_nfce}
                          onChange={(e) => updateConfig(filial.id, "id_csc_nfce", e.target.value)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Codigo CSC</Label>
                        <Input
                          placeholder="Codigo alfanumerico da SEFAZ"
                          value={cfg.csc_nfce}
                          onChange={(e) => updateConfig(filial.id, "csc_nfce", e.target.value)}
                          className="h-9 text-sm"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Software House + Parametros */}
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5 mb-3">
                      <FileText className="h-4 w-4 text-green-600" />
                      Parametros da NFCe
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs">CNPJ Software House</Label>
                        <Input
                          placeholder="00.000.000/0000-00"
                          value={cfg.cnpj_software_house}
                          onChange={(e) => updateConfig(filial.id, "cnpj_software_house", e.target.value)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Serie</Label>
                        <Input
                          type="number"
                          min="1"
                          value={cfg.serie_nfce}
                          onChange={(e) => updateConfig(filial.id, "serie_nfce", parseInt(e.target.value) || 1)}
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Ultimo Numero</Label>
                        <Input
                          type="number"
                          min="0"
                          value={cfg.numero_nfce_atual}
                          onChange={(e) =>
                            updateConfig(filial.id, "numero_nfce_atual", parseInt(e.target.value) || 0)
                          }
                          className="h-9 text-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Ambiente</Label>
                        <Select
                          value={cfg.ambiente_nfce}
                          onValueChange={(v) => updateConfig(filial.id, "ambiente_nfce", v)}
                        >
                          <SelectTrigger className="h-9 text-sm">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="2">Homologacao</SelectItem>
                            <SelectItem value="1">Producao</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>

                  {/* Checklist mini */}
                  <div className="border-t pt-3">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                      <CheckItem ok={!!cfg.csc_nfce} label="CSC" />
                      <CheckItem ok={!!cfg.id_csc_nfce} label="ID Token" />
                      <CheckItem ok={cfg.serie_nfce > 0} label="Serie" />
                      <CheckItem ok={!!filial.codigo_ibge_municipio} label="Cod. IBGE" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}

        {/* Cadastro do Contador/Escritorio Contabil */}
        <Card className="border-purple-200">
          <CardHeader className="bg-purple-50/50 border-b">
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5 text-purple-600" />
              Contador / Escritorio Contabil
            </CardTitle>
            <CardDescription>
              Cadastre os dados do contador para envio automatico dos XMLs fiscais
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-4 space-y-4">
            {/* Dados do contador */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome Completo do Contador *</Label>
                <Input
                  placeholder="Nome do contador responsavel"
                  value={contador.nome_completo}
                  onChange={(e) => setContador(prev => ({ ...prev, nome_completo: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>CRC - Registro no Conselho *</Label>
                <Input
                  placeholder="Ex: CRC-SP 123456/O-0"
                  value={contador.crc}
                  onChange={(e) => setContador(prev => ({ ...prev, crc: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>CPF/CNPJ *</Label>
                <Input
                  placeholder="000.000.000-00 ou 00.000.000/0000-00"
                  value={contador.cpf_cnpj}
                  onChange={(e) => setContador(prev => ({ ...prev, cpf_cnpj: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>Razao Social do Escritorio</Label>
                <Input
                  placeholder="Nome do escritorio contabil"
                  value={contador.razao_social_escritorio}
                  onChange={(e) => setContador(prev => ({ ...prev, razao_social_escritorio: e.target.value }))}
                />
              </div>
            </div>
            
            {/* Contatos */}
            <div className="border-t pt-4">
              <p className="text-sm font-medium flex items-center gap-1.5 mb-3">
                <Mail className="h-4 w-4 text-blue-600" />
                Contatos para Envio de XMLs
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>E-mail Principal *</Label>
                  <Input
                    type="email"
                    placeholder="contador@escritorio.com.br"
                    value={contador.email}
                    onChange={(e) => setContador(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>E-mail Secundario</Label>
                  <Input
                    type="email"
                    placeholder="backup@escritorio.com.br"
                    value={contador.email_secundario}
                    onChange={(e) => setContador(prev => ({ ...prev, email_secundario: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Telefone</Label>
                  <Input
                    placeholder="(11) 3333-4444"
                    value={contador.telefone}
                    onChange={(e) => setContador(prev => ({ ...prev, telefone: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Celular</Label>
                  <Input
                    placeholder="(11) 99999-8888"
                    value={contador.celular}
                    onChange={(e) => setContador(prev => ({ ...prev, celular: e.target.value }))}
                  />
                </div>
              </div>
            </div>
            
            {/* Configuracoes de envio */}
            <div className="border-t pt-4">
              <p className="text-sm font-medium mb-3">Configuracoes de Envio Automatico</p>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm">Enviar XMLs automaticamente</p>
                    <p className="text-xs text-muted-foreground">Os XMLs serao enviados no primeiro dia util do mes</p>
                  </div>
                  <Switch
                    checked={contador.enviar_xml_automatico}
                    onCheckedChange={(v) => setContador(prev => ({ ...prev, enviar_xml_automatico: v }))}
                  />
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={contador.enviar_nfce}
                      onCheckedChange={(v) => setContador(prev => ({ ...prev, enviar_nfce: v }))}
                    />
                    <Label className="text-sm">Enviar NFC-e</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={contador.enviar_nfe}
                      onCheckedChange={(v) => setContador(prev => ({ ...prev, enviar_nfe: v }))}
                    />
                    <Label className="text-sm">Enviar NF-e</Label>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Dia do envio:</Label>
                  <Select
                    value={contador.dia_envio.toString()}
                    onValueChange={(v) => setContador(prev => ({ ...prev, dia_envio: parseInt(v) }))}
                  >
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Dia 1</SelectItem>
                      <SelectItem value="2">Dia 2</SelectItem>
                      <SelectItem value="3">Dia 3</SelectItem>
                      <SelectItem value="5">Dia 5</SelectItem>
                      <SelectItem value="10">Dia 10</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-xs text-muted-foreground">(primeiro dia util a partir desta data)</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Checklist geral */}
        <Card>
          <CardHeader>
            <CardTitle>Checklist Geral para Emissao</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <ChecklistItem ok={usarNfce} label="NFC-e habilitado" />
              <ChecklistItem
                ok={filiais.every((f) => !!configs[f.id]?.csc_nfce)}
                label="CSC configurado em todas as filiais"
              />
              <ChecklistItem
                ok={filiais.every((f) => !!configs[f.id]?.id_csc_nfce)}
                label="ID do Token configurado em todas as filiais"
              />
              <ChecklistItem
                ok={filiais.every((f) => !!f.codigo_ibge_municipio)}
                label="Codigo IBGE do municipio em todas as filiais"
                link="/cadastros/filiais"
              />
              <ChecklistItem
                ok={true}
                label="Certificado Digital (verificar na pagina de certificados)"
                link="/configuracoes/certificado-digital"
              />
            </div>
          </CardContent>
        </Card>

        {/* Botao Salvar */}
        <div className="flex justify-end gap-4">
          <Button variant="outline" onClick={() => router.back()}>
            Cancelar
          </Button>
          <Button onClick={salvarConfiguracoes} disabled={salvando} className="bg-blue-600 hover:bg-blue-700">
            <Save className="h-4 w-4 mr-2" />
            {salvando ? "Salvando..." : "Salvar Todas as Configuracoes"}
          </Button>
        </div>
      </div>
    </div>
  )
}

function CheckItem({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div
      className={`flex items-center gap-1.5 px-2 py-1 rounded ${ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}
    >
      {ok ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
      <span>{label}</span>
    </div>
  )
}

function ChecklistItem({ ok, label, link }: { ok: boolean; label: string; link?: string }) {
  const content = (
    <div
      className={`flex items-center gap-2 p-2 rounded ${ok ? "bg-green-50" : "bg-red-50"} ${link ? "cursor-pointer hover:opacity-80" : ""}`}
    >
      {ok ? <CheckCircle className="h-5 w-5 text-green-600" /> : <AlertTriangle className="h-5 w-5 text-red-600" />}
      <span className={ok ? "text-green-800" : "text-red-800"}>{label}</span>
      {link && <span className="text-xs text-blue-600 ml-auto">Clique para verificar</span>}
    </div>
  )
  return link ? <Link href={link}>{content}</Link> : content
}
