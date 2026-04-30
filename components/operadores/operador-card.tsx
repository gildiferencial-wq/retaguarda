"use client"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { createClient } from "@/lib/supabase/client"

interface Operador {
  id: string
  nome: string
  codigo: string
  cpf?: string
  nivel?: string
  ativo: boolean
  perm_abertura_caixa?: boolean
  perm_fechamento_caixa?: boolean
  perm_sangria?: boolean
  perm_desconto?: boolean
  perm_cancelamento_cupom?: boolean
  perm_edicao_cadastros?: boolean
  perm_relatorios?: boolean
}

const getNivelBadge = (nivel: string) => {
  const config: Record<string, { variant: "default" | "secondary" | "outline"; label: string }> = {
    GERENTE: { variant: "default", label: "Gerente" },
    SUPERVISOR: { variant: "secondary", label: "Supervisor" },
    OPERADOR: { variant: "outline", label: "Operador" },
  }
  return config[nivel] || { variant: "outline", label: nivel || "Operador" }
}

export function OperadorCard({ operador }: { operador: Operador }) {
  const router = useRouter()
  const [excluindo, setExcluindo] = useState(false)

  const handleExcluir = async () => {
    if (!confirm(`Tem certeza que deseja excluir o operador ${operador.nome}?`)) {
      return
    }

    setExcluindo(true)
    const supabase = createClient()

    try {
      // Verificar se operador tem caixas abertos
      const { data: caixas } = await supabase
        .from("caixas")
        .select("id")
        .eq("operador_atual_id", operador.id)
        .eq("status", "ABERTO")
        .limit(1)

      if (caixas && caixas.length > 0) {
        alert("Nao e possivel excluir operador com caixa aberto.")
        setExcluindo(false)
        return
      }

      // Excluir operador
      const { error } = await supabase
        .from("operadores")
        .delete()
        .eq("id", operador.id)

      if (error) {
        alert("Erro ao excluir operador: " + error.message)
        setExcluindo(false)
        return
      }

      router.refresh()
    } catch (err) {
      alert("Erro ao excluir operador")
      setExcluindo(false)
    }
  }

  return (
    <Card className="p-6">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Users className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold">{operador.nome}</h3>
            <p className="text-sm text-muted-foreground">Codigo: {operador.codigo}</p>
          </div>
        </div>
        <Badge variant={getNivelBadge(operador.nivel || "OPERADOR").variant}>
          {getNivelBadge(operador.nivel || "OPERADOR").label}
        </Badge>
      </div>

      <div className="mt-4 space-y-2">
        {operador.cpf && (
          <div className="text-sm">
            <span className="text-muted-foreground">CPF:</span> {operador.cpf}
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-2">
          {operador.perm_abertura_caixa && (
            <Badge variant="outline" className="text-xs">Abertura Caixa</Badge>
          )}
          {operador.perm_fechamento_caixa && (
            <Badge variant="outline" className="text-xs">Fechamento</Badge>
          )}
          {operador.perm_sangria && (
            <Badge variant="outline" className="text-xs">Sangria</Badge>
          )}
          {operador.perm_desconto && (
            <Badge variant="outline" className="text-xs">Desconto</Badge>
          )}
          {operador.perm_cancelamento_cupom && (
            <Badge variant="outline" className="text-xs">Cancelamento</Badge>
          )}
          {operador.perm_edicao_cadastros && (
            <Badge variant="outline" className="text-xs">Edicao Cadastros</Badge>
          )}
          {operador.perm_relatorios && (
            <Badge variant="outline" className="text-xs">Relatorios</Badge>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <Badge variant={operador.ativo ? "default" : "secondary"}>
          {operador.ativo ? "Ativo" : "Inativo"}
        </Badge>
        <div className="flex gap-2">
          <Link href={`/cadastros/operadores/${operador.id}/editar`}>
            <Button variant="ghost" size="sm">
              Editar
            </Button>
          </Link>
          <Button
            variant="ghost"
            size="sm"
            className="text-red-600 hover:text-red-700 hover:bg-red-50"
            onClick={handleExcluir}
            disabled={excluindo}
          >
            <Trash2 className="h-4 w-4 mr-1" />
            {excluindo ? "Excluindo..." : "Excluir"}
          </Button>
        </div>
      </div>
    </Card>
  )
}
