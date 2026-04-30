"use client"

import { useState, useEffect, useCallback } from "react"

/**
 * Hook para gerenciar modo tela cheia
 * - Detecta se está em modo PWA standalone
 * - Oferece função para entrar em tela cheia
 * - Tenta manter tela cheia quando possível
 */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isPWA, setIsPWA] = useState(false)

  // Detectar se está em modo PWA
  useEffect(() => {
    const checkPWA = () => {
      const isStandalone = window.matchMedia("(display-mode: standalone)").matches
      const isFullscreenMode = window.matchMedia("(display-mode: fullscreen)").matches
      const isMinimalUI = window.matchMedia("(display-mode: minimal-ui)").matches
      // @ts-ignore - navigator.standalone existe no iOS
      const isIOSPWA = window.navigator?.standalone === true

      setIsPWA(isStandalone || isFullscreenMode || isMinimalUI || isIOSPWA)
    }

    checkPWA()

    // Ouvir mudanças no modo de exibição
    const mediaQuery = window.matchMedia("(display-mode: standalone)")
    mediaQuery.addEventListener("change", checkPWA)

    return () => mediaQuery.removeEventListener("change", checkPWA)
  }, [])

  // Monitorar estado de fullscreen
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange)

    // Verificar estado inicial
    handleFullscreenChange()

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange)
    }
  }, [])

  // Função para entrar em tela cheia
  const enterFullscreen = useCallback(async () => {
    try {
      const elem = document.documentElement
      if (elem.requestFullscreen) {
        await elem.requestFullscreen()
      } else if ((elem as any).webkitRequestFullscreen) {
        await (elem as any).webkitRequestFullscreen()
      } else if ((elem as any).msRequestFullscreen) {
        await (elem as any).msRequestFullscreen()
      }
    } catch (err) {
      // Ignorar erro se não for possível (ex: não foi iniciado por clique do usuário)
      console.log("[v0] Fullscreen não disponível:", err)
    }
  }, [])

  // Função para sair de tela cheia
  const exitFullscreen = useCallback(async () => {
    try {
      if (document.exitFullscreen) {
        await document.exitFullscreen()
      } else if ((document as any).webkitExitFullscreen) {
        await (document as any).webkitExitFullscreen()
      }
    } catch (err) {
      console.log("[v0] Erro ao sair de fullscreen:", err)
    }
  }, [])

  // Toggle fullscreen
  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      await exitFullscreen()
    } else {
      await enterFullscreen()
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen])

  // Tentar entrar em tela cheia após primeiro clique (apenas se em PWA)
  useEffect(() => {
    if (!isPWA) return

    const handleFirstClick = () => {
      if (!isFullscreen) {
        enterFullscreen()
      }
      // Remover listener após primeiro clique
      document.removeEventListener("click", handleFirstClick)
    }

    document.addEventListener("click", handleFirstClick, { once: true })

    return () => {
      document.removeEventListener("click", handleFirstClick)
    }
  }, [isPWA, isFullscreen, enterFullscreen])

  return {
    isFullscreen,
    isPWA,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  }
}
