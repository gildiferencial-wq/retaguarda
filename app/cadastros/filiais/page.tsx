"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Plus, Search, Building2, Edit, Trash2, MapPin, Phone } from "lucide-react"
import Link from "next/link"
import { createBrowserClient } from "@/lib/supabase/client"
import { useToast } from "@/hooks/use-toast"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import Loading from "./loading"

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

interface Filial {
  id: string
  codigo: string
  nome: string
  cnpj: string
  cidade: string
  uf: string
  telefone: string
  gerente: string
  ativa: boolean
}

export default function FiliaisPage() {
  const [filiais, setFiliais] = useState<Filial[]>([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState("")
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const { toast } = useToast()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Primeiro obter a empresa do usuario logado
    const obterEmpresaUsuario = async () => {
      const supabase = createBrowserClient()
      const { data: { user } } = await supabase.auth.getUser()
      
      if (!user) {
        toast({
          title: "Erro de autenticacao",
          description: "Usuario nao autenticado",
          variant: "destructive",
        })
        setLoading(false)
        return
      }

      // Buscar empresa do usuario via company_users
      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
        carregarFiliais(companyUser.empresa_id)
      } else {
        toast({
          title: "Empresa nao encontrada",
          description: "Usuario nao esta vinculado a nenhuma empresa",
          variant: "destructive",
        })
        setLoading(false)
      }
    }

    obterEmpresaUsuario()
  }, [])

  const carregarFiliais = async (empId: string) => {
    try {
      const { data, error } = await createBrowserClient()
        .from("filiais")
        .select("*")
        .eq("empresa_id", empId) // FILTRAR POR EMPRESA
        .order("nome")

      if (error) throw error
      setFiliais(data || [])
    } catch (error: any) {
      toast({
        title: "Erro ao carregar filiais",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteId || !empresaId) return

    try {
      // Garantir que so pode excluir filiais da propria empresa
      const { error } = await createBrowserClient()
        .from("filiais")
        .delete()
        .eq("id", deleteId)
        .eq("empresa_id", empresaId)

      if (error) throw error

      toast({
        title: "Filial excluida",
        description: "A filial foi excluida com sucesso.",
      })
      carregarFiliais(empresaId)
    } catch (error: any) {
      toast({
        title: "Erro ao excluir",
        description: error.message,
        variant: "destructive",
      })
    } finally {
      setDeleteId(null)
    }
  }

  const filiaisFiltradas = filiais.filter(
    (f) =>
      f.nome?.toLowerCase().includes(busca.toLowerCase()) ||
      f.cnpj?.includes(busca) ||
      f.cidade?.toLowerCase().includes(busca.toLowerCase())
  )

  return (
    <div className="container mx-auto p-6 max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/dashboard?module=0&level=submenus&submenu=20">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div className="flex items-center gap-3">
            <div className="bg-purple-500 p-2 rounded-lg">
              <Building2 className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Filiais</h1>
              <p className="text-muted-foreground">Gerencie as filiais da sua empresa</p>
            </div>
          </div>
        </div>
        <Link href="/cadastros/filiais/novo">
          <Button>
            <Plus className="h-4 w-4 mr-2" />
            Nova Filial
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, CNPJ ou cidade..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Carregando...</div>
          ) : filiaisFiltradas.length === 0 ? (
            <div className="text-center py-8">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">Nenhuma filial cadastrada</p>
              <Link href="/cadastros/filiais/novo">
                <Button className="mt-4">
                  <Plus className="h-4 w-4 mr-2" />
                  Cadastrar Filial
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead>CNPJ</TableHead>
                  <TableHead>Localização</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Gerente</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filiaisFiltradas.map((filial) => (
                  <TableRow key={filial.id}>
                    <TableCell className="font-mono">{filial.codigo || "-"}</TableCell>
                    <TableCell className="font-medium">{filial.nome}</TableCell>
                    <TableCell className="font-mono text-sm">{filial.cnpj || "-"}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <MapPin className="h-3 w-3" />
                        {filial.cidade && filial.uf ? `${filial.cidade}/${filial.uf}` : "-"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm">
                        <Phone className="h-3 w-3" />
                        {filial.telefone || "-"}
                      </div>
                    </TableCell>
                    <TableCell>{filial.gerente || "-"}</TableCell>
                    <TableCell>
                      <Badge variant={filial.ativa ? "default" : "secondary"}>
                        {filial.ativa ? "Ativa" : "Inativa"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/cadastros/filiais/${filial.id}/editar`}>
                          <Button variant="ghost" size="icon">
                            <Edit className="h-4 w-4" />
                          </Button>
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-red-500 hover:text-red-700"
                          onClick={() => setDeleteId(filial.id)}
                        >
                          <Trash2 className="h-4 w-4" />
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

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta filial? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-red-500 hover:bg-red-600">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
