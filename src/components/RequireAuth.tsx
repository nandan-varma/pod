import { Navigate, Outlet } from "react-router"
import { useAuth } from "@/components/AuthProvider"

/** Guards auth-only routes: renders nothing while the session is restored, then redirects if signed out. */
export default function RequireAuth() {
  const { status } = useAuth()

  if (status === "loading") return null
  if (status === "unauthenticated") return <Navigate to="/login" replace />
  return <Outlet />
}
