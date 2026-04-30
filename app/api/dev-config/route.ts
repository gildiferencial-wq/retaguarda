import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "edge"

export async function GET() {
  const html = `
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dev Config</title>
  <style>
    body { 
      font-family: Arial, sans-serif; 
      background: #1a1a2e; 
      color: white; 
      padding: 40px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }
    h1 { color: #ffd700; margin-bottom: 20px; font-size: 32px; }
    .box { 
      background: #16213e; 
      border-radius: 12px; 
      padding: 30px; 
      max-width: 600px;
      width: 100%;
      text-align: center;
    }
    p { margin: 10px 0; line-height: 1.6; }
    .success { color: #4caf50; font-size: 24px; margin-bottom: 20px; }
    a { 
      display: inline-block;
      margin-top: 20px;
      padding: 12px 24px;
      background: #4fc3f7;
      color: #000;
      text-decoration: none;
      border-radius: 8px;
      font-weight: bold;
    }
    a:hover { background: #29b6f6; }
  </style>
</head>
<body>
  <div class="box">
    <div class="success">✓ PÁGINA FUNCIONANDO!</div>
    <h1>Painel do Desenvolvedor</h1>
    <p>Se você está vendo esta página, a rota está funcionando corretamente.</p>
    <p>Data/Hora: ${new Date().toLocaleString("pt-BR")}</p>
    <a href="/auth/login">Voltar para Login</a>
  </div>
</body>
</html>
  `

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
    },
  })
}
