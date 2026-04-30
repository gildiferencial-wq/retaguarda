import { Suspense } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/server"
import { Plus, ArrowLeft, Ruler } from "lucide-react"

async function fetchUnidades() {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.from("unidades").select("*").order("codigo", { ascending: true })

    if (error) throw error
    return data || []
  } catch (error) {
    console.error("Erro ao buscar unidades:", error)
    throw error
  }
}

async function UnidadesContent() {
  const unidades = await fetchUnidades()

  const getTipoLabel = (tipo: string) => {
    const tipos: Record<string, string> = {
      QUANTIDADES: "Quantidades",
      PESOS: "Pesos",
      MEDIDAS: "Medidas",
      LIQUIDOS: "Líquidos",
    }
    return tipos[tipo] || tipo
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Moldura superior com seta voltar */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard?module=0&level=submenus&submenu=9">
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-slate-100">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Ruler className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Unidades de Medida</h1>
                  <p className="text-sm text-slate-500">Gerencie as unidades de medida do sistema</p>
                </div>
              </div>
            </div>
            <Link href="/cadastros/unidades/novo">
              <Button>
                <Plus className="w-4 h-4 mr-2" />
                Nova Unidade
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
        <Card className="bg-white">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-4 font-semibold">Código</th>
                  <th className="text-left p-4 font-semibold">Sigla</th>
                  <th className="text-left p-4 font-semibold">Descrição</th>
                  <th className="text-left p-4 font-semibold">Tipo</th>
                  <th className="text-left p-4 font-semibold">Fator Conversão</th>
                  <th className="text-left p-4 font-semibold">Status</th>
                  <th className="text-left p-4 font-semibold">Ações</th>
                </tr>
              </thead>
              <tbody>
                {unidades.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center p-8 text-muted-foreground">
                      Nenhuma unidade cadastrada
                    </td>
                  </tr>
                ) : (
                  unidades.map((unidade) => (
                    <tr key={unidade.id} className="border-b hover:bg-muted/50">
                      <td className="p-4">{unidade.codigo}</td>
                      <td className="p-4 font-semibold">{unidade.sigla}</td>
                      <td className="p-4">{unidade.descricao}</td>
                      <td className="p-4">{getTipoLabel(unidade.tipo_unidade)}</td>
                      <td className="p-4">{unidade.fator_conversao}</td>
                      <td className="p-4">
                        <span
                          className={`px-2 py-1 rounded-full text-xs ${
                            unidade.ativo ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                          }`}
                        >
                          {unidade.ativo ? "Ativo" : "Inativo"}
                        </span>
                      </td>
                      <td className="p-4">
                        <Link href={`/cadastros/unidades/editar?id=${unidade.id}`}>
                          <Button variant="outline" size="sm">
                            Editar
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {/* Rodapé removido - usar PageLayout */}
    </div>
  )
}

export default function UnidadesPage() {
  return (
    <Suspense fallback={<div>Carregando...</div>}>
      <UnidadesContent />
    </Suspense>
  )
}
