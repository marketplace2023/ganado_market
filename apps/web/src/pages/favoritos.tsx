import { useQuery } from "@tanstack/react-query"
import type { AnuncioCard } from "@workspace/shared"
import { buttonVariants } from "@workspace/ui/components/button"
import { EmptyState } from "@workspace/ui/components/dashboard-shell"
import { Heart } from "lucide-react"
import { Link } from "react-router"
import { AnuncioGrid, AnuncioGridSkeleton } from "@/components/anuncio-card"
import { CuentaHeader } from "@/components/cuenta-layout"
import { api, useAuth } from "@/lib/api"

/** Mi cuenta → Favoritos (el layout ya exige sesión). */
export function FavoritosPage() {
  const { user } = useAuth()
  const { data, isLoading } = useQuery({
    queryKey: ["favoritos", "list", user?.id],
    queryFn: () => api.get<AnuncioCard[]>("/favoritos"),
    enabled: Boolean(user),
  })

  return (
    <>
      <CuentaHeader title="Mis favoritos" description="Los anuncios que guardaste con el corazón." />
      {isLoading ? (
        <AnuncioGridSkeleton count={3} />
      ) : data?.length ? (
        <AnuncioGrid items={data} />
      ) : (
        <EmptyState
          icon={Heart}
          title="Aún no guardas anuncios"
          description="Toca el corazón en cualquier anuncio para guardarlo aquí."
          action={<Link to="/ganado" className={buttonVariants()}>Explorar ganado</Link>}
        />
      )}
    </>
  )
}
