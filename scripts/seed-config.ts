/** Shared configuration for the seed builders and the R2 uploader. */

export const CATEGORIES = [
  { slug: "science", name: "Science" },
  { slug: "technology", name: "Technology" },
  { slug: "history", name: "History" },
  { slug: "design", name: "Design" },
  { slug: "news", name: "News" },
  { slug: "storytelling", name: "Storytelling" },
  { slug: "society-culture", name: "Society & Culture" },
  { slug: "music", name: "Music" },
  { slug: "arts", name: "Arts" },
] as const

export type CategorySlug = (typeof CATEGORIES)[number]["slug"]

export interface FeedConfig {
  feedUrl: string
  slug: string
  categorySlugs: CategorySlug[]
  featured?: boolean
  /** Maximum number of recent episodes to keep. */
  limit?: number
}

/**
 * 12 live public podcasts across Science, Technology, Design, History, News, Storytelling,
 * Society & Culture and Music. Episodes stream from each publisher's own enclosure URL.
 */
export const FEEDS: FeedConfig[] = [
  {
    feedUrl: "https://feeds.simplecast.com/kwWc0lhf",
    slug: "hidden-brain",
    categorySlugs: ["science", "society-culture"],
    featured: true,
  },
  {
    feedUrl: "https://feeds.megaphone.fm/sciencevs",
    slug: "science-vs",
    categorySlugs: ["science"],
  },
  {
    feedUrl: "https://feeds.simplecast.com/l2i9YnTd",
    slug: "hard-fork",
    categorySlugs: ["technology", "news"],
    featured: true,
  },
  {
    feedUrl: "https://feed.syntax.fm/rss",
    slug: "syntax",
    categorySlugs: ["technology"],
  },
  {
    feedUrl: "https://feeds.simplecast.com/BqbsxVfO",
    slug: "99-percent-invisible",
    categorySlugs: ["design", "arts"],
    featured: true,
  },
  {
    feedUrl: "https://feeds.acast.com/public/shows/not-just-the-tudors",
    slug: "not-just-the-tudors",
    categorySlugs: ["history"],
  },
  {
    feedUrl: "https://feeds.npr.org/510333/podcast.xml",
    slug: "throughline",
    categorySlugs: ["history", "society-culture"],
  },
  {
    feedUrl: "https://podcasts.files.bbci.co.uk/p02nq0gn.rss",
    slug: "bbc-global-news-podcast",
    categorySlugs: ["news"],
    limit: 10,
  },
  {
    feedUrl: "https://www.thisamericanlife.org/podcast/rss.xml",
    slug: "this-american-life",
    categorySlugs: ["storytelling"],
    featured: true,
  },
  {
    feedUrl: "https://feeds.simplecast.com/EmVW7VGp",
    slug: "radiolab",
    categorySlugs: ["storytelling", "science"],
  },
  {
    feedUrl: "https://feeds.megaphone.fm/switchedonpop",
    slug: "switched-on-pop",
    categorySlugs: ["music", "arts"],
  },
  {
    feedUrl: "https://feeds.npr.org/510289/podcast.xml",
    slug: "planet-money",
    categorySlugs: ["society-culture"],
  },
]

/** A showcase show whose public-domain recordings are rehosted in R2 (not the publishers' feeds). */
export const PUBLIC_DOMAIN_SHOW = {
  id: 13,
  slug: "grimms-fairy-tales",
  title: "Grimms' Fairy Tales",
  author: "Jacob and Wilhelm Grimm — read by LibriVox volunteers",
  description:
    "Short readings of the Brothers Grimm fairy tales, recorded by volunteers and released into the public domain by LibriVox. These episodes are hosted directly by Pod in Cloudflare R2, so they also show off the built-in Range streaming and upload pipeline.",
  website: "https://librivox.org/",
  license: "Public domain (LibriVox public domain dedication, CC Public Domain Dedication)",
  attribution:
    "LibriVox volunteers — archive.org/details/grimms_english_librivox. Recorded from the 2006 LibriVox collection of Grimms' Fairy Tales.",
  artworkUrl: "https://archive.org/services/img/grimms_english_librivox",
  language: "en",
  categorySlugs: ["storytelling", "arts"] as CategorySlug[],
  featured: true,
  archiveItem: "grimms_english_librivox",
} as const

export interface PublicDomainEpisode {
  id: number
  slug: string
  title: string
  description: string
  archiveFile: string
  r2Key: string
  durationSeconds: number
  sizeBytes: number
  publishedAt: string
  episodeNumber: number
}

export const PUBLIC_DOMAIN_EPISODES: PublicDomainEpisode[] = [
  {
    id: 13001,
    slug: "the-old-man-and-his-grandson",
    title: "The Old Man and His Grandson",
    description:
      "A grandfather comes to live with his son's family, and the way he is treated at the dinner table teaches a small boy a lesson his parents will not forget.",
    archiveFile: "grimm_27_oldmanandgrandson_64kb.mp3",
    r2Key: "public-domain/grimms-fairy-tales/the-old-man-and-his-grandson.mp3",
    durationSeconds: 100,
    sizeBytes: 806285,
    publishedAt: "2026-12-08T09:00:00.000Z",
    episodeNumber: 1,
  },
  {
    id: 13002,
    slug: "the-fox-and-the-cat",
    title: "The Fox and the Cat",
    description:
      "The fox boasts of a hundred tricks while the cat knows only one. When the hounds arrive, it turns out that one good trick is enough.",
    archiveFile: "grimm_44_foxcat_64kb.mp3",
    r2Key: "public-domain/grimms-fairy-tales/the-fox-and-the-cat.mp3",
    durationSeconds: 152,
    sizeBytes: 1219011,
    publishedAt: "2026-12-09T09:00:00.000Z",
    episodeNumber: 2,
  },
  {
    id: 13003,
    slug: "the-straw-the-coal-and-the-bean",
    title: "The Straw, the Coal, and the Bean",
    description:
      "A straw, a glowing coal and a bean escape a fire together, meet a brook on the road, and discover why beans have carried a black seam ever since.",
    archiveFile: "grimm_06_thestraw_64kb.mp3",
    r2Key: "public-domain/grimms-fairy-tales/the-straw-the-coal-and-the-bean.mp3",
    durationSeconds: 171,
    sizeBytes: 1369698,
    publishedAt: "2026-12-10T09:00:00.000Z",
    episodeNumber: 3,
  },
  {
    id: 13004,
    slug: "the-fox-and-the-horse",
    title: "The Fox and the Horse",
    description:
      "An old horse is turned out by his master and finds an unlikely ally in a clever fox, who has a plan to win back his place in the stable.",
    archiveFile: "grimm_47_foxhorse_64kb.mp3",
    r2Key: "public-domain/grimms-fairy-tales/the-fox-and-the-horse.mp3",
    durationSeconds: 207,
    sizeBytes: 1663512,
    publishedAt: "2026-12-11T09:00:00.000Z",
    episodeNumber: 4,
  },
]

export const ARCHIVE_DOWNLOAD_BASE = `https://archive.org/download/${PUBLIC_DOMAIN_SHOW.archiveItem}/`
