export interface CategoryDTO {
  slug: string
  name: string
}

export interface CategoryWithCount extends CategoryDTO {
  showCount: number
}

export interface ShowSummary {
  id: number
  slug: string
  title: string
  author: string
  description: string
  website: string | null
  feedUrl: string | null
  license: string | null
  attribution: string | null
  artworkUrl: string | null
  featured: boolean
  episodeCount: number
  latestEpisodeAt: string | null
  categories: CategoryDTO[]
  createdByMe?: boolean
}

export interface EpisodeSummary {
  id: number
  slug: string
  showId: number
  title: string
  description: string
  showTitle: string
  showSlug: string
  /** Effective artwork: episode-specific cover, falling back to the show artwork. */
  artworkUrl: string | null
  /** Episode-specific artwork only (null when it inherits the show artwork). */
  ownArtworkUrl: string | null
  durationSeconds: number
  publishedAt: string
  audioKind: "r2" | "external"
  audioUrl: string
  license: string | null
  attribution: string | null
  episodeNumber: number | null
  createdByMe?: boolean
}

export interface ContinueItem extends EpisodeSummary {
  positionSeconds: number
  progressUpdatedAt: string
  completed: boolean
}

export interface HomeData {
  hero: EpisodeSummary | null
  featuredShows: ShowSummary[]
  latestEpisodes: EpisodeSummary[]
  categories: CategoryWithCount[]
  continueListening: ContinueItem[]
  stats: { shows: number; episodes: number }
}

export interface ShowPageData {
  show: ShowSummary
  episodes: EpisodeSummary[]
  isSubscribed: boolean
  isUploader: boolean
}

export interface EpisodePageData {
  episode: EpisodeSummary
  show: ShowSummary
  moreFromShow: EpisodeSummary[]
  isFavorite: boolean
  inQueue: boolean
  progress: { positionSeconds: number; completed: boolean } | null
  isUploader: boolean
  isOwner: boolean
}

export interface QueueItem extends EpisodeSummary {
  queuePosition: number
}

export interface LibraryData {
  continueListening: ContinueItem[]
  favorites: EpisodeSummary[]
  subscriptions: ShowSummary[]
  queue: QueueItem[]
}

export interface SearchResult {
  type: "show" | "episode"
  id: number
  slug: string
  title: string
  subtitle: string
  description: string
  artworkUrl: string | null
  durationSeconds: number | null
  publishedAt: string | null
  rank: number
}

export interface UploaderEpisodeRow extends EpisodeSummary {
  showTitle: string
  status: "r2" | "external"
}

export interface UploaderShowRow extends ShowSummary {
  episodeCountMine?: number
}

export interface UploaderData {
  episodes: EpisodeSummary[]
  shows: ShowSummary[]
}
