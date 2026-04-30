"use client"

import React from "react"
import { useEffect, useState } from "react"
import { createBrowserClient } from "@/lib/supabase-browser"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Loader2, X, ImageIcon, CheckSquare, Square, Save } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { toast } from "sonner"

export default function EditarFamiliaPage() {
  const params = useParams()
  const router = useRouter()
  const id = params.id as string
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  
  const [codigo, setCodigo] = useState(0)
  const [descricao, setDescricao] = useState("")
  const [ordem, setOrdem] = useState(0)
  const [imagemUrl, setImagemUrl] = useState("")
  const [aplicarImagemProdutos, setAplicarImagemProdutos] = useState(false)
  const [aplicarImagemProdutosOriginal, setAplicarImagemProdutosOriginal] = useState(false)
  const [ativo, setAtivo] = useState(true)
  
  const supabase = createBrowserClient()

  useEffect(() => {
    async function carregarDados() {
      try {
        // Buscar empresa_id do usuário
        const { data: { user } } = await supabase.auth.getUser()
        if (user) {
          const { data: companyUser } = await supabase
            .from("company_users")
            .select("empresa_id")
            .eq("user_id", user.id)
            .maybeSingle()
          
          if (companyUser?.empresa_id) {
            setEmpresaId(companyUser.empresa_id)
          }
        }

        const { data, error: err } = await supabase
          .from("familias_produtos")
          .select("*")
          .eq("id", id)
          .single()
        
        if (err || !data) {
          setError("Família não encontrada")
          setLoading(false)
          return
        }
        
        setCodigo(data.codigo || 0)
        setDescricao(data.descricao || "")
        setOrdem(data.ordem || 0)
        setImagemUrl(data.imagem_url || "")
        setAplicarImagemProdutos(data.aplicar_imagem_produtos || false)
        setAplicarImagemProdutosOriginal(data.aplicar_imagem_produtos || false)
        setAtivo(data.ativo !== false)
        setLoading(false)
      } catch (err) {
        setError("Erro ao carregar dados")
        setLoading(false)
      }
    }
    
    carregarDados()
  }, [id, supabase])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setUploadingImage(true)
    setError(null)
    const file = files[0]

    if (!file.type.startsWith("image/")) {
      toast.error("Por favor, selecione apenas arquivos de imagem")
      setUploadingImage(false)
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error("A imagem deve ter no máximo 5MB")
      setUploadingImage(false)
      return
    }

    try {
      const fileExt = file.name.split('.').pop()
      const fileName = `familias/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
      
      const { error: uploadError } = await supabase.storage
        .from('produtos')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        })
      
      if (uploadError) {
        throw uploadError
      }
      
      const { data: { publicUrl } } = supabase.storage
        .from('produtos')
        .getPublicUrl(fileName)
      
      setImagemUrl(publicUrl)
      setUploadingImage(false)
    } catch (err: any) {
      toast.error(err.message || "Erro ao fazer upload da imagem")
      setUploadingImage(false)
    }
  }

  const removerImagem = () => {
    setImagemUrl("")
    setAplicarImagemProdutos(false)
  }

  const salvar = async () => {
    if (!descricao.trim()) {
      toast.error("Descrição é obrigatória")
      return
    }
    
    setSaving(true)
    setError(null)
    
    try {
      const { error: err } = await supabase
        .from("familias_produtos")
        .update({
          codigo,
          descricao: descricao.trim().toUpperCase(),
          ordem,
          imagem_url: imagemUrl || null,
          aplicar_imagem_produtos: aplicarImagemProdutos,
          ativo,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
      
      if (err) throw err
      
      // Se aplicar imagem aos produtos mudou
      if (aplicarImagemProdutos !== aplicarImagemProdutosOriginal) {
        if (aplicarImagemProdutos && imagemUrl) {
          // Aplicar imagem a todos os produtos da família
          await supabase
            .from("produtos")
            .update({ imagem_url: imagemUrl })
            .eq("familia_id", id)
        } else if (!aplicarImagemProdutos && aplicarImagemProdutosOriginal) {
          // Remover imagem de todos os produtos da família
          await supabase
            .from("produtos")
            .update({ imagem_url: null })
            .eq("familia_id", id)
        }
      } else if (aplicarImagemProdutos && imagemUrl) {
        // Se continua marcado e tem imagem, garantir que todos os produtos tenham a imagem
        await supabase
          .from("produtos")
          .update({ imagem_url: imagemUrl })
          .eq("familia_id", id)
      }
      
      toast.success("Família atualizada com sucesso!")
      router.push("/cadastros/familias")
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar família")
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    )
  }

  if (error && !descricao) {
    return (
      <div className="container mx-auto p-6">
        <Card className="max-w-md mx-auto">
          <CardContent className="pt-6 text-center">
            <p className="text-destructive mb-4">{error}</p>
            <Link href="/cadastros/familias">
              <Button>Voltar</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto p-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href="/cadastros/familias">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Editar Família</h1>
          <p className="text-muted-foreground">Edite os dados da família de produtos</p>
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive">
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Dados da Família</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="codigo">Código</Label>
              <Input
                id="codigo"
                value={String(codigo).padStart(4, '0')}
                disabled
                className="bg-muted"
              />
              <p className="text-xs text-muted-foreground">Gerado automaticamente</p>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="descricao">Descrição *</Label>
              <Input
                id="descricao"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Nome da família"
                className="uppercase"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="ordem">Ordem de Exibição</Label>
              <Input
                id="ordem"
                type="number"
                value={ordem}
                onChange={(e) => setOrdem(Number(e.target.value))}
                placeholder="0"
              />
            </div>
            <div className="flex items-center gap-2 pt-8">
              <input
                type="checkbox"
                id="ativo"
                checked={ativo}
                onChange={(e) => setAtivo(e.target.checked)}
                className="h-4 w-4"
              />
              <Label htmlFor="ativo">Família Ativa</Label>
            </div>
          </div>

          {/* Upload de Imagem */}
          <div className="space-y-2">
            <Label>Imagem da Família</Label>
            {imagemUrl ? (
              <div className="flex gap-4 items-start">
                <div className="relative w-40 h-40 border rounded-lg overflow-hidden">
                  <img 
                    src={imagemUrl} 
                    alt={descricao}
                    className="w-full h-full object-cover"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6"
                    onClick={removerImagem}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                
                {/* Checkbox para aplicar em todos os produtos */}
                <div className="flex-1 p-4 border rounded-lg bg-muted/50">
                  <button
                    type="button"
                    onClick={() => setAplicarImagemProdutos(!aplicarImagemProdutos)}
                    className="flex items-start gap-3 text-left w-full"
                  >
                    {aplicarImagemProdutos ? (
                      <CheckSquare className="h-5 w-5 text-primary mt-0.5" />
                    ) : (
                      <Square className="h-5 w-5 text-muted-foreground mt-0.5" />
                    )}
                    <div>
                      <p className="font-medium">Aplicar imagem a todos os produtos</p>
                      <p className="text-sm text-muted-foreground">
                        Ao marcar esta opção, a imagem será aplicada automaticamente a todos os produtos 
                        que pertencem a esta família. Se desmarcar posteriormente, a imagem será removida 
                        de todos os produtos.
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            ) : (
              <div
                className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer hover:bg-muted/50 transition-colors"
                onClick={() => document.getElementById('image-upload')?.click()}
              >
                <input
                  id="image-upload"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                />
                {uploadingImage ? (
                  <Loader2 className="h-8 w-8 animate-spin mx-auto text-muted-foreground" />
                ) : (
                  <>
                    <ImageIcon className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">
                      Clique para adicionar uma imagem
                    </p>
                    <p className="text-xs text-muted-foreground">PNG, JPG até 5MB</p>
                  </>
                )}
              </div>
            )}
          </div>
          
          <div className="flex gap-4 pt-4">
            <Button onClick={salvar} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Salvar Alterações
                </>
              )}
            </Button>
            <Link href="/cadastros/familias">
              <Button variant="outline">Cancelar</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
