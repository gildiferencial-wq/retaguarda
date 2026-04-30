import { Settings } from "lucide-react"

export function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-slate-700 to-slate-900">
        <Settings className="h-6 w-6 text-white animate-spin" style={{ animationDuration: "8s" }} />
        <Settings
          className="absolute h-4 w-4 text-slate-300 translate-x-1 translate-y-1 animate-spin"
          style={{ animationDuration: "6s", animationDirection: "reverse" }}
        />
      </div>
      <div className="flex flex-col">
        <span className="text-lg font-bold text-slate-900">Retaguarda</span>
        <span className="text-xs text-slate-600">Sistema de Gestão</span>
      </div>
    </div>
  )
}
