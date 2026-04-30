"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { Plus, Pencil, Trash2, ListChecks, ArrowLeft, Camera, Image, X, Upload, Share2, Eye, Check } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"

interface Etapa {
  id: string
  nome: string
  descricao: string | null
  ordem: number
  tempo_estimado_minutos: number | null
  gerar_romaneio: boolean
  custo_mao_obra: number | null
  ativa: boolean
}

interface EtapaFoto {
  id: number
  url: string
  legenda: string | null
  nome_arquivo: string | null
  ordem_exibicao: number
}

export default function CadastroEtapasPage() {
  const supabase = createClient()
  const [etapas, setEtapas] = useState<Etapa[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editando, setEditando] = useState<Etapa | null>(null)
  const [empresaId, setEmpresaId] = useState<string>("")

  // Form fields
  const [nome, setNome] = useState("")
  const [descricao, setDescricao] = useState("")
  const [ordem, setOrdem] = useState(1)
  const [tempoEstimado, setTempoEstimado] = useState(0)
  const [gerarRomaneio, setGerarRomaneio] = useState(false)
  const [custoMaoObra, setCustoMaoObra] = useState(0)
  
  // Fotos
  const [fotos, setFotos] = useState<EtapaFoto[]>([])
  const [dialogFotosOpen, setDialogFotosOpen] = useState(false)
  const [etapaFotos, setEtapaFotos] = useState<Etapa | null>(null)
  const [uploadingFoto, setUploadingFoto] = useState(false)
  const [legendaFoto, setLegendaFoto] = useState("")
  const [fotoExpandida, setFotoExpandida] = useState<EtapaFoto | null>(null)
  const [fotoIndex, setFotoIndex] = useState(0)
  const [fotosSelecionadas, setFotosSelecionadas] = useState<number[]>([])

  useEffect(() => {
    const init = async () => {
      const operadorStr = localStorage.getItem("operador")
      if (operadorStr) {
        const op = JSON.parse(operadorStr)
        setEmpresaId(op.empresa_id)
      }
    }
    init()
  }, [])

  useEffect(() => {
    if (empresaId) carregarEtapas()
  }, [empresaId])

  const carregarEtapas = async () => {
    setLoading(true)
    const { data } = await supabase
      .from("producao_etapas")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("ordem")
    setEtapas(data || [])
    setLoading(false)
  }

  const abrirNovo = () => {
    setEditando(null)
    setNome("")
    setDescricao("")
    setOrdem((etapas.length || 0) + 1)
    setTempoEstimado(0)
    setGerarRomaneio(false)
    setCustoMaoObra(0)
    setDialogOpen(true)
  }

  const abrirEditar = (etapa: Etapa) => {
    setEditando(etapa)
    setNome(etapa.nome)
    setDescricao(etapa.descricao || "")
    setOrdem(etapa.ordem)
    setTempoEstimado(etapa.tempo_estimado_minutos || 0)
    setGerarRomaneio(etapa.gerar_romaneio || false)
    setCustoMaoObra(etapa.custo_mao_obra || 0)
    setDialogOpen(true)
  }

  const salvar = async () => {
    if (!nome.trim()) {
      toast.error("Nome da etapa e obrigatorio")
      return
    }

    const dados = {
      empresa_id: empresaId,
      nome: nome.trim(),
      descricao: descricao.trim() || null,
      ordem,
      tempo_estimado_minutos: tempoEstimado || null,
      gerar_romaneio: gerarRomaneio,
      custo_mao_obra: custoMaoObra || null,
      ativa: true,
    }

    if (editando) {
      const { error } = await supabase
        .from("producao_etapas")
        .update(dados)
        .eq("id", editando.id)
      if (error) {
        toast.error("Erro ao atualizar: " + error.message)
        return
      }
      toast.success("Etapa atualizada")
    } else {
      const { error } = await supabase
        .from("producao_etapas")
        .insert(dados)
      if (error) {
        toast.error("Erro ao salvar: " + error.message)
        return
      }
      toast.success("Etapa cadastrada")
    }

    setDialogOpen(false)
    carregarEtapas()
  }

  const excluir = async (id: string) => {
    if (!confirm("Deseja excluir esta etapa?")) return
    const { error } = await supabase
      .from("producao_etapas")
      .delete()
      .eq("id", id)
    if (error) {
      toast.error("Erro ao excluir: " + error.message)
      return
    }
    toast.success("Etapa excluida")
    carregarEtapas()
  }

  // === FUNCOES DE FOTOS ===
  const abrirFotos = async (etapa: Etapa) => {
    setEtapaFotos(etapa)
    await carregarFotos(etapa.id)
    setDialogFotosOpen(true)
  }

  const carregarFotos = async (etapaId: string) => {
    const { data } = await supabase
      .from("producao_etapas_fotos")
      .select("*")
      .eq("etapa_producao_id", etapaId)
      .order("ordem_exibicao")
    setFotos(data || [])
  }

  // Função para abrir catálogo diretamente
  const abrirCatalogo = async (etapa: Etapa) => {
    setEtapaFotos(etapa)
    
    const { data } = await supabase
      .from("producao_etapas_fotos")
      .select("*")
      .eq("etapa_producao_id", etapa.id)
      .order("ordem_exibicao")
    
    const fotosCarregadas = data || []
    setFotos(fotosCarregadas)
    
    if (fotosCarregadas.length > 0) {
      setFotoExpandida(fotosCarregadas[0])
      setFotoIndex(0)
    } else {
      toast.info("Nenhuma foto cadastrada para esta etapa")
    }
  }

  const handleUploadFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !etapaFotos) return
    
    // Limite de 5 fotos
    if (fotos.length >= 5) {
      toast.error("Limite de 5 fotos por etapa")
      return
    }

    // Pedir legenda
    const legenda = prompt("Digite uma legenda para a foto (opcional):")
    
    setUploadingFoto(true)
    try {
      // Comprimir a imagem antes do upload
      const compressImage = (file: File): Promise<Blob> => {
        return new Promise((resolve) => {
          const reader = new FileReader()
          reader.onload = (ev) => {
            const img = document.createElement("img")
            img.src = ev.target?.result as string
            img.onload = () => {
              const canvas = document.createElement("canvas")
              const maxSize = 1200
              let { width, height } = img
              if (width > height && width > maxSize) {
                height = (height * maxSize) / width
                width = maxSize
              } else if (height > maxSize) {
                width = (width * maxSize) / height
                height = maxSize
              }
              canvas.width = width
              canvas.height = height
              const ctx = canvas.getContext("2d")
              ctx?.drawImage(img, 0, 0, width, height)
              canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.8)
            }
          }
          reader.readAsDataURL(file)
        })
      }

      const compressedBlob = await compressImage(file)
      const fileName = `${empresaId}/${etapaFotos.id}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, "_")}`
      
      // Upload para Supabase Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("etapas-fotos")
        .upload(fileName, compressedBlob, {
          contentType: "image/jpeg",
          upsert: false,
        })
      
      if (uploadError) {
        toast.error("Erro no upload: " + uploadError.message)
        setUploadingFoto(false)
        return
      }

      // Obter URL pública
      const { data: urlData } = supabase.storage
        .from("etapas-fotos")
        .getPublicUrl(fileName)
      
      // Salvar referência no banco
      const { error } = await supabase
        .from("producao_etapas_fotos")
        .insert({
          empresa_id: empresaId,
          etapa_producao_id: etapaFotos.id,
          url: urlData.publicUrl,
          storage_path: fileName,
          nome_arquivo: file.name,
          legenda: legenda || null,
          tamanho_bytes: compressedBlob.size,
          tipo_mime: "image/jpeg",
          ordem_exibicao: fotos.length + 1,
        })
      
      if (error) {
        toast.error("Erro ao salvar foto: " + error.message)
      } else {
        toast.success("Foto adicionada!")
        carregarFotos(etapaFotos.id)
      }
    } catch (err) {
      toast.error("Erro ao processar foto")
    }
    setUploadingFoto(false)
  }

  const excluirFoto = async (fotoId: number) => {
    if (!confirm("Excluir esta foto?")) return
    const { error } = await supabase
      .from("producao_etapas_fotos")
      .delete()
      .eq("id", fotoId)
    if (error) {
      toast.error("Erro ao excluir: " + error.message)
      return
    }
    toast.success("Foto excluida")
    if (etapaFotos) carregarFotos(etapaFotos.id)
  }

  const editarLegenda = async (foto: EtapaFoto) => {
    const novaLegenda = prompt("Nova legenda:", foto.legenda || "")
    if (novaLegenda === null) return
    
    const { error } = await supabase
      .from("producao_etapas_fotos")
      .update({ legenda: novaLegenda || null })
      .eq("id", foto.id)
    
    if (error) {
      toast.error("Erro ao atualizar: " + error.message)
    } else {
      toast.success("Legenda atualizada")
      if (etapaFotos) carregarFotos(etapaFotos.id)
    }
  }

const compartilharWhatsApp = async (fotosIds: number[]) => {
    const fotosParaEnviar = fotos.filter(f => fotosIds.includes(f.id))
    if (fotosParaEnviar.length === 0) return

    // Converter base64 para blob/file
    const base64ToBlob = (base64: string): Blob => {
      const parts = base64.split(",")
      const mime = parts[0].match(/:(.*?);/)?.[1] || "image/jpeg"
      const bstr = atob(parts[1])
      const arr = new Uint8Array(bstr.length)
      for (let i = 0; i < bstr.length; i++) arr[i] = bstr.charCodeAt(i)
      return new Blob([arr], { type: mime })
    }

    // Montar legendas
    const legendas = fotosParaEnviar.map((f, i) => `${i + 1}. ${f.legenda || "Foto"}`).join("\n")
    const texto = `*Etapa: ${etapaFotos?.nome}*\n\n${legendas}`

    // Verificar se Web Share API com arquivos é suportada
    if (navigator.share && navigator.canShare) {
      try {
        const files = fotosParaEnviar.map((foto, idx) => {
          const blob = base64ToBlob(foto.url)
          return new File([blob], `foto_${idx + 1}.jpg`, { type: "image/jpeg" })
        })

        const shareData = { text: texto, files }
        
        if (navigator.canShare(shareData)) {
          await navigator.share(shareData)
          toast.success("Fotos compartilhadas!")
          return
        }
      } catch (err) {
        console.log("Share API falhou, usando fallback")
      }
    }

    // Fallback: abrir WhatsApp apenas com texto
    toast.info("Baixe as fotos e anexe manualmente no WhatsApp")
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, "_blank")
  }

  const abrirFotoExpandida = (foto: EtapaFoto, index: number) => {
    setFotoExpandida(foto)
    setFotoIndex(index)
  }

  const navegarFoto = (direcao: number) => {
    const novoIndex = fotoIndex + direcao
    if (novoIndex >= 0 && novoIndex < fotos.length) {
      setFotoIndex(novoIndex)
      setFotoExpandida(fotos[novoIndex])
    }
  }

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard?returnModule=10&returnSubmenu=2">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-5 w-5" /></Button>
          </Link>
          <div className="flex items-center gap-2">
            <ListChecks className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Cadastro de Etapas (Processos)</h1>
              <p className="text-sm text-muted-foreground">Defina as etapas do processo produtivo</p>
            </div>
          </div>
        </div>
        <Button onClick={abrirNovo}>
          <Plus className="h-4 w-4 mr-2" /> Nova Etapa
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-16">Ordem</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Descricao</TableHead>
                <TableHead className="w-32 text-center">Tempo Est. (min)</TableHead>
                <TableHead className="w-24 text-center">Romaneio</TableHead>
                <TableHead className="w-24 text-right">Custo M.O.</TableHead>
                <TableHead className="w-20 text-center">Status</TableHead>
                <TableHead className="w-20 text-center">Fotos</TableHead>
                <TableHead className="w-24"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Carregando...</TableCell>
                </TableRow>
              ) : etapas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                    Nenhuma etapa cadastrada. Clique em "Nova Etapa" para comecar.
                  </TableCell>
                </TableRow>
              ) : (
                etapas.map((etapa) => (
                  <TableRow key={etapa.id}>
                    <TableCell className="font-mono font-bold text-center">{etapa.ordem}</TableCell>
                    <TableCell className="font-medium">{etapa.nome}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">{etapa.descricao || "-"}</TableCell>
                    <TableCell className="text-center">{etapa.tempo_estimado_minutos || "-"}</TableCell>
                    <TableCell className="text-center">
                      {etapa.gerar_romaneio ? (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-purple-100 text-purple-800">Sim</span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {etapa.custo_mao_obra ? `R$ ${Number(etapa.custo_mao_obra).toFixed(2)}` : "-"}
                    </TableCell>
                    <TableCell className="text-center">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${etapa.ativa ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}>
                        {etapa.ativa ? "Ativa" : "Inativa"}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => abrirFotos(etapa)}
                          className="h-8 px-2"
                          title="Adicionar Foto"
                        >
                          <Camera className="h-3.5 w-3.5" />
                        </Button>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          onClick={() => abrirCatalogo(etapa)}
                          className="h-8 px-2 border-green-500 text-green-600 hover:bg-green-50"
                          title="Ver Catálogo"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => abrirEditar(etapa)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" onClick={() => excluir(etapa.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Dialog Cadastro/Edicao */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando ? "Editar Etapa" : "Nova Etapa"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome da Etapa *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Corte, Costura, Embalagem..." />
            </div>
            <div>
              <Label>Descricao</Label>
              <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Descricao detalhada da etapa..." rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Ordem</Label>
                <Input type="number" value={ordem} onChange={(e) => setOrdem(parseInt(e.target.value) || 1)} min={1} />
              </div>
              <div>
                <Label>Tempo Estimado (min)</Label>
                <Input type="number" value={tempoEstimado} onChange={(e) => setTempoEstimado(parseInt(e.target.value) || 0)} min={0} />
              </div>
            </div>
            
            <div>
              <Label>Custo Mao de Obra (R$)</Label>
              <Input 
                type="number" 
                value={custoMaoObra} 
                onChange={(e) => setCustoMaoObra(parseFloat(e.target.value) || 0)} 
                min={0} 
                step={0.01}
                placeholder="0,00"
              />
              <p className="text-xs text-muted-foreground mt-1">Valor pago ao prestador externo por esta etapa</p>
            </div>
            
            <div className="flex items-center space-x-3 p-4 border rounded-lg bg-purple-50">
              <Checkbox 
                id="gerar_romaneio" 
                checked={gerarRomaneio} 
                onCheckedChange={(checked) => setGerarRomaneio(checked as boolean)}
              />
              <div>
                <Label htmlFor="gerar_romaneio" className="cursor-pointer font-medium">Permite Gerar Romaneio</Label>
                <p className="text-xs text-muted-foreground">
                  Habilita envio para producao externa com parceiros/colaboradores
                </p>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancelar</Button>
            <Button onClick={salvar}>{editando ? "Atualizar" : "Cadastrar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Fotos - Ampliado */}
      <Dialog open={dialogFotosOpen} onOpenChange={setDialogFotosOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Camera className="h-6 w-6 text-blue-600" />
              Fotos da Etapa: {etapaFotos?.nome}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Área de upload */}
            <label>
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleUploadFoto}
                className="hidden"
                disabled={uploadingFoto || fotos.length >= 5}
              />
              <div className={`border-2 border-dashed border-blue-300 rounded-xl p-8 text-center cursor-pointer hover:bg-blue-50 transition ${fotos.length >= 5 ? "opacity-50 cursor-not-allowed" : ""}`}>
                {uploadingFoto ? (
                  <div className="flex items-center justify-center gap-2 text-blue-600">
                    <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span className="font-medium">Enviando foto...</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center">
                      <Upload className="h-8 w-8 text-blue-600" />
                    </div>
                    <span className="font-medium text-blue-700">Clique para adicionar foto</span>
                    <span className="text-sm text-muted-foreground">{fotos.length}/5 fotos</span>
                  </div>
                )}
              </div>
            </label>

            {/* Grid de fotos */}
            {fotos.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground bg-muted/20 rounded-xl">
                <Image className="h-16 w-16 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-medium">Nenhuma foto cadastrada</p>
                <p className="text-sm mt-1">Adicione fotos de referencia para auxiliar na producao desta etapa</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {fotos.map((foto, idx) => (
                  <div key={foto.id} className="relative group rounded-xl overflow-hidden shadow-md">
                    <img 
                      src={foto.url} 
                      alt={foto.legenda || "Foto"} 
                      className="w-full h-40 object-cover cursor-pointer transition-transform group-hover:scale-105"
                      onClick={() => abrirFotoExpandida(foto, idx)}
                    />
                    {/* Overlay com ações */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
                      <div className="flex items-center justify-center gap-1 mb-2">
                        <Button size="icon" variant="ghost" className="text-white h-9 w-9 hover:bg-white/20" onClick={() => abrirFotoExpandida(foto, idx)}>
                          <Image className="h-5 w-5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="text-white h-9 w-9 hover:bg-white/20" onClick={() => editarLegenda(foto)}>
                          <Pencil className="h-5 w-5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="text-white h-9 w-9 hover:bg-red-500/50" onClick={() => excluirFoto(foto.id)}>
                          <Trash2 className="h-5 w-5" />
                        </Button>
                      </div>
                    </div>
                    {/* Legenda */}
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 px-2 py-1">
                      <p className="text-xs text-white text-center truncate">{foto.legenda || `Foto ${idx + 1}`}</p>
                    </div>
                    {/* Número da foto */}
                    <div className="absolute top-2 left-2 bg-blue-600 text-white text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
                      {idx + 1}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" size="lg" onClick={() => setDialogFotosOpen(false)}>Fechar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Visualizador de Catalogo - Tela Cheia */}
      {fotoExpandida && (
        <div className="fixed inset-0 z-[9999] bg-black flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 bg-black/80">
            <div className="text-white">
              <h3 className="text-lg font-bold">Etapa: {etapaFotos?.nome}</h3>
              <p className="text-sm text-white/70">
                Foto {fotoIndex + 1} de {fotos.length}
                {fotosSelecionadas.length > 0 && ` | ${fotosSelecionadas.length} selecionada(s)`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {fotosSelecionadas.length > 0 && (
                <Button 
                  className="bg-green-600 hover:bg-green-700 gap-2"
                  onClick={() => compartilharWhatsApp(fotosSelecionadas)}
                >
                  <Share2 className="h-4 w-4" />
                  Enviar WhatsApp ({fotosSelecionadas.length})
                </Button>
              )}
              <Button 
                variant="ghost" 
                size="icon" 
                className="text-white hover:bg-white/20"
                onClick={() => { setFotoExpandida(null); setFotosSelecionadas([]) }}
              >
                <X className="h-6 w-6" />
              </Button>
            </div>
          </div>

          {/* Imagem Principal */}
          <div className="flex-1 flex items-center justify-center relative overflow-hidden">
            {/* Navegação Esquerda */}
            {fotos.length > 1 && fotoIndex > 0 && (
              <Button 
                variant="ghost" 
                className="absolute left-4 text-white z-10 h-20 w-20 rounded-full bg-black/30 hover:bg-black/50"
                onClick={() => navegarFoto(-1)}
              >
                <svg className="h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </Button>
            )}

            {/* Imagem com checkbox de seleção */}
            <div className="relative">
              <img 
                src={fotoExpandida.url} 
                alt={fotoExpandida.legenda || "Foto"} 
                className="max-w-[85vw] max-h-[65vh] object-contain"
              />
              {/* Checkbox de seleção */}
              <button
                className={`absolute top-4 right-4 w-12 h-12 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  fotosSelecionadas.includes(fotoExpandida.id) 
                    ? "bg-green-500 text-white" 
                    : "bg-white/20 text-white border-2 border-white hover:bg-white/40"
                }`}
                onClick={() => {
                  if (fotosSelecionadas.includes(fotoExpandida.id)) {
                    setFotosSelecionadas(prev => prev.filter(id => id !== fotoExpandida.id))
                  } else {
                    setFotosSelecionadas(prev => [...prev, fotoExpandida.id])
                  }
                }}
              >
                {fotosSelecionadas.includes(fotoExpandida.id) && <Check className="w-6 h-6" />}
              </button>
            </div>

            {/* Navegação Direita */}
            {fotos.length > 1 && fotoIndex < fotos.length - 1 && (
              <Button 
                variant="ghost" 
                className="absolute right-4 text-white z-10 h-20 w-20 rounded-full bg-black/30 hover:bg-black/50"
                onClick={() => navegarFoto(1)}
              >
                <svg className="h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Button>
            )}
          </div>

          {/* Footer com legenda e miniaturas */}
          <div className="bg-black/80 p-4">
            <p className="text-white text-center text-xl font-medium mb-4">{fotoExpandida.legenda || "Sem legenda"}</p>
            
            {/* Miniaturas com checkbox */}
            {fotos.length > 0 && (
              <div className="flex items-center justify-center gap-3 overflow-x-auto pb-2">
                {fotos.map((foto, idx) => (
                  <div 
                    key={foto.id}
                    className={`relative flex-shrink-0 w-16 h-16 rounded-lg overflow-hidden cursor-pointer border-2 transition-all ${idx === fotoIndex ? "border-blue-500 scale-110" : "border-transparent opacity-60 hover:opacity-100"}`}
                    onClick={() => { setFotoExpandida(foto); setFotoIndex(idx); }}
                  >
                    <img src={foto.url} alt="" className="w-full h-full object-cover" />
                    {/* Mini checkbox */}
                    {fotosSelecionadas.includes(foto.id) && (
                      <div className="absolute top-0 right-0 w-5 h-5 bg-green-500 rounded-bl-lg flex items-center justify-center">
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            
            {/* Dica */}
            <p className="text-white/50 text-sm text-center mt-2">Clique no circulo para selecionar fotos e enviar por WhatsApp</p>
          </div>
        </div>
      )}
    </div>
  )
}
