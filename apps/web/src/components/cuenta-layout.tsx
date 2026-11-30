import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "cn"
import { ClipboardList, Gavel, Heart, LayoutDashboard, MessageSquare, UserRound } from "lucide-react"
import { Navigate, NavLink, Outlet, useLocation } from "react-router"
import { useAuth } from "@/lib/api"

const NAV = [
  { to: "/mi-cuenta", label: "Resumen", icon: LayoutDashboard, end: true },
  { to: "/mi-cuenta/favoritos", label: "Favoritos", icon: Heart },
  { to: "/mi-cuenta/pujas", label: "Mis pujas", icon: Gavel },
  { to: "/mi-cuenta/consultas", label: "Mis consultas", icon: MessageSquare },
  { to: "/mi-cuenta/solicitudes", label: "Mis solicitudes", icon: ClipboardList },
  { to: "/mi-cuenta/perfil", label: "Mi perfil", icon: UserRound },
]

/** "Mi cuenta" del comprador: vive dentro del marketplace, con su propia navegación lateral. */
export function CuentaLayout() {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }
  if (!user) return <Navigate to="/ingresar" state={{ from: location.pathname }} replace />

  const initials = user.name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase()

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
      <div className="grid gap-6 lg:grid-cols-[230px_1fr]">
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="mb-3 hidden items-center gap-3 px-1 lg:flex">
            <span className="flex size-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <nav
            aria-label="Mi cuenta"
            className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:rounded-xl lg:border lg:bg-card lg:p-2"
          >
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground lg:bg-primary/10 lg:text-primary"
                      : "border bg-card text-foreground/70 hover:text-foreground lg:border-0 lg:bg-transparent lg:hover:bg-muted"
                  )
                }
              >
                <item.icon className="size-4" />
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>
        <section className="min-w-0">
          <Outlet />
        </section>
      </div>
    </div>
  )
}

/** Encabezado de cada sección de Mi cuenta. */
export function CuentaHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}
