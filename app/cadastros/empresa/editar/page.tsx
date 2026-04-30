"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { createBrowserClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Upload, X, ImageIcon } from "lucide-react"

export default function EditarEmpresaPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [empresa, setEmpresa] = useState<any>(null)
  const [gruposEmpresariais, setGruposEmpresariais] = useState<any[]>([])
  const [existeOutraDesenvolvedora, setExisteOutraDesenvolvedora] = useState(false)

  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [bannerFile, setBannerFile] = useState<File | null>(null)
  const [bannerPreview, setBannerPreview] = useState<string | null>(null)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const bannerInputRef = useRef<HTMLInputElement>(null)
  
  const [logoProducaoFile, setLogoProducaoFile] = useState<File | null>(null)
  const [logoProducaoPreview, setLogoProducaoPreview] = useState<string | null>(null)
  const [uploadingLogoProducao, setUploadingLogoProducao] = useState(false)
  const logoProducaoInputRef = useRef<HTMLInputElement>(null)
  
  const [totalFiliais, setTotalFiliais] = useState(0)

  useEffect(() => {
    carregarEmpresa()
    carregarGruposEmpresariais()
  }, [])

  useEffect(() => {
    if (empresa?.logo_url) {
      setLogoPreview(empresa.logo_url)
    }
    if (empresa?.banner_url) {
      setBannerPreview(empresa.banner_url)
    }
    if (empresa?.logo_producao_url) {
      setLogoProducaoPreview(empresa.logo_producao_url)
    }
  }, [empresa?.logo_url, empresa?.banner_url, empresa?.logo_producao_url])

  const carregarGruposEmpresariais = async () => {
    const supabase = createBrowserClient()
    const { data } = await supabase
      .from("grupos_empresariais")
      .select("*")
      .eq("ativo", true)
      .order("nome", { ascending: true })

    if (data) {
      setGruposEmpresariais(data)
    }
  }

  const carregarEmpresa = async () => {
    const supabase = createBrowserClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      console.error("[v0] Erro ao carregar usuário:", userError)
      setLoading(false)
      return
    }

    // Buscar o operador logado para obter o empresa_id
    const { data: operadorData } = await supabase
      .from("operadores")
      .select("empresa_id")
      .eq("id", user.id)
      .single()

    if (!operadorData?.empresa_id) {
      setEmpresa(null)
      setLoading(false)
      return
    }

    // Buscar apenas a empresa do operador logado
    const { data } = await supabase
      .from("empresas")
      .select("*")
      .eq("id", operadorData.empresa_id)
      .maybeSingle()

    if (data) {
      setEmpresa(data)
      
      // Contar filiais da empresa
      const { count } = await supabase
        .from("filiais")
        .select("id", { count: "exact", head: true })
        .eq("empresa_id", data.id)
      setTotalFiliais(count || 0)

      // Verificar se existe OUTRA empresa marcada como desenvolvedora
      const { data: outraDesenv } = await supabase
        .from("empresas")
        .select("id")
        .eq("empresa_desenvolvedora", true)
        .neq("id", data.id)
        .limit(1)
        .maybeSingle()
      
      setExisteOutraDesenvolvedora(!!outraDesenv)
    } else {
      setEmpresa({
        codigo_nome: "",
        razao_social: "",
        nome_fantasia: "",
        cnpj: "",
        inscricao_estadual: "",
        inscricao_municipal: "",
        cnae: "",
        logradouro: "",
        numero: "",
        bairro: "",
        cidade: "",
        uf: "SP",
        cep: "",
        fone: "",
        telefone: "",
        fax: "",
        email: "",
        site_url: "",
        grupo_empresarial_id: null,
        grupo_empresarial_nome: "",
        identificacao_filial_codigo: "",
        identificacao_filial_nome: "",
        cabecalho_relatorios: "",
        mensagem_marketing: "",
        regime_tributario: "simples_nacional",
        crt: "1",
        custo_operacional: 0,
        ambiente_nfce: "HOMOLOGACAO",
        serie_nfce: 1,
        numero_nfce_atual: 0,
        logo_url: "",
        empresa_desenvolvedora: false,
      })
    }
    setLoading(false)
  }

  const handleSelectLogo = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      // Validar tipo de arquivo
      if (!file.type.startsWith("image/")) {
        setError("Por favor, selecione apenas arquivos de imagem (PNG, JPG, etc.)")
        return
      }

      // Validar tamanho (max 2MB)
      if (file.size > 2 * 1024 * 1024) {
        setError("O arquivo deve ter no máximo 2MB")
        return
      }

      setLogoFile(file)
      setError(null)

      // Criar preview da imagem
      const reader = new FileReader()
      reader.onloadend = () => {
        setLogoPreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveLogo = () => {
    setLogoFile(null)
    setLogoPreview(null)
    setEmpresa({ ...empresa, logo_url: "" })
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleSelectBanner = () => {
    bannerInputRef.current?.click()
  }

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith("image/")) {
        setError("Por favor, selecione apenas arquivos de imagem (PNG, JPG, etc.)")
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        setError("O banner deve ter no maximo 5MB")
        return
      }
      setBannerFile(file)
      setError(null)
      const reader = new FileReader()
      reader.onloadend = () => setBannerPreview(reader.result as string)
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveBanner = () => {
    setBannerFile(null)
    setBannerPreview(null)
    setEmpresa({ ...empresa, banner_url: "" })
    if (bannerInputRef.current) {
      bannerInputRef.current.value = ""
    }
  }

  const uploadBanner = async (): Promise<string | null> => {
    if (!bannerFile) return empresa?.banner_url || null
    setUploadingBanner(true)
    const supabase = createBrowserClient()
    try {
      const fileExt = bannerFile.name.split(".").pop()
      const fileName = `empresa_banner_${Date.now()}.${fileExt}`
      const { error: uploadError } = await supabase.storage.from("logos").upload(fileName, bannerFile, {
        cacheControl: "3600",
        upsert: true,
      })
      if (uploadError) return bannerPreview
      const { data: { publicUrl } } = supabase.storage.from("logos").getPublicUrl(fileName)
      return publicUrl
    } catch {
      return bannerPreview
    } finally {
      setUploadingBanner(false)
    }
  }

  const handleSelectLogoProducao = () => {
    logoProducaoInputRef.current?.click()
  }

  const handleLogoProducaoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (!file.type.startsWith("image/")) {
        setError("Por favor, selecione apenas arquivos de imagem (PNG, JPG, etc.)")
        return
      }
      if (file.size > 2 * 1024 * 1024) {
        setError("O logo deve ter no maximo 2MB")
        return
      }
      setLogoProducaoFile(file)
      setError(null)
      const reader = new FileReader()
      reader.onloadend = () => setLogoProducaoPreview(reader.result as string)
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveLogoProducao = () => {
    setLogoProducaoFile(null)
    setLogoProducaoPreview(null)
    setEmpresa({ ...empresa, logo_producao_url: "" })
    if (logoProducaoInputRef.current) {
      logoProducaoInputRef.current.value = ""
    }
  }

  const uploadLogoProducao = async (): Promise<string | null> => {
    if (!logoProducaoFile) return empresa?.logo_producao_url || null
    setUploadingLogoProducao(true)
    const supabase = createBrowserClient()
    try {
      const fileExt = logoProducaoFile.name.split(".").pop()
      const fileName = `empresa_logo_producao_${Date.now()}.${fileExt}`
      const { error: uploadError } = await supabase.storage.from("logos").upload(fileName, logoProducaoFile, {
        cacheControl: "3600",
        upsert: true,
      })
      if (uploadError) return logoProducaoPreview
      const { data: { publicUrl } } = supabase.storage.from("logos").getPublicUrl(fileName)
      return publicUrl
    } catch {
      return logoProducaoPreview
    } finally {
      setUploadingLogoProducao(false)
    }
  }

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile) return empresa?.logo_url || null

    setUploadingLogo(true)
    const supabase = createBrowserClient()

    try {
      // Criar nome único para o arquivo
      const fileExt = logoFile.name.split(".").pop()
      const fileName = `empresa_logo_${Date.now()}.${fileExt}`

      // Fazer upload para o bucket 'logos'
      const { data, error: uploadError } = await supabase.storage.from("logos").upload(fileName, logoFile, {
        cacheControl: "3600",
        upsert: true,
      })

      if (uploadError) {
        console.error("[v0] Erro ao fazer upload:", uploadError)
        // Se o bucket não existir, usar base64
        return logoPreview
      }

      // Obter URL pública
      const {
        data: { publicUrl },
      } = supabase.storage.from("logos").getPublicUrl(fileName)

      return publicUrl
    } catch (err) {
      console.error("[v0] Erro no upload:", err)
      // Fallback: usar base64 se o storage falhar
      return logoPreview
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)

    const supabase = createBrowserClient()

    try {
      const logoUrl = await uploadLogo()
      const bannerUrl = await uploadBanner()
      const logoProducaoUrl = await uploadLogoProducao()
      const empresaData = { ...empresa, logo_url: logoUrl, banner_url: bannerUrl, logo_producao_url: logoProducaoUrl }

      if (empresa.id) {
        const { error } = await supabase.from("empresas").update(empresaData).eq("id", empresa.id)
        if (error) throw error
      } else {
        const { error } = await supabase.from("empresas").insert(empresaData)
        if (error) throw error
      }

      router.push("/cadastros/empresa")
      router.refresh()
    } catch (err: any) {
      setError(err.message || "Erro ao salvar empresa")
    } finally {
      setSaving(false)
    }
  }

  if (loading)
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Carregando...</p>
      </div>
    )

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b bg-white shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-6 py-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Cadastro de Empresas</h1>
            <p className="text-sm text-gray-600">Configurar dados cadastrais, endereço e informações fiscais</p>
          </div>
          <Button variant="outline" onClick={() => router.push("/dashboard")}>
            Voltar
          </Button>
        </div>
      </header>

      <main className="container mx-auto p-6">
        <form onSubmit={handleSubmit}>
          <Tabs defaultValue="manutencao" className="w-full">
            <TabsList className="mb-4">
              <TabsTrigger value="manutencao">Manutenção</TabsTrigger>
              <TabsTrigger value="ordem">Ordem</TabsTrigger>
              <TabsTrigger value="relatorios">Relatórios</TabsTrigger>
            </TabsList>

            <TabsContent value="manutencao" className="space-y-6">
              <Card>
                <CardHeader className="bg-gray-50">
                  <CardTitle className="text-lg">Empresa</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 pt-6">
                  <div className="grid grid-cols-12 gap-4">
                    <div className="col-span-8 space-y-2">
                      <Label htmlFor="codigo_nome">Código/Nome</Label>
                      <Input
                        id="codigo_nome"
                        value={empresa?.codigo_nome || ""}
                        onChange={(e) => setEmpresa({ ...empresa, codigo_nome: e.target.value })}
                        placeholder="Ex: LOJAO CARAIBEIRAS Lj 01"
                      />
                    </div>
                    <div className="col-span-4 space-y-2">
                      <Label>Logotipo</Label>
                      <div className="flex items-center gap-2">
                        {logoPreview ? (
                          <div className="relative">
                            <div className="h-16 w-24 overflow-hidden rounded-lg border border-gray-200 bg-white">
                              <img
                                src={logoPreview || "/placeholder.svg"}
                                alt="Logo da empresa"
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleRemoveLogo}
                              className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex h-16 w-24 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50">
                            <ImageIcon className="h-6 w-6 text-gray-400" />
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="default"
                          onClick={handleSelectLogo}
                          className="bg-blue-600 hover:bg-blue-700"
                          disabled={uploadingLogo}
                        >
                          <Upload className="mr-2 h-4 w-4" />
                          {uploadingLogo ? "Enviando..." : "Procurar"}
                        </Button>
                        {/* Input de arquivo oculto */}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                      </div>
                      <p className="text-xs text-gray-500">PNG, JPG ate 2MB</p>
                    </div>
                    <div className="col-span-4 space-y-2">
                      <Label>Banner Propaganda (Loja Online)</Label>
                      <div className="flex items-center gap-2">
                        {bannerPreview ? (
                          <div className="relative">
                            <div className="h-16 w-32 overflow-hidden rounded-lg border border-gray-200 bg-white">
                              <img
                                src={bannerPreview}
                                alt="Banner da loja"
                                className="h-full w-full object-cover"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleRemoveBanner}
                              className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex h-16 w-32 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50">
                            <ImageIcon className="h-6 w-6 text-gray-400" />
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="default"
                          onClick={handleSelectBanner}
                          className="bg-green-600 hover:bg-green-700"
                          disabled={uploadingBanner}
                        >
                          <Upload className="mr-2 h-4 w-4" />
                          {uploadingBanner ? "Enviando..." : "Procurar Banner"}
                        </Button>
                        <input
                          ref={bannerInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleBannerChange}
                          className="hidden"
                        />
                      </div>
                      <p className="text-xs text-gray-500">PNG, JPG ate 5MB - Exibido na abertura da loja online</p>
                    </div>
                    <div className="col-span-4 space-y-2">
                      <Label>Logo APP de Producao</Label>
                      <div className="flex items-center gap-2">
                        {logoProducaoPreview ? (
                          <div className="relative">
                            <div className="h-16 w-16 overflow-hidden rounded-lg border border-gray-200 bg-white">
                              <img
                                src={logoProducaoPreview}
                                alt="Logo Producao"
                                className="h-full w-full object-contain"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleRemoveLogoProducao}
                              className="absolute -right-2 -top-2 rounded-full bg-red-500 p-1 text-white hover:bg-red-600"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex h-16 w-16 items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50">
                            <ImageIcon className="h-6 w-6 text-gray-400" />
                          </div>
                        )}
                        <Button
                          type="button"
                          variant="default"
                          onClick={handleSelectLogoProducao}
                          className="bg-amber-600 hover:bg-amber-700"
                          disabled={uploadingLogoProducao}
                        >
                          <Upload className="mr-2 h-4 w-4" />
                          {uploadingLogoProducao ? "Enviando..." : "Procurar Logo"}
                        </Button>
                        <input
                          ref={logoProducaoInputRef}
                          type="file"
                          accept="image/*"
                          onChange={handleLogoProducaoChange}
                          className="hidden"
                        />
                      </div>
                      <p className="text-xs text-gray-500">PNG, JPG ate 2MB - Exibido no APP de Producao</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="cnpj">C.N.P.J.</Label>
                      <Input
                        id="cnpj"
                        value={empresa?.cnpj || ""}
                        onChange={(e) => setEmpresa({ ...empresa, cnpj: e.target.value })}
                        placeholder="00.000.000/0000-00"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="inscricao_estadual">Insc. Estadual</Label>
                      <Input
                        id="inscricao_estadual"
                        value={empresa?.inscricao_estadual || ""}
                        onChange={(e) => setEmpresa({ ...empresa, inscricao_estadual: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cnae">CNAE</Label>
                      <Input
                        id="cnae"
                        value={empresa?.cnae || ""}
                        onChange={(e) => setEmpresa({ ...empresa, cnae: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="inscricao_municipal">Insc. Municipal</Label>
                      <Input
                        id="inscricao_municipal"
                        value={empresa?.inscricao_municipal || ""}
                        onChange={(e) => setEmpresa({ ...empresa, inscricao_municipal: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="razao_social">Razão Social</Label>
                    <Input
                      id="razao_social"
                      value={empresa?.razao_social || ""}
                      onChange={(e) => setEmpresa({ ...empresa, razao_social: e.target.value })}
                      placeholder="Razão social da empresa"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="fantasia">Nome Fantasia</Label>
                    <Input
                      id="fantasia"
                      value={empresa?.fantasia || ""}
                      onChange={(e) => setEmpresa({ ...empresa, fantasia: e.target.value })}
                      placeholder="Nome fantasia da empresa"
                    />
                  </div>

                  <div className="grid grid-cols-12 gap-4">
                    <div className="col-span-9 space-y-2">
                      <Label htmlFor="logradouro">Endereço</Label>
                      <Input
                        id="logradouro"
                        value={empresa?.logradouro || ""}
                        onChange={(e) => setEmpresa({ ...empresa, logradouro: e.target.value })}
                        placeholder="Rua, Avenida..."
                      />
                    </div>
                    <div className="col-span-3 space-y-2">
                      <Label htmlFor="numero">No.</Label>
                      <Input
                        id="numero"
                        value={empresa?.numero || ""}
                        onChange={(e) => setEmpresa({ ...empresa, numero: e.target.value })}
                        placeholder="Número"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-4">
                    <div className="col-span-3 space-y-2">
                      <Label htmlFor="bairro">Bairro</Label>
                      <Input
                        id="bairro"
                        value={empresa?.bairro || ""}
                        onChange={(e) => setEmpresa({ ...empresa, bairro: e.target.value })}
                      />
                    </div>
                    <div className="col-span-7 space-y-2">
                      <Label htmlFor="cidade">Cidade</Label>
                      <Input
                        id="cidade"
                        value={empresa?.cidade || ""}
                        onChange={(e) => setEmpresa({ ...empresa, cidade: e.target.value })}
                      />
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label htmlFor="uf">Estado</Label>
                      <Select
                        value={empresa?.uf || ""}
                        onValueChange={(value) => setEmpresa({ ...empresa, uf: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="SP">SP</SelectItem>
                          <SelectItem value="RJ">RJ</SelectItem>
                          <SelectItem value="MG">MG</SelectItem>
                          <SelectItem value="AC">AC</SelectItem>
                          <SelectItem value="AL">AL</SelectItem>
                          <SelectItem value="AP">AP</SelectItem>
                          <SelectItem value="AM">AM</SelectItem>
                          <SelectItem value="BA">BA</SelectItem>
                          <SelectItem value="CE">CE</SelectItem>
                          <SelectItem value="DF">DF</SelectItem>
                          <SelectItem value="ES">ES</SelectItem>
                          <SelectItem value="GO">GO</SelectItem>
                          <SelectItem value="MA">MA</SelectItem>
                          <SelectItem value="MT">MT</SelectItem>
                          <SelectItem value="MS">MS</SelectItem>
                          <SelectItem value="PA">PA</SelectItem>
                          <SelectItem value="PB">PB</SelectItem>
                          <SelectItem value="PR">PR</SelectItem>
                          <SelectItem value="PE">PE</SelectItem>
                          <SelectItem value="PI">PI</SelectItem>
                          <SelectItem value="RN">RN</SelectItem>
                          <SelectItem value="RS">RS</SelectItem>
                          <SelectItem value="RO">RO</SelectItem>
                          <SelectItem value="RR">RR</SelectItem>
                          <SelectItem value="SC">SC</SelectItem>
                          <SelectItem value="SE">SE</SelectItem>
                          <SelectItem value="TO">TO</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="fone">Fone</Label>
                    <Input
                      id="fone"
                      value={empresa?.fone || ""}
                      onChange={(e) => setEmpresa({ ...empresa, fone: e.target.value })}
                      placeholder="(00) 0000-0000"
                    />
                  </div>

                  <div className="grid grid-cols-4 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="telefone">Telefone</Label>
                      <Input
                        id="telefone"
                        value={empresa?.telefone || ""}
                        onChange={(e) => setEmpresa({ ...empresa, telefone: e.target.value })}
                        placeholder="(00) 00000-0000"
                      />
                    </div>
                    <div className="col-span-2 space-y-2">
                      <Label htmlFor="fax">Fax</Label>
                      <Input
                        id="fax"
                        value={empresa?.fax || ""}
                        onChange={(e) => setEmpresa({ ...empresa, fax: e.target.value })}
                        placeholder="(00) 0000-0000"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="cep">CEP</Label>
                      <Input
                        id="cep"
                        value={empresa?.cep || ""}
                        onChange={(e) => setEmpresa({ ...empresa, cep: e.target.value })}
                        placeholder="00000-000"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="slug">URL Loja Online (Store Pop)</Label>
                      <div className="flex items-center gap-1">
                        <span className="text-xs text-gray-500">/loja/</span>
                        <Input
                          id="slug"
                          value={empresa?.slug || ""}
                          onChange={(e) => setEmpresa({ ...empresa, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
                          placeholder="nome-da-loja"
                          className="flex-1"
                        />
                      </div>
                      <p className="text-xs text-gray-500">Ex: lojas-caraibeiras (somente letras, numeros e hifens)</p>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">E-mail</Label>
                      <Input
                        id="email"
                        type="email"
                        value={empresa?.email || ""}
                        onChange={(e) => setEmpresa({ ...empresa, email: e.target.value })}
                        placeholder="contato@empresa.com"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="site_url">Site/Url</Label>
                    <Input
                      id="site_url"
                      value={empresa?.site_url || ""}
                      onChange={(e) => setEmpresa({ ...empresa, site_url: e.target.value })}
                      placeholder="https://www.empresa.com.br"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="grupo_empresarial_id">Grupo Empresarial</Label>
                    <Select
                      value={empresa?.grupo_empresarial_id?.toString() || "none"}
                      onValueChange={(value) =>
                        setEmpresa({
                          ...empresa,
                          grupo_empresarial_id: value === "none" ? null : Number.parseInt(value),
                        })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione um grupo empresarial" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Nenhum</SelectItem>
                        {gruposEmpresariais.map((grupo) => (
                          <SelectItem key={grupo.id} value={grupo.id.toString()}>
                            {grupo.codigo} - {grupo.nome}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-4 p-4 bg-slate-50 rounded-lg">
                    <div>
                      <Label className="text-sm text-muted-foreground">Total de Filiais</Label>
                      <p className="text-2xl font-bold text-foreground">{totalFiliais}</p>
                    </div>
                    <Link href="/cadastros/filiais" className="ml-auto">
                      <Button type="button" variant="outline" size="sm">
                        Ver Filiais
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>

              {/* Card de Dados Fiscais e Operacionais */}
              <Card>
                <CardHeader className="bg-blue-50">
                  <CardTitle className="text-lg text-blue-800">Dados Fiscais e Operacionais</CardTitle>
                </CardHeader>
                <CardContent className="pt-6 space-y-4">
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="regime_tributario">Regime Tributario</Label>
                      <Select
                        value={empresa?.regime_tributario || "simples_nacional"}
                        onValueChange={(value) => setEmpresa({ ...empresa, regime_tributario: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="simples_nacional">Simples Nacional</SelectItem>
                          <SelectItem value="lucro_presumido">Lucro Presumido</SelectItem>
                          <SelectItem value="lucro_real">Lucro Real</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="crt">CRT</Label>
                      <Select
                        value={empresa?.crt || "1"}
                        onValueChange={(value) => setEmpresa({ ...empresa, crt: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 - Simples Nacional</SelectItem>
                          <SelectItem value="2">2 - Simples Nacional (Excesso)</SelectItem>
                          <SelectItem value="3">3 - Regime Normal</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="custo_operacional">Custo Operacional (%)</Label>
                      <Input
                        id="custo_operacional"
                        type="number"
                        step="0.01"
                        min="0"
                        max="100"
                        value={empresa?.custo_operacional || "0"}
                        onChange={(e) => setEmpresa({ ...empresa, custo_operacional: parseFloat(e.target.value) || 0 })}
                        placeholder="0.00"
                      />
                      <p className="text-xs text-muted-foreground">Percentual sobre custo de compra para cobrir despesas operacionais</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="ambiente_nfce">Ambiente NFCe</Label>
                      <Select
                        value={empresa?.ambiente_nfce || "HOMOLOGACAO"}
                        onValueChange={(value) => setEmpresa({ ...empresa, ambiente_nfce: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="HOMOLOGACAO">Homologacao (Testes)</SelectItem>
                          <SelectItem value="PRODUCAO">Producao</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="serie_nfce">Serie NFCe</Label>
                      <Input
                        id="serie_nfce"
                        type="number"
                        min="1"
                        value={empresa?.serie_nfce || 1}
                        onChange={(e) => setEmpresa({ ...empresa, serie_nfce: parseInt(e.target.value) || 1 })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="numero_nfce_atual">Proximo Numero NFCe</Label>
                      <Input
                        id="numero_nfce_atual"
                        type="number"
                        min="0"
                        value={(empresa?.numero_nfce_atual || 0) + 1}
                        disabled
                        className="bg-muted"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <div className="grid grid-cols-2 gap-6">
                <Card>
                  <CardHeader className="bg-gray-50">
                    <CardTitle className="text-base">Cabecalho de Relatorios</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <Textarea
                      value={empresa?.cabecalho_relatorios || ""}
                      onChange={(e) => setEmpresa({ ...empresa, cabecalho_relatorios: e.target.value })}
                      rows={8}
                      placeholder="Texto que aparecera no cabecalho dos relatorios&#10;Ex:&#10;LOJAO CARAIBEIRAS&#10;Rua 12 de Outubro n. 123&#10;Lapa - Sao Paulo"
                      className="resize-none font-mono text-sm"
                    />
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="bg-gray-50">
                    <CardTitle className="text-base">Marketing</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <Textarea
                      value={empresa?.mensagem_marketing || ""}
                      onChange={(e) => setEmpresa({ ...empresa, mensagem_marketing: e.target.value })}
                      rows={8}
                      placeholder="Mensagem de marketing&#10;Ex: TEMOS O MELHOR PRECO EM ARTIGOS DE CASA"
                      className="resize-none font-mono text-sm"
                    />
                  </CardContent>
                </Card>
              </div>

  {/* Card Empresa Desenvolvedora - só aparece se não existir outra empresa desenvolvedora OU se esta empresa já for a desenvolvedora */}
  {(!existeOutraDesenvolvedora || empresa?.empresa_desenvolvedora) && (
  <Card className="border-amber-200 bg-amber-50/50">
    <CardHeader className="bg-amber-100/50">
      <CardTitle className="text-base flex items-center gap-2 text-amber-800">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6"></polyline>
          <polyline points="8 6 2 12 8 18"></polyline>
        </svg>
        Configuração de Desenvolvedor
      </CardTitle>
    </CardHeader>
    <CardContent className="pt-6">
      <div className="flex items-center space-x-3">
        <input
          type="checkbox"
          id="empresa_desenvolvedora"
          checked={empresa?.empresa_desenvolvedora || false}
          onChange={(e) => setEmpresa({ ...empresa, empresa_desenvolvedora: e.target.checked })}
          className="h-5 w-5 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
        />
        <Label htmlFor="empresa_desenvolvedora" className="text-amber-800 font-medium">
          Esta é uma empresa desenvolvedora/suporte
        </Label>
      </div>
      <p className="text-sm text-amber-700 mt-2">
        Ao marcar esta opção, o menu "Desenvolvedor" ficará visível no sistema, permitindo gerenciar empresas, licenças e usuários master.
      </p>
    </CardContent>
  </Card>
  )}
  </TabsContent>
  
  <TabsContent value="ordem">
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-gray-500">Funcionalidade de ordenação em desenvolvimento</p>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="relatorios">
              <Card>
                <CardContent className="py-12 text-center">
                  <p className="text-gray-500">Relatórios específicos em desenvolvimento</p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {error && <div className="mt-4 rounded-lg bg-red-50 p-4 text-sm text-red-600">{error}</div>}

          <div className="mt-6 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => router.push("/cadastros/empresa")}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || uploadingLogo}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  )
}
