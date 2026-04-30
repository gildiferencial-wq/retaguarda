"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createBrowserClient } from "@/lib/supabase-browser"
import { ArrowLeft, Save, Loader2, ImageIcon, X, CheckSquare, Square } from "lucide-react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"

export default function NovaFamiliaPage() {
  const router = useRouter()
  const supabase = createBrowserClient()
  const [loading, setLoading] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [imagemUrl, setImagemUrl] = useState("")
  const [aplicarImagemProdutos, setAplicarImagemProdutos] = useState(false)
  const [proximoCodigo, setProximoCodigo] = useState("")
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    codigo: "",
    descricao: "",
    ordem: "0",
    ativo: true,
  })

  // Carregar empresaId e próximo código
  useEffect(() => {
    async function init() {
      try {
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) return

        const { data: companyUser } = await supabase
          .from("company_users")
          .select("empresa_id")
          .eq("user_id", user.id)
          .maybeSingle()

        if (companyUser?.empresa_id) {
          setEmpresaId(companyUser.empresa_id)
          
          // Buscar próximo código
          const { data: ultimaFamilia } = await supabase
            .from("familias_produtos")
            .select("codigo")
            .eq("empresa_id", companyUser.empresa_id)
            .order("codigo", { ascending: false })
            .limit(1)
            .maybeSingle()

          const ultimoCodigo = ultimaFamilia?.codigo || 0
          const novoCodigo = String(ultimoCodigo + 1).padStart(4, "0")
          setProximoCodigo(novoCodigo)
          setFormData(prev => ({ ...prev, codigo: novoCodigo }))
        }
      } catch (err) {
        console.error("Erro ao inicializar:", err)
      }
    }
    init()
  }, [supabase])

  // Upload de imagem
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !empresaId) return

    setUploadingImage(true)
    try {
      const fileExt = file.name.split(".").pop()
      const fileName = `familia-${Date.now()}.${fileExt}`
      const filePath = `${empresaId}/familias/${fileName}`

      const { error: uploadError } = await supabase.storage
        .from("produtos")
        .upload(filePath, file)

      if (uploadError) throw uploadError

      const { data: { publicUrl } } = supabase.storage
        .from("produtos")
        .getPublicUrl(filePath)

      setImagemUrl(publicUrl)
      toast.success("Imagem enviada com sucesso!")
    } catch (err: any) {
      toast.error("Erro ao enviar imagem: " + err.message)
    } finally {
      setUploadingImage(false)
    }
  }

  const removerImagem = () => {
    setImagemUrl("")
    setAplicarImagemProdutos(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!empresaId) {
      toast.error("Empresa não identificada")
      return
    }
    
    if (!formData.descricao.trim()) {
      toast.error("Informe a descrição da família")
      return
    }

    setLoading(true)
    try {
      const { error } = await supabase.from("familias_produtos").insert([
        {
          empresa_id: empresaId,
          codigo: Number.parseInt(formData.codigo) || 0,
          descricao: formData.descricao.toUpperCase(),
          ordem: Number.parseInt(formData.ordem) || 0,
          ativo: formData.ativo,
          imagem_url: imagemUrl || null,
          aplicar_imagem_produtos: aplicarImagemProdutos,
        },
      ])

      if (error) throw error

      toast.success("Família cadastrada com sucesso!")
      router.push("/cadastros/familias")
      router.refresh()
    } catch (err: any) {
      toast.error("Erro ao salvar: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/cadastros/familias">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div>
              <h1 className="text-xl font-bold">Nova Família</h1>
              <p className="text-sm text-muted-foreground">Cadastrar nova família de produtos</p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-4xl mx-auto px-4 py-6">
        <form onSubmit={handleSubmit}>
          <Card>
            <CardHeader>
              <CardTitle>Dados da Família</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>Código</Label>
                  <Input
                    value={formData.codigo}
                    disabled
                    className="bg-muted"
                  />
                  <span className="text-xs text-muted-foreground">Gerado automaticamente</span>
                </div>
                <div className="space-y-2 md:col-span-2">
                  <Label>Descrição *</Label>
                  <Input
                    value={formData.descricao}
                    onChange={(e) => setFormData({ ...formData, descricao: e.target.value })}
                    placeholder="Nome da família"
                    className="uppercase"
                    required
                    autoFocus
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Ordem de Exibição</Label>
                  <Input
                    type="number"
                    value={formData.ordem}
                    onChange={(e) => setFormData({ ...formData, ordem: e.target.value })}
                  />
                </div>
                <div className="space-y-2 flex items-end">
                  <Button
                    type="button"
                    variant={formData.ativo ? "default" : "outline"}
                    onClick={() => setFormData({ ...formData, ativo: !formData.ativo })}
                  >
                    {formData.ativo ? "Ativo" : "Inativo"}
                  </Button>
                </div>
              </div>

              {/* Upload de Imagem */}
              <div className="space-y-4">
                <Label>Imagem da Família</Label>
                
                {imagemUrl ? (
                  <div className="relative w-48 h-48 border rounded-lg overflow-hidden">
                    <img src={imagemUrl} alt="Família" className="w-full h-full object-cover" />
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      className="absolute top-2 right-2"
                      onClick={removerImagem}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    <label className="cursor-pointer">
                      <div className="w-48 h-48 border-2 border-dashed rounded-lg flex flex-col items-center justify-center text-muted-foreground hover:border-primary hover:text-primary transition-colors">
                        {uploadingImage ? (
                          <Loader2 className="h-8 w-8 animate-spin" />
                        ) : (
                          <>
                            <ImageIcon className="h-8 w-8 mb-2" />
                            <span className="text-sm">Clique para enviar</span>
                          </>
                        )}
                      </div>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleImageUpload}
                        className="hidden"
                        disabled={uploadingImage}
                      />
                    </label>
                  </div>
                )}

                {/* Checkbox aplicar imagem */}
                {imagemUrl && (
                  <div 
                    className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg cursor-pointer"
                    onClick={() => setAplicarImagemProdutos(!aplicarImagemProdutos)}
                  >
                    {aplicarImagemProdutos ? (
                      <CheckSquare className="h-5 w-5 text-blue-600" />
                    ) : (
                      <Square className="h-5 w-5 text-gray-400" />
                    )}
                    <div>
                      <p className="font-medium text-sm">Aplicar imagem em todos os produtos</p>
                      <p className="text-xs text-muted-foreground">
                        Quando marcado, esta imagem será usada para todos os produtos desta família
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Footer */}
          <div className="flex justify-end gap-3 mt-6">
            <Link href="/cadastros/familias">
              <Button type="button" variant="outline">Cancelar</Button>
            </Link>
            <Button type="submit" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Salvar
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
