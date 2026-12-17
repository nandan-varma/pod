import { Mic } from "lucide-react"
import { Link } from "react-router"

export default function HomeButton() {
  return (
    <Link className="py-2 px-3 flex rounded-md no-underline" to="/">
      <Mic className="h-4 w-4 mr-2" aria-hidden="true" />
      Pod
    </Link>
  )
}
