import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"
import * as XLSX from "xlsx"

export async function POST() {
  try {
    const supabase = await createClient()

    // Buscar usuario logado
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Nao autenticado" }, { status: 401 })
    }

    // Buscar empresa_id do usuario na tabela company_users
    const { data: usuario } = await supabase
      .from("company_users")
      .select("empresa_id")
      .eq("user_id", user.id)
      .maybeSingle()

    // Se nao encontrar por user_id, tentar por email
    let empresaId: string | null = null
    
    if (usuario?.empresa_id) {
      empresaId = usuario.empresa_id
    } else {
      const { data: usuarioEmail } = await supabase
        .from("company_users")
        .select("empresa_id")
        .eq("email", user.email)
        .maybeSingle()
      
      empresaId = usuarioEmail?.empresa_id || null
    }

    if (!empresaId) {
      return NextResponse.json({ 
        error: "Empresa nao encontrada. Verifique se seu usuario esta vinculado a uma empresa." 
      }, { status: 404 })
    }

    // Buscar TODOS os produtos ativos com paginacao (Supabase limita a 1000 por request)
    let todosProdutos: any[] = []
    let pagina = 0
    const tamanhoPagina = 1000
    let temMais = true

    while (temMais) {
      const { data: produtos, error: produtosError } = await supabase
        .from("produtos")
        .select("id, codigo, codigo_barras, descricao, unidade, preco_custo, preco_venda")
        .eq("empresa_id", empresaId)
        .eq("ativo", true)
        .order("descricao")
        .range(pagina * tamanhoPagina, (pagina + 1) * tamanhoPagina - 1)

      if (produtosError) {
        return NextResponse.json({ error: "Erro ao buscar produtos: " + produtosError.message }, { status: 500 })
      }

      if (produtos && produtos.length > 0) {
        todosProdutos = [...todosProdutos, ...produtos]
        pagina++
        temMais = produtos.length === tamanhoPagina
      } else {
        temMais = false
      }
    }

    if (todosProdutos.length === 0) {
      return NextResponse.json({ error: "Nenhum produto ativo encontrado" }, { status: 404 })
    }

    const produtos = todosProdutos

    // Formatar para Excel
    const dadosExcel = produtos.map((p: any) => ({
      codigoProd: p.codigo || "",
      codigoBar: p.codigo_barras || "",
      DescProd: p.descricao || "",
      qtdEmb: 1,
      valorCusto: Number(p.preco_custo) || 0,
      valorVenda: Number(p.preco_venda) || 0,
      ncm: "",
      nomeGrupo: "",
      cfop: "",
      cstIcms: "",
      aliqIcms: 0,
      cstPis: "",
      cstCofins: "",
      cstIpi: ""
    }))

    // Criar Excel
    const worksheet = XLSX.utils.json_to_sheet(dadosExcel)
    worksheet["!cols"] = [
      { wch: 15 }, { wch: 18 }, { wch: 50 }, { wch: 10 },
      { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 25 },
      { wch: 8 }, { wch: 10 }, { wch: 10 }, { wch: 10 },
      { wch: 10 }, { wch: 10 }
    ]

    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, worksheet, "Produtos")

    const excelBuffer = XLSX.write(workbook, { bookType: "xlsx", type: "array" })
    const uint8Array = new Uint8Array(excelBuffer)

    return new NextResponse(uint8Array, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="produtos_inventario_${new Date().toISOString().split("T")[0]}.xlsx"`,
      },
    })
  } catch (error: any) {
    return NextResponse.json({ error: "Erro: " + (error?.message || "desconhecido") }, { status: 500 })
  }
}
