"use client"

import { useState, useEffect } from "react"
import { ModuleLayout } from "@/components/layout/module-layout"
import { createClient } from "@/lib/supabase/client"
import { 
  Users, Building, Package, Truck, UserCheck, CreditCard, 
  Layers, MapPin, Tags, Landmark, Receipt, LayoutGrid, 
  FolderTree, FolderOpen, Heart, Scale 
} from "lucide-react"

const menuItems = [
  // Principais
  { id: "produtos", name: "Produtos", href: "/cadastros/produtos", icon: Package },
  { id: "clientes", name: "Clientes", href: "/cadastros/clientes", icon: Users },
  { id: "fornecedores", name: "Fornecedores", href: "/cadastros/fornecedores", icon: Building },
  { id: "representantes", name: "Representantes", href: "/cadastros/representantes", icon: Truck },
  { id: "transportadoras", name: "Transportadoras", href: "/cadastros/transportadoras", icon: Truck },
  
  // Hierarquia de Produtos - Ordem correta: Secoes -> Grupos -> Subgrupos
  { id: "secoes", name: "Secoes", href: "/cadastros/secoes", icon: FolderOpen },
  { id: "grupos", name: "Grupos", href: "/cadastros/grupos", icon: Layers },
  { id: "subgrupos", name: "Subgrupos", href: "/cadastros/subgrupos", icon: FolderTree },
  { id: "familias", name: "Familias", href: "/cadastros/familias", icon: Heart },
  { id: "unidades", name: "Unidades", href: "/cadastros/unidades", icon: Scale },
  
  // Operacional
  { id: "operadores", name: "Operadores", href: "/cadastros/operadores", icon: UserCheck },
  { id: "cartoes", name: "Cartoes de Credito", href: "/cadastros/cartoes-credito", icon: CreditCard },
  { id: "cidades", name: "Cidades", href: "/cadastros/cidades", icon: MapPin },
  { id: "locais-cobranca", name: "Locais de Cobranca", href: "/cadastros/locais-cobranca", icon: Landmark, paramKey: "locais_cobranca_compartilhado" },
  { id: "despesas", name: "Tipos de Despesa", href: "/cadastros/despesas", icon: Receipt, paramKey: "despesas_compartilhado" },
]

export default function CadastrosPage() {
  const [parametros, setParametros] = useState<Record<string, boolean>>({})

  useEffect(() => {
    async function carregarParametros() {
      const supabase = createClient()
      const { data: userData } = await supabase.auth.getUser()
      if (!userData.user) return

      const { data: companyUser } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("user_id", userData.user.id)
        .single()

      const empresaId = companyUser?.empresa_id
      if (!empresaId) return

      const { data } = await supabase
        .from("parametros_compartilhamento")
        .select("*")
        .eq("empresa_id", empresaId)
        .single()

      if (data) {
        setParametros(data)
      }
    }
    carregarParametros()
  }, [])

  // Agrupar itens por categoria para melhor organização visual
  const categoriaProdutos = menuItems.slice(0, 5)
  const categoriaHierarquia = menuItems.slice(5, 10)
  const categoriaOperacional = menuItems.slice(10)

  return (
    <ModuleLayout
      title="CADASTROS"
      description="Gestao de cadastros do sistema"
      menuItems={menuItems}
      color="from-blue-500 to-blue-600"
    >
      <div className="p-8">
        <h1 className="text-3xl font-bold text-foreground mb-2">Cadastros</h1>
        <p className="text-muted-foreground mb-8">
          Selecione uma opcao no menu lateral para gerenciar os cadastros do sistema.
        </p>

        {/* Cadastros Principais */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Package className="h-5 w-5 text-blue-600" />
            Cadastros Principais
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {categoriaProdutos.map((item) => {
              const Icon = item.icon
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-all hover:border-primary hover:shadow-lg"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    {Icon && <Icon className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{item.name}</h3>
                    <p className="text-xs text-muted-foreground">Gerenciar</p>
                  </div>
                </a>
              )
            })}
          </div>
        </div>

        {/* Hierarquia de Produtos */}
        <div className="mb-8">
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <FolderTree className="h-5 w-5 text-emerald-600" />
            Hierarquia de Produtos
          </h2>
          <p className="text-sm text-muted-foreground mb-4">
            Organize seus produtos em Secoes → Grupos → Subgrupos. Familias e Unidades completam a classificacao.
          </p>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {categoriaHierarquia.map((item, index) => {
              const Icon = item.icon
              // Cores diferentes para indicar hierarquia
              const colors = [
                "bg-emerald-100 text-emerald-600 group-hover:bg-emerald-600", // Secoes
                "bg-teal-100 text-teal-600 group-hover:bg-teal-600", // Grupos
                "bg-cyan-100 text-cyan-600 group-hover:bg-cyan-600", // Subgrupos
                "bg-pink-100 text-pink-600 group-hover:bg-pink-600", // Familias
                "bg-purple-100 text-purple-600 group-hover:bg-purple-600", // Unidades
              ]
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-all hover:border-primary hover:shadow-lg"
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${colors[index]} group-hover:text-white transition-colors`}>
                    {Icon && <Icon className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{item.name}</h3>
                    <p className="text-xs text-muted-foreground">
                      {index === 0 && "Nivel 1"}
                      {index === 1 && "Nivel 2"}
                      {index === 2 && "Nivel 3"}
                      {index === 3 && "Agrupamento"}
                      {index === 4 && "Medidas"}
                    </p>
                  </div>
                </a>
              )
            })}
          </div>
        </div>

        {/* Cadastros Operacionais */}
        <div>
          <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-orange-600" />
            Cadastros Operacionais
          </h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {categoriaOperacional.map((item) => {
              const Icon = item.icon
              const paramKey = (item as any).paramKey
              const isCompartilhado = paramKey ? parametros[paramKey] !== false : null
              return (
                <a
                  key={item.id}
                  href={item.href}
                  className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-all hover:border-primary hover:shadow-lg"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-orange-100 text-orange-600 group-hover:bg-orange-600 group-hover:text-white transition-colors">
                    {Icon && <Icon className="h-5 w-5" />}
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">{item.name}</h3>
                    {isCompartilhado !== null && (
                      <p className={`text-xs font-medium ${isCompartilhado ? "text-green-600" : "text-orange-500"}`}>
                        {isCompartilhado ? "Compartilhado" : "Nao Compartilhado"}
                      </p>
                    )}
                    {isCompartilhado === null && (
                      <p className="text-xs text-muted-foreground">Gerenciar</p>
                    )}
                  </div>
                </a>
              )
            })}
          </div>
        </div>
      </div>
    </ModuleLayout>
  )
}
