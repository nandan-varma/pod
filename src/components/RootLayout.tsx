import { Outlet } from "react-router"
import { AudioPlayerProvider } from "@/components/AudioPlayerContext"
import { AuthProvider } from "@/components/AuthProvider"

export default function RootLayout() {
  return (
    <main className="min-h-screen flex flex-col items-center">
      <AudioPlayerProvider>
        <AuthProvider>
          <Outlet />
        </AuthProvider>
      </AudioPlayerProvider>
      <footer className="w-full mb-24 border-t border-t-foreground/10 p-8 flex justify-center text-center text-md">
        <p>
          made by{" "}
          <a
            href="https://github.com/thebrosProj"
            target="_blank"
            className="font-bold hover:underline"
            rel="noreferrer"
          >
            TheBrosProj
          </a>
        </p>
      </footer>
    </main>
  )
}
