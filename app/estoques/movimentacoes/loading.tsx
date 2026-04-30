import { Spinner } from "@/components/ui/spinner"

export default function Loading() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center">
      <div className="flex flex-col items-center gap-2">
        <Spinner className="h-8 w-8" />
        <p className="text-sm text-muted-foreground">Carregando movimentacoes...</p>
      </div>
    </div>
  )
}
