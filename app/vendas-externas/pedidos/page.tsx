import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Check, X, Clock, User, Calendar, DollarSign, ArrowLeft } from "lucide-react"
import Link from "next/link"
import { aprovarPedido, rejeitarPedido } from "./actions"
import { redirect } from "next/navigation"

export default async function PedidosAprovacaoPage() {
  const supabase = await createClient()

  const { data: pedidos } = await supabase
    .from("pedidos_representantes")
    .select(
      `
      *,
      representantes(nome),
      clientes(nome_razao_social)
    `,
    )
    .eq("status", "AGUARDANDO")
    .order("data_pedido", { ascending: false })

  async function handleAprovar(formData: FormData) {
    "use server"
    const pedidoId = formData.get("pedidoId") as string
    console.log("[v0] handleAprovar chamado com pedidoId:", pedidoId)
    const result = await aprovarPedido(pedidoId)
    console.log("[v0] Resultado da aprovação:", result)
    if (result.success) {
      redirect("/vendas-externas/pedidos?aprovado=true")
    }
  }

  async function handleRejeitar(formData: FormData) {
    "use server"
    const pedidoId = formData.get("pedidoId") as string
    await rejeitarPedido(pedidoId)
    redirect("/vendas-externas/pedidos?rejeitado=true")
  }

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <Link href="/dashboard?module=2&level=submenus&submenu=0">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground">Pedidos para Aprovação</h1>
            <p className="text-muted-foreground mt-2">Aprovar ou rejeitar pedidos de representantes</p>
          </div>
          <Badge variant="outline" className="text-lg px-4 py-2">
            {pedidos?.length || 0} aguardando
          </Badge>
        </div>
      </div>

      {!pedidos || pedidos.length === 0 ? (
        <Card className="p-12 text-center">
          <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">Nenhum pedido aguardando aprovação</h3>
          <p className="text-sm text-muted-foreground">Pedidos enviados pelos representantes aparecerão aqui</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {pedidos.map((pedido: any) => (
            <Card key={pedido.id} className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-bold">{pedido.codigo}</h3>
                    <Badge variant="secondary">
                      <Clock className="h-3 w-3 mr-1" />
                      Aguardando
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>
                        Representante: <strong className="text-foreground">{pedido.representantes?.nome}</strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <User className="h-4 w-4" />
                      <span>
                        Cliente: <strong className="text-foreground">{pedido.clientes?.nome_razao_social}</strong>{" "}
                        {pedido.clientes?.cpf_cnpj}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>
                        Data:{" "}
                        <strong className="text-foreground">
                          {new Date(pedido.data_pedido).toLocaleDateString("pt-BR")}
                        </strong>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <DollarSign className="h-4 w-4" />
                      <span>
                        Valor:{" "}
                        <strong className="text-foreground">
                          {new Intl.NumberFormat("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          }).format(pedido.valor_liquido || 0)}
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <form action={handleRejeitar}>
                    <input type="hidden" name="pedidoId" value={pedido.id} />
                    <Button type="submit" size="sm" variant="outline" className="gap-2 bg-transparent">
                      <X className="h-4 w-4" />
                      Rejeitar
                    </Button>
                  </form>
                  <form action={handleAprovar}>
                    <input type="hidden" name="pedidoId" value={pedido.id} />
                    <Button type="submit" size="sm" className="gap-2 bg-green-600 hover:bg-green-700">
                      <Check className="h-4 w-4" />
                      Aprovar
                    </Button>
                  </form>
                </div>
              </div>

              {pedido.observacao && (
                <div className="mt-4 p-3 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    <strong>Observação:</strong> {pedido.observacao}
                  </p>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
