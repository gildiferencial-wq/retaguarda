"use client"

import { useEffect } from "react"

/**
 * Hook para bloquear teclas do navegador que causam deslocamentos de tela
 * - F11: Bloqueia toggle de fullscreen do navegador
 * - ESC: Bloqueia saída do fullscreen quando em modo fullscreen
 */
export function useBlockBrowserKeys() {
  useEffect(() => {
    const bloquearTeclasNavegador = (e: KeyboardEvent) => {
      // Bloquear F11 (fullscreen toggle do navegador)
      if (e.key === "F11") {
        e.preventDefault()
        e.stopPropagation()
        return false
      }
      // Bloquear ESC apenas se estiver em fullscreen (para não sair do fullscreen)
      if (e.key === "Escape" && document.fullscreenElement) {
        e.preventDefault()
        e.stopPropagation()
        return false
      }
    }
    
    // Usar capture: true para interceptar antes de qualquer outro handler
    window.addEventListener("keydown", bloquearTeclasNavegador, { capture: true })
    return () => window.removeEventListener("keydown", bloquearTeclasNavegador, { capture: true })
  }, [])
}
