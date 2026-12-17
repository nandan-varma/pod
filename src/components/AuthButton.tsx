import { Link, useNavigate } from "react-router"
import { useAuth } from "@/components/AuthProvider"
import { supabase } from "@/lib/supabase"
import { Button } from "./ui/button"

export default function AuthButton() {
  const { user } = useAuth()
  const navigate = useNavigate()

  const signOut = async () => {
    await supabase.auth.signOut()
    navigate("/login")
  }

  return user ? (
    <div className="flex items-center gap-4">
      Hey, {user.email}!
      <Button onClick={signOut}>Logout</Button>
    </div>
  ) : (
    <Link to="/login" className="py-2 px-3 flex rounded-md no-underline">
      Login
    </Link>
  )
}
