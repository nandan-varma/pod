import { Link, useNavigate, useRouter } from "@tanstack/react-router"
import { Heart, LogOut, Settings2, Upload } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"
import { useViewer } from "@/components/session-context"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { authClient } from "@/lib/auth-client"
import { initials } from "@/lib/format"

export function UserMenu() {
  const viewer = useViewer()
  const router = useRouter()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)

  if (!viewer) {
    return (
      <Button asChild size="sm" className="rounded-full px-4">
        <Link to="/login">Sign in</Link>
      </Button>
    )
  }

  const signOut = async () => {
    setSigningOut(true)
    try {
      await authClient.signOut()
      await router.invalidate()
      navigate({ to: "/" })
      toast.success("Signed out", { description: "Your progress stays saved on this device." })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="rounded-full outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Open account menu"
        >
          <Avatar className="size-9 border">
            <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
              {initials(viewer.name) || "P"}
            </AvatarFallback>
          </Avatar>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <span className="block truncate text-sm font-semibold">{viewer.name}</span>
          <span className="block truncate text-xs text-muted-foreground">{viewer.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/library">
            <Heart className="size-4" />
            Your library
          </Link>
        </DropdownMenuItem>
        {viewer.isUploader && (
          <>
            <DropdownMenuItem asChild>
              <Link to="/upload">
                <Upload className="size-4" />
                Publish an episode
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/studio">
                <Settings2 className="size-4" />
                Studio
              </Link>
            </DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void signOut()} disabled={signingOut}>
          <LogOut className="size-4" />
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
