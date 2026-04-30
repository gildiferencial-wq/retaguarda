"use client"

import Link from "next/link"
import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { createBrowserClient } from "@/lib/supabase/client"
import { Plus, Search, Users, Edit, Loader2, Tags } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { TiposClienteFornecedorDialog } from "@/components/cadastros/tipos-cliente-fornecedor-dialog"
import { PageLayout } from "@/components/layout/page-layout"

interface Cliente {
  id: number
  codigo: number
  cpf_cnpj: string | null
  nome_razao_social: string
  fantasia: string | null
  ativo: boolean
  vendedor_id: number | null
  tipo_id: string | null
}

interface Representante {
  id: number
  codigo: number | null
  nome: string
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [representantes, setRepresentantes] = useState<Representante[]>([])
  const [searchTerm, setSearchTerm] = useState("")
  const [representanteId, setRepresentanteId] = useState("")
  const [loading, setLoading] = useState(false)
  const [initialLoading, setInitialLoading] = useState(true)
  const [empresaId, setEmpresaId] = useState<string | null>(null)
  const [tipos, setTipos] = useState<any[]>([])
  const [filtroTipo, setFiltroTipo] = useState<string>("todos")
  const [mostrarInativos, setMostrarInativos] = useState(false)
  const [showTiposDialog, setShowTiposDialog] = useState(false)
  const [totalClientes, setTotalClientes] = useState(0)
  const supabase = createBrowserClient()

  // Obter empresa do usuario logado
  useEffect(() => {
    async function obterEmpresa() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        setInitialLoading(false)
        return
      }

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (companyUser?.empresa_id) {
        setEmpresaId(companyUser.empresa_id)
        
        // Carregar tipos de cliente
        const { data: tiposData } = await supabase
          .from("tipos_cliente_fornecedor")
          .select("*")
          .eq("empresa_id", companyUser.empresa_id)
          .eq("aplica_cliente", true)
          .eq("ativo", true)
          .order("codigo")
        setTipos(tiposData || [])
      }
    }
    obterEmpresa()
  }, [supabase])

  // Buscar representantes da empresa
  useEffect(() => {
    async function loadRepresentantes() {
      if (!empresaId) return
      
      const { data } = await supabase
        .from("representantes")
        .select("id, codigo, nome")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("nome", { ascending: true })
      
      if (data) setRepresentantes(data)
    }
    loadRepresentantes()
  }, [supabase, empresaId])

  // Funcao de busca com debounce - filtrada por empresa
  const fetchClientes = useCallback(async (search: string, repId: string, tipoId: string, incluirInativos: boolean) => {
    if (!empresaId) return
    
    setLoading(true)
    try {
      let query = supabase
        .from("clientes")
        .select("id, codigo, cpf_cnpj, nome_razao_social, fantasia, ativo, vendedor_id, tipo_id, tipos_cliente_fornecedor(codigo, descricao)")
        .eq("empresa_id", empresaId) // FILTRAR POR EMPRESA
        .order("nome_razao_social", { ascending: true }) // Ordenar alfabeticamente
        .limit(50)

      // Filtrar por ativos/inativos
      // Se checkbox marcado = mostrar APENAS inativos
      // Se checkbox desmarcado = mostrar APENAS ativos
      if (incluirInativos) {
        query = query.eq("ativo", false)
      } else {
        query = query.eq("ativo", true)
      }

      if (search && search.length > 0) {
        query = query.or(
          `nome_razao_social.ilike.%${search}%,fantasia.ilike.%${search}%,cpf_cnpj.ilike.%${search}%`
        )
      }

      if (repId) {
        query = query.eq("vendedor_id", repId)
      }
      
      if (tipoId && tipoId !== "todos") {
        query = query.eq("tipo_id", tipoId)
      }

      const { data, error, count } = await query
      if (!error && data) {
        setClientes(data)
        setTotalClientes(data.length)
      }
    } finally {
      setLoading(false)
      setInitialLoading(false)
    }
  }, [supabase, empresaId])

  // Carregar dados iniciais quando empresa for definida
  useEffect(() => {
    if (empresaId) {
      fetchClientes("", "", "todos", mostrarInativos)
    }
  }, [fetchClientes, empresaId])

  // Debounce para busca em tempo real
  useEffect(() => {
    if (!empresaId) return
    
    const timer = setTimeout(() => {
      fetchClientes(searchTerm, representanteId, filtroTipo, mostrarInativos)
    }, 300) // 300ms de debounce

    return () => clearTimeout(timer)
  }, [searchTerm, representanteId, filtroTipo, mostrarInativos, fetchClientes, empresaId])

  return (
    <PageLayout
      title="Clientes"
      subtitle="Gerenciamento de clientes"
      icon={<Users className="h-6 w-6" />}
      moduleIndex={0}
    >
      {/* Ações */}
      <div className="flex justify-end mb-4">
        <Button asChild>
          <Link href="/cadastros/clientes/novo">
            <Plus className="mr-2 h-4 w-4" />
            Novo Cliente
          </Link>
        </Button>
      </div>

      {/* Filtros */}
      <Card className="p-4 mb-6 border-slate-200">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Input 
              placeholder="Buscar por nome, fantasia ou CNPJ/CPF..." 
              className="pr-10"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
            )}
          </div>
          <select 
            className="h-10 px-3 rounded-md border border-input bg-background text-sm min-w-[200px]"
            value={representanteId}
            onChange={(e) => setRepresentanteId(e.target.value)}
          >
            <option value="">Todos os representantes</option>
            {representantes.map((rep) => (
              <option key={rep.id} value={rep.id}>
                {rep.codigo ? `${rep.codigo} - ` : ""}{rep.nome}
              </option>
            ))}
          </select>
          
          {/* Filtro por Tipo */}
          <Select value={filtroTipo} onValueChange={setFiltroTipo}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filtrar por tipo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os tipos</SelectItem>
              {tipos.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.codigo} - {t.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" size="sm" onClick={() => setShowTiposDialog(true)}>
            <Tags className="h-4 w-4 mr-1" />
            Tipos
          </Button>
          
          {/* Checkbox Mostrar Inativos */}
          <label className="flex items-center gap-2 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(e) => setMostrarInativos(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-slate-600">Mostrar inativos</span>
          </label>
        </div>
        {searchTerm && (
          <p className="text-xs text-muted-foreground mt-2">
            Mostrando resultados para: <span className="font-medium">{searchTerm}</span>
          </p>
        )}
        
        {/* Contador de clientes */}
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-200">
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-blue-600">{totalClientes}</span> cliente(s) {searchTerm || representanteId || filtroTipo !== "todos" || mostrarInativos ? "encontrado(s)" : "cadastrado(s)"}
          </p>
        </div>
      </Card>

      {/* Tabela */}
      <Card className="border-slate-200">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-slate-100 border-b">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Código</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">CNPJ/CPF</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Nome/Razão Social</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Fantasia</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Tipo</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Status</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {initialLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mt-2">Carregando clientes...</p>
                  </td>
                </tr>
              ) : clientes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-slate-500">
                    Nenhum cliente encontrado
                  </td>
                </tr>
              ) : (
                clientes.map((cliente) => (
                  <tr key={cliente.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-sm font-medium">{cliente.codigo}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{cliente.cpf_cnpj || "-"}</td>
                    <td className="px-4 py-3 text-sm font-medium">{cliente.nome_razao_social}</td>
                    <td className="px-4 py-3 text-sm text-slate-600">{cliente.fantasia || "-"}</td>
                    <td className="px-4 py-3 text-sm">
                      {(cliente as any).tipos_cliente_fornecedor ? (
                        <span className="px-2 py-1 rounded text-xs font-medium bg-purple-100 text-purple-700">
                          {(cliente as any).tipos_cliente_fornecedor.nome}
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`px-2 py-1 rounded text-xs ${cliente.ativo ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}
                      >
                        {cliente.ativo ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <Button variant="ghost" size="sm" asChild>
                        <Link href={`/cadastros/clientes/${cliente.id}/editar`}>
                          <Edit className="h-4 w-4" />
                        </Link>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
      
      {/* Dialog de Tipos */}
      {empresaId && (
        <TiposClienteFornecedorDialog
          open={showTiposDialog}
          onClose={() => setShowTiposDialog(false)}
          empresaId={empresaId}
          filtroTipo="CLIENTE"
          onTipoAdicionado={async () => {
            const { data: tiposData } = await supabase
              .from("tipos_cliente_fornecedor")
              .select("*")
              .eq("empresa_id", empresaId)
              .or("tipo.eq.CLIENTE,tipo.eq.AMBOS")
              .eq("ativo", true)
              .order("codigo")
            setTipos(tiposData || [])
          }}
        />
      )}
    </PageLayout>
  )
}
