import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import { Edit, ChevronLeft, ChevronRight } from "lucide-react"

interface Produto {
  id: string
  codigo: string
  codigo_barras: string | null
  descricao: string
  unidade: string
  preco_venda: number
  estoque_atual: number
  ativo?: boolean
  ncm?: { codigo: string } | null
  cfop?: { codigo: string } | null
}

export function ProdutosTable({
  produtos,
  currentPage,
  totalPages,
}: {
  produtos: Produto[]
  currentPage: number
  totalPages: number
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border bg-white shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Cód. Barras</TableHead>
              <TableHead>Descrição</TableHead>
              <TableHead>Unidade</TableHead>
              <TableHead className="text-right">Preço</TableHead>
              <TableHead className="text-right">Estoque</TableHead>
              <TableHead>NCM</TableHead>
              <TableHead>CFOP</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {produtos.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center text-gray-500">
                  Nenhum produto encontrado
                </TableCell>
              </TableRow>
            ) : (
              produtos.map((produto) => (
                <TableRow key={produto.id} className={produto.ativo === false ? "bg-red-50 opacity-70" : ""}>
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-2">
                      {produto.codigo}
                      {produto.ativo === false && (
                        <Badge variant="destructive" className="text-[10px] px-1.5 py-0">Inativo</Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>{produto.codigo_barras || "-"}</TableCell>
                  <TableCell className={produto.ativo === false ? "text-gray-500 line-through" : ""}>{produto.descricao}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{produto.unidade}</Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    R$ {Number(produto.preco_venda).toFixed(2).replace(".", ",")}
                  </TableCell>
                  <TableCell className="text-right">
                    <span className={produto.estoque_atual <= 0 ? "text-red-600 font-semibold" : ""}>
                      {Number(produto.estoque_atual).toFixed(3)}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs">{produto.ncm?.codigo || "-"}</TableCell>
                  <TableCell className="text-xs">{produto.cfop?.codigo || "-"}</TableCell>
                  <TableCell className="text-right">
                    <Button asChild size="sm" variant="ghost">
                      <Link href={`/cadastros/produtos/${produto.id}/editar`}>
                        <Edit className="h-4 w-4" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-600">
            Página {currentPage} de {totalPages}
          </p>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm" disabled={currentPage <= 1}>
              <Link href={`?page=${currentPage - 1}`}>
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" disabled={currentPage >= totalPages}>
              <Link href={`?page=${currentPage + 1}`}>
                Próxima
                <ChevronRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
