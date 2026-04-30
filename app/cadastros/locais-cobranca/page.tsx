"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Plus, Search, Pencil, Trash2, Landmark, Building2 } from "lucide-react"
import Link from "next/link"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { useSearchParams } from "next/navigation"
import Loading from "./loading"

interface LocalCobranca {
  id: string
  codigo: string
  nome: string
  numero_banco: string
  nome_banco: string
  agencia: string
  conta_corrente: string
  saldo_atual: number
  ativo: boolean
}

export default function LocaisCobrancaPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [locais, setLocais] = useState<LocalCobranca[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [deleteId, setDeleteId] = useState<string | null>(null)

  useEffect(() => {
    carregarLocais()
  }, [])

  async function carregarLocais() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      setLoading(false)
      return
    }

    // Buscar empresa_id de company_users ou operadores
    let empresaId: string | null = null
    
    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", userData.user.id)
      .single()

    if (companyUser?.empresa_id) {
      empresaId = companyUser.empresa_id
    } else {
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("auth_user_id", userData.user.id)
        .single()
      
      if (operador?.empresa_id) {
        empresaId = operador.empresa_id
      }
    }

    if (!empresaId) {
      setLoading(false)
      return
    }

    const { data, error } = await supabase
      .from("locais_cobranca")
      .select("*, filiais(id, nome, codigo)")
      .eq("empresa_id", empresaId)
      .order("codigo")

    if (!error && data) {
      setLocais(data)
    }
    setLoading(false)
  }

  async function handleDelete() {
    if (!deleteId) return

    const supabase = createClient()
    const { error } = await supabase
      .from("locais_cobranca")
      .delete()
      .eq("id", deleteId)

    if (!error) {
      setLocais(locais.filter(l => l.id !== deleteId))
    }
    setDeleteId(null)
  }

  const locaisFiltrados = locais.filter(local =>
    local.nome?.toLowerCase().includes(busca.toLowerCase()) ||
    local.codigo?.toLowerCase().includes(busca.toLowerCase()) ||
    local.nome_banco?.toLowerCase().includes(busca.toLowerCase())
  )

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard?module=0&level=submenus&submenu=21">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
              <Landmark className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Locais de Cobrança/Pagamentos</h1>
              <p className="text-sm text-muted-foreground">Cadastro de contas bancárias e portadores</p>
            </div>
          </div>
        </div>
        <Link href="/cadastros/locais-cobranca/novo">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Novo Local
          </Button>
        </Link>
      </div>

      {/* Filtros */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por nome, código ou banco..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-10"
            />
          </div>
        </CardContent>
      </Card>

      {/* Tabela */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5" />
            Lista de Locais de Cobrança
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Carregando...</div>
          ) : locaisFiltrados.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {busca ? "Nenhum local encontrado" : "Nenhum local de cobrança cadastrado"}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-20">Codigo</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>Banco</TableHead>
                  <TableHead>Agencia</TableHead>
                  <TableHead>Conta</TableHead>
                  <TableHead className="text-center">Compartilhado</TableHead>
                  <TableHead className="text-right">Saldo Atual</TableHead>
                  <TableHead className="w-20">Status</TableHead>
                  <TableHead className="w-24">Acoes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {locaisFiltrados.map((local: any) => (
                  <TableRow key={local.id}>
                    <TableCell className="font-mono">{local.codigo}</TableCell>
                    <TableCell className="font-medium">{local.nome}</TableCell>
                    <TableCell>
                      {local.numero_banco && (
                        <span className="text-muted-foreground">{local.numero_banco} - </span>
                      )}
                      {local.nome_banco}
                    </TableCell>
                    <TableCell>{local.agencia}</TableCell>
                    <TableCell>{local.conta_corrente}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant={local.compartilhado ? "default" : "outline"}>
                        {local.compartilhado ? "Sim" : "Não"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      R$ {(local.saldo_atual || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                    </TableCell>
                    <TableCell>
                      <Badge variant={local.ativo ? "default" : "secondary"}>
                        {local.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => router.push(`/cadastros/locais-cobranca/${local.id}/editar`)}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeleteId(local.id)}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog de confirmação de exclusão */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este local de cobrança? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-600 hover:bg-red-700">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
