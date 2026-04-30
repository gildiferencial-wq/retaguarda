"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight, Home, ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface MenuItem {
  id: string
  name: string
  href: string
  icon?: React.ComponentType<{ className?: string }>
}

interface ModuleLayoutProps {
  title: string
  description?: string
  menuItems: MenuItem[]
  children: React.ReactNode
  color?: string
}

export function ModuleLayout({
  title,
  description,
  menuItems,
  children,
  color = "from-blue-500 to-blue-600",
}: ModuleLayoutProps) {
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [activeItem, setActiveItem] = useState(menuItems[0]?.id || "")

  // Adiciona "Voltar" como último item
  const allItems: MenuItem[] = [...menuItems, { id: "voltar", name: "Voltar", href: "/dashboard", icon: ArrowLeft }]

  return (
    <div className="flex min-h-screen bg-background">
      {/* Sidebar do Módulo */}
      <aside
        className={cn(
          "relative flex flex-col bg-sidebar text-sidebar-foreground transition-all duration-300",
          sidebarOpen ? "w-64" : "w-16",
        )}
      >
        {/* Header da Sidebar */}
        <div
          className={cn("flex items-center gap-3 border-b border-sidebar-border p-4", !sidebarOpen && "justify-center")}
        >
          <div
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br text-white font-bold",
              color,
            )}
          >
            {title.charAt(0)}
          </div>
          {sidebarOpen && (
            <div className="flex-1 overflow-hidden">
              <h2 className="truncate font-semibold text-white">{title}</h2>
              {description && <p className="truncate text-xs text-sidebar-foreground/60">{description}</p>}
            </div>
          )}
        </div>

        {/* Menu Items */}
        <nav className="flex-1 overflow-y-auto p-2">
          {allItems.map((item, index) => {
            const Icon = item.icon
            const isActive = activeItem === item.id
            const isVoltar = item.id === "voltar"

            return (
              <button
                key={item.id}
                onClick={() => {
                  if (isVoltar) {
                    router.push("/dashboard")
                  } else {
                    setActiveItem(item.id)
                    router.push(item.href)
                  }
                }}
                autoFocus={index === 0}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-all duration-200",
                  isActive && !isVoltar
                    ? "bg-sidebar-primary text-sidebar-primary-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  isVoltar && "mt-4 border-t border-sidebar-border pt-4",
                  !sidebarOpen && "justify-center px-2",
                )}
              >
                {Icon && <Icon className={cn("h-5 w-5 shrink-0", isVoltar && "text-red-400")} />}
                {sidebarOpen && <span className={cn("truncate", isVoltar && "text-red-400")}>{item.name}</span>}
              </button>
            )
          })}
        </nav>

        {/* Toggle Button */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full bg-sidebar-primary text-white shadow-lg hover:bg-sidebar-primary/80"
        >
          {sidebarOpen ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>

        {/* Footer */}
        <div className={cn("border-t border-sidebar-border p-4", !sidebarOpen && "p-2")}>
          <Button
            variant="ghost"
            size={sidebarOpen ? "default" : "icon"}
            onClick={() => router.push("/dashboard")}
            className="w-full justify-start gap-2 text-sidebar-foreground/60 hover:text-white"
          >
            <Home className="h-4 w-4" />
            {sidebarOpen && <span>Menu Principal</span>}
          </Button>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  )
}
