import { createClient } from "@/lib/supabase/server"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Plus, Package, Calendar, TrendingUp, ArrowLeft, Layers, Trash2 } from "lucide-react"
import { DeleteComboButton } from "./delete-combo-button"

async function getComposicoes() {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("composicoes")
    .select(`
      *,
      composicoes_itens(
        *,
        produtos(descricao, codigo)
      )
    `)
    .order("created_at", { ascending: false })

  if (error) throw error
  return data || []
}

export default async function ComposicoesPage() {
  const composicoes = await getComposicoes()

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Moldura superior com seta voltar */}
      <div className="bg-white border-b border-slate-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/dashboard?module=0&level=submenus&submenu=10">
                <Button variant="ghost" size="icon" className="rounded-full hover:bg-slate-100">
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              </Link>
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10 text-primary">
                  <Layers className="h-6 w-6" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold text-slate-900">Composições (Combos)</h1>
                  <p className="text-sm text-slate-500">
                    Crie combos promocionais de produtos para seus representantes
                  </p>
                </div>
              </div>
            </div>
            <Button asChild>
              <Link href="/cadastros/composicoes/novo">
                <Plus className="mr-2 h-4 w-4" />
                Nova Composição
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
        {composicoes.length === 0 ? (
          <Card className="bg-white">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Package className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-lg font-medium mb-2">Nenhuma composição cadastrada</p>
              <p className="text-sm text-muted-foreground mb-4">Crie combos promocionais para incentivar suas vendas</p>
              <Button asChild>
                <Link href="/cadastros/composicoes/novo">
                  <Plus className="mr-2 h-4 w-4" />
                  Criar Primeira Composição
                </Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {composicoes.map((combo) => (
              <Card key={combo.id} className="overflow-hidden bg-white">
                <CardHeader className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <CardTitle className="text-lg">{combo.nome}</CardTitle>
                      <p className="text-sm text-muted-foreground">Código: {combo.codigo}</p>
                    </div>
                    <Badge variant={combo.ativa ? "default" : "secondary"}>{combo.ativa ? "Ativa" : "Inativa"}</Badge>
                  </div>
                  {combo.destaque && (
                    <Badge variant="destructive" className="w-fit">
                      <TrendingUp className="mr-1 h-3 w-3" />
                      Destaque
                    </Badge>
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  {combo.descricao && <p className="text-sm text-muted-foreground line-clamp-2">{combo.descricao}</p>}

                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Valor Original:</span>
                      <span className="line-through">R$ {Number(combo.valor_total_original).toFixed(2)}</span>
                    </div>

                    {(combo.desconto_percentual > 0 || combo.desconto_valor > 0) && (
                      <div className="flex justify-between text-sm font-medium text-green-600">
                        <span>Desconto:</span>
                        <span>
                          {combo.desconto_percentual > 0
                            ? `${combo.desconto_percentual}%`
                            : `R$ ${Number(combo.desconto_valor).toFixed(2)}`}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between text-lg font-bold">
                      <span>Valor Final:</span>
                      <span className="text-primary">R$ {Number(combo.valor_final).toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    <span>
                      {combo.data_inicio && combo.data_fim
                        ? `${new Date(combo.data_inicio).toLocaleDateString()} - ${new Date(combo.data_fim).toLocaleDateString()}`
                        : "Sem período definido"}
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground">
                    {combo.composicoes_itens?.length || 0} produtos no combo
                  </div>

                  <div className="flex gap-2">
                    <Button asChild variant="outline" size="sm" className="flex-1 bg-transparent">
                      <Link href={`/cadastros/composicoes/${combo.id}`}>Editar</Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm" className="flex-1">
                      <Link href={`/cadastros/composicoes/${combo.id}/visualizar`}>Visualizar</Link>
                    </Button>
                    <DeleteComboButton comboId={combo.id} comboNome={combo.nome} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Rodapé removido - usar PageLayout */}
    </div>
  )
}
