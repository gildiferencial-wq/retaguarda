"use server"

import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const empresa_id = searchParams.get("empresa_id")

  if (!empresa_id) {
    return NextResponse.json({ error: "empresa_id obrigatorio" }, { status: 400 })
  }

  const supabase = await createClient()

  const { data, error } = await supabase
    .from("notificacoes")
    .select("*")
    .eq("empresa_id", empresa_id)
    .order("created_at", { ascending: false })
    .limit(20)

  if (error) {
    return NextResponse.json({ error: "Erro ao buscar" }, { status: 500 })
  }

  return NextResponse.json({ notificacoes: data || [] })
}
