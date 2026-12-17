import { useEffect, useState } from "react"
import AuthButton from "@/components/AuthButton"
import Header from "@/components/Header"
import HomeButton from "@/components/HomeButton"
import Player from "@/components/Player"
import { type Podcast, PodcastList } from "@/components/Podcast"
import { Search } from "@/components/Search"
import { supabase } from "@/lib/supabase"
import { usePageMeta } from "@/lib/use-page-meta"

export function ProtectedPage() {
  usePageMeta("Protected · Podcasts App")
  const [podcasts, setPodcasts] = useState<Podcast[] | null>(null)

  useEffect(() => {
    let active = true
    supabase
      .from("podcasts")
      .select()
      .then(({ data }) => {
        if (active) setPodcasts(data as Podcast[] | null)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="flex-1 w-full flex flex-col items-center">
      <div className="w-full">
        <div className="py-6 font-bold bg-gray-500 text-center">
          This is a protected page that you can only see as an authenticated user
        </div>
        <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
          <div className="w-full max-w-4xl flex justify-between items-center p-3 text-sm">
            <HomeButton />
            <AuthButton />
          </div>
        </nav>
      </div>

      <div className="animate-in flex-1 flex flex-col gap-20 max-w-4xl px-3">
        <Header />
        <Search />
        <main className="flex-1 flex flex-col gap-6">
          {podcasts ? (
            <>
              <h3 className="text-2xl font-bold">Podcasts</h3>
              <PodcastList podcasts={podcasts} />
            </>
          ) : (
            "Loading..."
          )}
        </main>
      </div>
      <Player></Player>
    </div>
  )
}
