import { ROLE_LABEL } from "@workspace/shared"
import { ChangePasswordForm } from "@workspace/ui/components/auth-forms"
import { PageHeader } from "@workspace/ui/components/dashboard-shell"
import { Link } from "react-router"
import { api, useAuth } from "@/lib/api"

/** Seguridad de la cuenta del administrador. */
export function MiCuentaPage() {
  const { user } = useAuth()
  return (
    <>
      <PageHeader
        title="Mi cuenta"
        description={`${user?.email} · ${user?.roles.map((r) => ROLE_LABEL[r]).join(", ")}`}
      />
      <div className="grid max-w-3xl gap-4 md:grid-cols-[1fr_260px]">
        <div className="rounded-xl border bg-card p-5">
          <p className="mb-4 font-semibold">Cambiar contraseña</p>
          <ChangePasswordForm onSubmit={(dto) => api.put("/me/password", dto)} />
        </div>
        <div className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          <p className="font-semibold text-foreground">Nombre y correo</p>
          <p className="mt-2">
            Para cambiar tu nombre o tu correo de acceso, edita tu propia cuenta en{" "}
            <Link to="/usuarios" className="font-medium text-primary hover:underline">Usuarios</Link>.
          </p>
          <p className="mt-2">Usa un correo real: es el que recibe el enlace de “olvidé mi contraseña”.</p>
        </div>
      </div>
    </>
  )
}
