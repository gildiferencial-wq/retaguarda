import { createClient } from "@supabase/supabase-js"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const slug = searchParams.get("slug")
  
  // Valores padrão
  let empresaNome = "Painel Gerencial"
  let empresaShortName = "Painel"
  let iconUrl = "/icons/painel-512x512.jpg"
  let themeColor = "#1e3a5f"
  
  if (slug) {
    try {
      // Usar cliente Supabase diretamente (sem cookies)
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
      )
      
      // Buscar empresa pelo slug
      let { data: empresa } = await supabase
        .from("empresas")
        .select("id, razao_social, fantasia, logo_url, logotipo")
        .eq("slug_online", slug)
        .maybeSingle()
      
      // Tentar slug normal se não encontrar
      if (!empresa) {
        const { data: emp2 } = await supabase
          .from("empresas")
          .select("id, razao_social, fantasia, logo_url, logotipo")
          .eq("slug", slug)
          .maybeSingle()
        empresa = emp2
      }
      
      if (empresa) {
        empresaNome = empresa.fantasia || empresa.razao_social || "Painel Gerencial"
        empresaShortName = empresaNome.substring(0, 12)
        
        // Usar logotipo da empresa se disponível
        if (empresa.logo_url) {
          iconUrl = empresa.logo_url
        } else if (empresa.logotipo) {
          iconUrl = empresa.logotipo
        }
      }
    } catch (error) {
      console.error("Erro ao buscar empresa para manifest:", error)
    }
  }
  
  const manifest = {
    name: empresaNome,
    short_name: empresaShortName,
    description: `Painel Gerencial - ${empresaNome}`,
    start_url: slug ? `/painel-mobile?slug=${slug}` : "/painel-mobile",
    scope: "/painel-mobile",
    id: slug ? `/painel-mobile-${slug}` : "/painel-mobile",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: themeColor,
    orientation: "portrait",
    icons: [
      {
        src: iconUrl,
        sizes: "512x512",
        type: "image/png",
        purpose: "any"
      },
      {
        src: iconUrl,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable"
      },
      {
        src: iconUrl,
        sizes: "192x192",
        type: "image/png",
        purpose: "any"
      },
      {
        src: iconUrl,
        sizes: "144x144",
        type: "image/png",
        purpose: "any"
      }
    ],
    categories: ["business", "finance"],
    prefer_related_applications: false
  }
  
  return NextResponse.json(manifest, {
    headers: {
      "Content-Type": "application/manifest+json",
      "Cache-Control": "public, max-age=3600"
    }
  })
}
