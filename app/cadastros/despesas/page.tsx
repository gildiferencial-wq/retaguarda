"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { ArrowLeft, Plus, Search, Pencil, Trash2, Receipt } from "lucide-react"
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

interface Despesa {
  id: string
  descricao: string
  categoria: string
  conta_contabil: string
  ativo_circulante: boolean
  passivo: boolean
  apuracao_haveres: boolean
  receita: boolean
  is_global: boolean
  empresa_id: string
  created_at: string
}

export default function DespesasPage() {
  const router = useRouter()
  const [despesas, setDespesas] = useState<Despesa[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)

  useEffect(() => {
    carregarDespesas()
  }, [])

  async function carregarDespesas() {
    const supabase = createClient()
    const { data: userData } = await supabase.auth.getUser()
    if (!userData.user) {
      setLoading(false)
      return
    }

    let empId: string | null = null

    const { data: companyUser } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", userData.user.id)
      .single()

    if (companyUser?.empresa_id) {
      empId = companyUser.empresa_id
    } else {
      const { data: operador } = await supabase
        .from("operadores")
        .select("empresa_id")
        .eq("auth_user_id", userData.user.id)
        .single()

      if (operador?.empresa_id) {
        empId = operador.empresa_id
      }
    }

    if (!empId) {
      setLoading(false)
      return
    }

    setEmpresaId(empId)

    // Verificar se a empresa usa tipos de despesa padrão
    const { data: parametros } = await supabase
      .from("parametros_compartilhamento")
      .select("usar_despesas_padrao")
      .eq("empresa_id", empId)
      .single()

    const usarPadrao = parametros?.usar_despesas_padrao || false

    // Buscar despesas da empresa E templates globais (se habilitado)
    let data: Despesa[] | null = null
    let error: any = null
    
    if (usarPadrao) {
      // Buscar da empresa OU globais
      const [{ data: empresaData, error: empresaError }, { data: globalData, error: globalError }] = await Promise.all([
        supabase.from("despesas").select("*").eq("empresa_id", empId),
        supabase.from("despesas").select("*").eq("is_global", true)
      ])
      
      // Combinar e remover duplicados
      const combined = [...(empresaData || []), ...(globalData || [])]
      const uniqueMap = new Map(combined.map(item => [item.id, item]))
      data = Array.from(uniqueMap.values())
      error = empresaError || globalError
    } else {
      // Buscar apenas da empresa
      const result = await supabase.from("despesas").select("*").eq("empresa_id", empId)
      data = result.data
      error = result.error
    }

    if (!error && data) {
      setDespesas(data.sort((a, b) => (a.descricao || "").localeCompare(b.descricao || "")))
    }
    setLoading(false)
  }

  async function handleDelete() {
    if (!deleteId) return

    // Verificar se é um template global (não pode excluir)
    const despesa = despesas.find(d => d.id === deleteId)
    if (despesa?.is_global && despesa.empresa_id !== empresaId) {
      alert("Nao e possivel excluir um tipo de despesa padrao do sistema.")
      setDeleteId(null)
      return
    }

    const supabase = createClient()
    const { error } = await supabase
      .from("despesas")
      .delete()
      .eq("id", deleteId)

    if (!error) {
      setDespesas(despesas.filter((d) => d.id !== deleteId))
    }
    setDeleteId(null)
  }

  const despesasFiltradas = despesas.filter(
    (d) =>
      d.descricao?.toLowerCase().includes(busca.toLowerCase()) ||
      d.categoria?.toLowerCase().includes(busca.toLowerCase()) ||
      d.conta_contabil?.toLowerCase().includes(busca.toLowerCase()),
  )

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard?module=0&level=submenus&submenu=22">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 dark:bg-orange-900 rounded-lg">
              <Receipt className="h-6 w-6 text-orange-600 dark:text-orange-400" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Tipos de Despesa</h1>
              <p className="text-sm text-muted-foreground">
                Cadastro de tipos de despesa para contas a pagar/receber
              </p>
            </div>
          </div>
        </div>
        <Link href="/cadastros/despesas/novo">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Nova Despesa
          </Button>
        </Link>
      </div>

      {/* Filtros */}
      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar por descricao, categoria ou conta contabil..."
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
            <Receipt className="h-5 w-5" />
            Lista de Tipos de Despesa ({despesasFiltradas.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Carregando...</div>
          ) : despesasFiltradas.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              {busca ? "Nenhuma despesa encontrada" : "Nenhum tipo de despesa cadastrado. Clique em 'Nova Despesa' para adicionar."}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Descricao</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Conta Contabil</TableHead>
                  <TableHead className="w-28 text-center">Class. Contabil</TableHead>
                  <TableHead className="w-24">Origem</TableHead>
                  <TableHead className="w-24">Acoes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {despesasFiltradas.map((despesa) => {
                  const isGlobalTemplate = despesa.is_global && despesa.empresa_id !== empresaId
                  return (
                    <TableRow key={despesa.id} className={isGlobalTemplate ? "bg-blue-50/50" : ""}>
                      <TableCell className="font-medium">
                        {despesa.descricao}
                        {isGlobalTemplate && (
                          <Badge variant="outline" className="ml-2 text-xs bg-blue-100 text-blue-700 border-blue-300">
                            Padrao
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{despesa.categoria || "-"}</TableCell>
                      <TableCell>{despesa.conta_contabil || "-"}</TableCell>
                      <TableCell className="text-center">
                        {(despesa.ativo_circulante || despesa.passivo || despesa.apuracao_haveres || despesa.receita) ? (
                          <span className="text-green-600 font-semibold">OK</span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {isGlobalTemplate ? (
                          <span className="text-blue-600 text-sm">Sistema</span>
                        ) : (
                          <span className="text-slate-500 text-sm">Proprio</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {!isGlobalTemplate && (
                            <>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => router.push(`/cadastros/despesas/${despesa.id}/editar`)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button variant="ghost" size="icon" onClick={() => setDeleteId(despesa.id)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Dialog de confirmacao de exclusao */}
      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusao</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir este tipo de despesa? Esta acao nao pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
