"use client"

import { useState, useEffect, useCallback } from "react"
import { Label } from "@/components/ui/label"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Check, ChevronsUpDown, Plus, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { createClient } from "@/lib/supabase/client"

interface NCMSearchProps {
  ncms?: any[] // Lista inicial opcional (para compatibilidade)
  value: string | null
  onChange: (value: string) => void
  onNCMAdded?: () => void
  loading?: boolean
}

export function NCMSearch({ ncms: initialNcms = [], value, onChange, onNCMAdded, loading }: NCMSearchProps) {
  const [open, setOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [showNewNCMDialog, setShowNewNCMDialog] = useState(false)
  const [newNCM, setNewNCM] = useState({ codigo: "", descricao: "" })
  const [savingNCM, setSavingNCM] = useState(false)
  
  // Estados para busca dinamica no banco
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [searching, setSearching] = useState(false)
  const [selectedNCM, setSelectedNCM] = useState<any>(null)

  // Buscar NCM selecionado quando value mudar
  useEffect(() => {
    async function fetchSelectedNCM() {
      if (!value) {
        setSelectedNCM(null)
        return
      }
      
      // Primeiro verifica na lista inicial
      const found = initialNcms.find((ncm) => ncm.id === value)
      if (found) {
        setSelectedNCM(found)
        return
      }
      
      // Se nao encontrou, busca no banco
      const supabase = createClient()
      const { data } = await supabase
        .from("ncm")
        .select("*")
        .eq("id", value)
        .single()
      
      if (data) {
        setSelectedNCM(data)
      }
    }
    
    fetchSelectedNCM()
  }, [value, initialNcms])

  // Funcao de busca com debounce
  const searchNCMs = useCallback(async (term: string) => {
    if (term.length < 2) {
      // Se menos de 2 caracteres, mostra alguns NCMs iniciais
      setSearchResults(initialNcms.slice(0, 50))
      return
    }

    setSearching(true)
    const supabase = createClient()
    
    try {
      // Normaliza o termo removendo pontos
      const termNormalizado = term.replace(/[.\s-]/g, "")
      
      // Busca por codigo OU descricao
      // Filtra apenas NCMs com 8 digitos (validos para produtos)
      const { data, error } = await supabase
        .from("ncm")
        .select("*")
        .eq("ativo", true)
        .or(`codigo.ilike.%${termNormalizado}%,descricao.ilike.%${term}%`)
        .order("codigo")
        .limit(100)
      
      if (error) {
        console.error("[v0] Erro na busca NCM:", error)
        setSearchResults([])
        return
      }
      
      // Filtra para mostrar apenas NCMs com 8 digitos
      const filtrados = (data || []).filter((ncm: any) => {
        const codigoLimpo = (ncm.codigo || "").replace(/[.\s-]/g, "")
        return codigoLimpo.length === 8
      })
      
      setSearchResults(filtrados)
    } catch (err) {
      console.error("[v0] Erro na busca NCM:", err)
      setSearchResults([])
    } finally {
      setSearching(false)
    }
  }, [initialNcms])

  // Debounce na busca
  useEffect(() => {
    const timer = setTimeout(() => {
      if (open) {
        searchNCMs(searchTerm)
      }
    }, 300)
    
    return () => clearTimeout(timer)
  }, [searchTerm, open, searchNCMs])

  // Carregar NCMs iniciais quando abrir o popover
  useEffect(() => {
    if (open && searchResults.length === 0) {
      searchNCMs("")
    }
  }, [open, searchResults.length, searchNCMs])

  // Limpa a descricao removendo prefixos de hierarquia (-, --, etc)
  const limparDescricao = (descricao: string) => {
    if (!descricao) return ""
    return descricao.replace(/^[-–—]+\s*/, "").trim()
  }

  const handleSaveNewNCM = async () => {
    if (!newNCM.codigo || !newNCM.descricao) return

    setSavingNCM(true)
    const supabase = createClient()

    try {
      const { data, error } = await supabase
        .from("ncm")
        .insert({ codigo: newNCM.codigo, descricao: newNCM.descricao, ativo: true })
        .select()
        .single()

      if (error) throw error

      onChange(data.id)
      setSelectedNCM(data)
      setShowNewNCMDialog(false)
      setNewNCM({ codigo: "", descricao: "" })

      if (onNCMAdded) onNCMAdded()
    } catch (err) {
      console.error("[v0] Erro ao cadastrar NCM:", err)
      alert("Erro ao cadastrar NCM. Verifique se o código já existe.")
    } finally {
      setSavingNCM(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="ncm">NCM</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className="w-full justify-between bg-transparent"
              disabled={loading}
            >
              {selectedNCM ? (
                <span className="truncate">
                  {selectedNCM.codigo} - {limparDescricao(selectedNCM.descricao).substring(0, 40)}
                  {limparDescricao(selectedNCM.descricao).length > 40 ? "..." : ""}
                </span>
              ) : (
                "Buscar NCM por código ou descrição..."
              )}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                placeholder="Digite o código ou descrição do NCM..."
                value={searchTerm}
                onValueChange={setSearchTerm}
              />
              <CommandList>
                {searching ? (
                  <div className="flex items-center justify-center py-6">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">Buscando...</span>
                  </div>
                ) : searchResults.length === 0 ? (
                  <CommandEmpty>
                    <div className="flex flex-col items-center gap-2 p-4">
                      <p className="text-sm text-muted-foreground">
                        {searchTerm.length < 2 ? "Digite pelo menos 2 caracteres" : "NCM não encontrado"}
                      </p>
                      {searchTerm.length >= 2 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setNewNCM({ codigo: searchTerm, descricao: "" })
                            setShowNewNCMDialog(true)
                            setOpen(false)
                          }}
                          className="gap-2"
                        >
                          <Plus className="h-4 w-4" />
                          Cadastrar novo NCM
                        </Button>
                      )}
                    </div>
                  </CommandEmpty>
                ) : (
                  <CommandGroup heading={`${searchResults.length} resultado(s)`}>
                    {searchResults.map((ncm) => (
                      <CommandItem
                        key={ncm.id}
                        value={ncm.id}
                        onSelect={(currentValue) => {
                          onChange(currentValue === value ? "" : currentValue)
                          setSelectedNCM(currentValue === value ? null : ncm)
                          setOpen(false)
                          setSearchTerm("")
                        }}
                      >
                        <Check className={cn("mr-2 h-4 w-4", value === ncm.id ? "opacity-100" : "opacity-0")} />
                        <div className="flex flex-col">
                          <span className="font-medium">{ncm.codigo}</span>
                          <span className="text-xs text-muted-foreground truncate max-w-[300px]">{limparDescricao(ncm.descricao)}</span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {loading && <p className="text-xs text-blue-600">Carregando tributação automática...</p>}
      </div>

      <Dialog open={showNewNCMDialog} onOpenChange={setShowNewNCMDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cadastrar Novo NCM</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new-ncm-codigo">Código NCM *</Label>
              <Input
                id="new-ncm-codigo"
                placeholder="Ex: 10061010"
                maxLength={8}
                value={newNCM.codigo}
                onChange={(e) => setNewNCM({ ...newNCM, codigo: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-ncm-descricao">Descrição *</Label>
              <Input
                id="new-ncm-descricao"
                placeholder="Ex: Arroz com casca"
                value={newNCM.descricao}
                onChange={(e) => setNewNCM({ ...newNCM, descricao: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewNCMDialog(false)} disabled={savingNCM}>
              Cancelar
            </Button>
            <Button onClick={handleSaveNewNCM} disabled={savingNCM || !newNCM.codigo || !newNCM.descricao}>
              {savingNCM ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
