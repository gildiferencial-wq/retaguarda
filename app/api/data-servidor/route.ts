import { NextResponse } from "next/server"

export async function GET() {
  const agora = new Date()
  let dataInternet: string | null = null

  // Tentar obter hora da internet (WorldTimeAPI) como referencia confiavel
  try {
    const res = await fetch("https://worldtimeapi.org/api/timezone/America/Sao_Paulo", {
      signal: AbortSignal.timeout(3000),
    })
    if (res.ok) {
      const json = await res.json()
      const dt = new Date(json.datetime)
      dataInternet = dt.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })
    }
  } catch {
    // Se falhar, usa apenas a data do servidor
  }

  const dataBr = agora.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })

  return NextResponse.json({
    data_servidor: agora.toISOString(),
    data_br: dataInternet || dataBr,
    data_internet: dataInternet,
    data_local_servidor: dataBr,
  })
}
