"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/hooks/use-toast"
import { MoreHorizontal, Edit, Key, Power, PowerOff, Eye, EyeOff } from "lucide-react"

interface RepresentanteActionsProps {
  representante: {
    id: string
    nome: string
    ativo: boolean
    [key: string]: any
  }
}

export function RepresentanteActions({ representante }: RepresentanteActionsProps) {
  const router = useRouter()
  const supabase = createClient()
  const { toast } = useToast()

  const [dialogSenha, setDialogSenha] = useState(false)
  const [dialogStatus, setDialogStatus] = useState(false)
  const [novaSenha, setNovaSenha] = useState("")
  const [confirmarSenha, setConfirmarSenha] = useState("")
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleAtualizarSenha() {
    if (!novaSenha || !confirmarSenha) {
      toast({ title: "Erro", description: "Preencha todos os campos", variant: "destructive" })
      return
    }

    if (novaSenha !== confirmarSenha) {
      toast({ title: "Erro", description: "As senhas nao conferem", variant: "destructive" })
      return
    }

    if (novaSenha.length < 4) {
      toast({ title: "Erro", description: "A senha deve ter no minimo 4 caracteres", variant: "destructive" })
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/representantes/atualizar-senha", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          representanteId: representante.id,
          novaSenha: novaSenha
        })
      })

      const data = await response.json()

      if (!response.ok) {
        toast({ title: "Erro", description: data.error || "Erro ao atualizar senha", variant: "destructive" })
        setLoading(false)
        return
      }

      toast({ title: "Sucesso", description: "Senha atualizada com sucesso!" })
      setDialogSenha(false)
      setNovaSenha("")
      setConfirmarSenha("")
      router.refresh()
    } catch (error: any) {
      toast({ title: "Erro", description: "Erro ao atualizar senha: " + error.message, variant: "destructive" })
    } finally {
      setLoading(false)
    }
  }

  async function handleAlterarStatus() {
    setLoading(true)

    const novoStatus = !representante.ativo

    const { error } = await supabase
      .from("representantes")
      .update({ ativo: novoStatus })
      .eq("id", representante.id)

    setLoading(false)

    if (error) {
      toast({ title: "Erro", description: "Erro ao alterar status: " + error.message, variant: "destructive" })
      return
    }

    toast({ 
      title: "Sucesso", 
      description: novoStatus 
        ? `Representante ${representante.nome} ativado com sucesso!` 
        : `Representante ${representante.nome} desativado com sucesso!`
    })
    setDialogStatus(false)
    router.refresh()
  }

  return (
    <>
      <div className="flex items-center justify-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => router.push(`/cadastros/representantes/${representante.id}/editar`)}>
              <Edit className="mr-2 h-4 w-4" />
              Alterar
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setDialogSenha(true)}>
              <Key className="mr-2 h-4 w-4" />
              Atualizar Senha
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={() => setDialogStatus(true)}
              className={representante.ativo ? "text-destructive focus:text-destructive" : "text-green-600 focus:text-green-600"}
            >
              {representante.ativo ? (
                <>
                  <PowerOff className="mr-2 h-4 w-4" />
                  Desativar
                </>
              ) : (
                <>
                  <Power className="mr-2 h-4 w-4" />
                  Ativar
                </>
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Dialog Atualizar Senha */}
      <Dialog open={dialogSenha} onOpenChange={setDialogSenha}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Atualizar Senha do App</DialogTitle>
            <DialogDescription>
              Definir nova senha de acesso ao App de Vendas para <strong>{representante.nome}</strong>
              {representante.usuario_app && (
                <span className="block mt-1">Usuario: <code className="bg-muted px-1 rounded">{representante.usuario_app}</code></span>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nova-senha">Nova Senha</Label>
              <div className="relative">
                <Input
                  id="nova-senha"
                  type={mostrarSenha ? "text" : "password"}
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  placeholder="Digite a nova senha"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3"
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                >
                  {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmar-senha">Confirmar Senha</Label>
              <Input
                id="confirmar-senha"
                type={mostrarSenha ? "text" : "password"}
                value={confirmarSenha}
                onChange={(e) => setConfirmarSenha(e.target.value)}
                placeholder="Confirme a senha"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogSenha(false)}>
              Cancelar
            </Button>
            <Button onClick={handleAtualizarSenha} disabled={loading}>
              {loading ? "Salvando..." : "Salvar Senha"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Alterar Status */}
      <Dialog open={dialogStatus} onOpenChange={setDialogStatus}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {representante.ativo ? "Desativar Representante" : "Ativar Representante"}
            </DialogTitle>
            <DialogDescription>
              {representante.ativo ? (
                <>
                  Tem certeza que deseja desativar <strong>{representante.nome}</strong>?
                  <span className="block mt-2 text-destructive">
                    O representante nao podera mais acessar o App de Vendas.
                  </span>
                </>
              ) : (
                <>
                  Tem certeza que deseja ativar <strong>{representante.nome}</strong>?
                  <span className="block mt-2 text-green-600">
                    O representante podera acessar o App de Vendas novamente.
                  </span>
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogStatus(false)}>
              Cancelar
            </Button>
            <Button 
              onClick={handleAlterarStatus} 
              disabled={loading}
              variant={representante.ativo ? "destructive" : "default"}
            >
              {loading ? "Processando..." : representante.ativo ? "Desativar" : "Ativar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
