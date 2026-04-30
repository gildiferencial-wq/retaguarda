import { Suspense } from "react"
import ClientesContent from "./clientes-content"

export default function ClientesAppPage() {
  return (
    <Suspense fallback={null}>
      <ClientesContent />
    </Suspense>
  )
}
