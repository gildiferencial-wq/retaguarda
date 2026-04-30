"use client"

// Hook para tocar sons de bip no PDV usando Web Audio API
// Sons são gerados instantaneamente sem necessidade de arquivos externos

let audioContext: AudioContext | null = null

// Inicializar AudioContext sob demanda (para evitar problemas de autoplay)
function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null
  
  if (!audioContext) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext
    if (!AudioContextClass) return null
    audioContext = new AudioContextClass()
  }
  // Resume se estiver suspenso (necessário em alguns navegadores)
  if (audioContext.state === "suspended") {
    audioContext.resume()
  }
  return audioContext
}

// Bip de sucesso - curto e agudo (usado quando produto é registrado)
export function beepSucesso() {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const oscillator = ctx.createOscillator()
    const gainNode = ctx.createGain()
    
    oscillator.connect(gainNode)
    gainNode.connect(ctx.destination)
    
    oscillator.frequency.value = 1200 // Frequência alta para som agudo
    oscillator.type = "sine"
    
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1)
    
    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 0.1) // Bip curto de 100ms
  } catch (e) {
    // Silenciosamente ignora erros de áudio
  }
}

// Bip de erro - mais grave e longo (usado quando produto não encontrado)
export function beepErro() {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    const oscillator = ctx.createOscillator()
    const gainNode = ctx.createGain()
    
    oscillator.connect(gainNode)
    gainNode.connect(ctx.destination)
    
    oscillator.frequency.value = 400 // Frequência baixa para som grave
    oscillator.type = "sine"
    
    gainNode.gain.setValueAtTime(0.3, ctx.currentTime)
    gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3)
    
    oscillator.start(ctx.currentTime)
    oscillator.stop(ctx.currentTime + 0.3) // Bip mais longo de 300ms
  } catch (e) {
    // Silenciosamente ignora erros de áudio
  }
}

// Bip duplo - para ações importantes (finalização de venda, etc)
export function beepDuplo() {
  try {
    const ctx = getAudioContext()
    if (!ctx) return
    
    // Primeiro bip
    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.frequency.value = 1000
    osc1.type = "sine"
    gain1.gain.setValueAtTime(0.3, ctx.currentTime)
    gain1.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.08)
    osc1.start(ctx.currentTime)
    osc1.stop(ctx.currentTime + 0.08)
    
    // Segundo bip (com delay)
    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.frequency.value = 1400
    osc2.type = "sine"
    gain2.gain.setValueAtTime(0.3, ctx.currentTime + 0.12)
    gain2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.2)
    osc2.start(ctx.currentTime + 0.12)
    osc2.stop(ctx.currentTime + 0.2)
  } catch (e) {
    // Silenciosamente ignora erros de áudio
  }
}

// Hook para usar os sons de bip
export function useBeep() {
  return {
    beepSucesso,
    beepErro,
    beepDuplo
  }
}
