import { updateSession } from "@/lib/supabase/proxy"
import { NextResponse, type NextRequest } from "next/server"

const PUBLIC_PATHS = ["/api/loja/", "/api/store/", "/store/", "/loja/"]

function isPublicRoute(pathname: string) {
  return PUBLIC_PATHS.some((p) => pathname.startsWith(p))
}

export async function proxy(request: NextRequest) {
  if (isPublicRoute(request.nextUrl.pathname)) {
    return NextResponse.next()
  }
  return await updateSession(request)
}

export async function middleware(request: NextRequest) {
  return proxy(request)
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (browser icon)
     * - public api routes (loja, store)
     * - static assets (svg, png, jpg, etc.)
     */
    "/((?!_next/static|_next/image|favicon\\.ico|api/loja|api/store|store/|loja/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
