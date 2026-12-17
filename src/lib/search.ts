import type { Podcast } from "@/components/Podcast"
import { supabase } from "@/lib/supabase"

export async function searchPodcasts(searchTerm: string) {
  const { data } = await supabase
    .from("podcasts")
    .select()
    .textSearch("name", searchTerm, { type: "plain", config: "english" })
  return data as Podcast[]
}
