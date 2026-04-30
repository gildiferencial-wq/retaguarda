"use client"

import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

export function ManifestLink() {
  const searchParams = useSearchParams()
  const [slug, setSlug] = useState<string | null>(null)
  const [manifestApplied, setManifestApplied] = useState(false)
  
  // IMEDIATAMENTE ao montar: remove manifest do sistema principal e aplica o do painel
  useEffect(() => {
    // 1. SEMPRE remover o manifest do sistema principal primeiro
    const removeOldManifest = () => {
      const oldManifests = document.querySelectorAll('link[rel="manifest"]')
      oldManifests.forEach(m => m.remove())
    }
    removeOldManifest()
    
    // 2. Determinar o slug a usar (URL ou localStorage)
    let currentSlug = searchParams.get("slug")
    
    if (!currentSlug) {
      try {
        currentSlug = localStorage.getItem("painel_mobile_slug")
        console.log("[ManifestLink] Slug do localStorage:", currentSlug)
      } catch (e) {
        console.log("[ManifestLink] Erro ao ler localStorage")
      }
    } else {
      console.log("[ManifestLink] Slug da URL:", currentSlug)
    }
    
    // 3. Salvar slug no localStorage para uso futuro
    if (currentSlug) {
      try {
        localStorage.setItem("painel_mobile_slug", currentSlug)
      } catch (e) {
        console.log("[ManifestLink] Erro ao salvar localStorage")
      }
    }
    
    // 4. Aplicar manifest correto
    const manifestUrl = currentSlug 
      ? `/api/manifest-empresa?slug=${currentSlug}`
      : `/manifest-painel.json`
    
    console.log("[ManifestLink] Aplicando manifest:", manifestUrl)
    
    const link = document.createElement("link")
    link.rel = "manifest"
    link.href = manifestUrl
    document.head.appendChild(link)
    
    // 5. Atualizar apple-touch-icon se tiver slug
    if (currentSlug) {
      fetch(manifestUrl)
        .then(res => res.json())
        .then(manifest => {
          if (manifest.icons && manifest.icons[0]) {
            const oldIcons = document.querySelectorAll('link[rel="apple-touch-icon"]')
            oldIcons.forEach(i => i.remove())
            
            const iconLink = document.createElement("link")
            iconLink.rel = "apple-touch-icon"
            iconLink.href = manifest.icons[0].src
            document.head.appendChild(iconLink)
          }
        })
        .catch(err => console.log("[ManifestLink] Erro ao buscar manifest:", err))
    }
    
    setSlug(currentSlug)
    setManifestApplied(true)
  }, [searchParams])
  
  return null
}
