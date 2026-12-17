import { z } from "zod"

export const emailSchema = z
  .string()
  .trim()
  .min(1, "Email is required")
  .email("Enter a valid email address")
export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be 128 characters or fewer")
export const nameSchema = z
  .string()
  .trim()
  .min(2, "Name must be at least 2 characters")
  .max(80, "Name must be 80 characters or fewer")

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
})

export const signUpSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
})

const artworkUrlSchema = z
  .string()
  .trim()
  .max(600)
  .refine(
    (value) => value === "" || /^https?:\/\//i.test(value) || value.startsWith("/api/covers/"),
    "Artwork must be an https URL or an uploaded cover",
  )
  .optional()
  .default("")

const optionalText = (max: number) => z.string().trim().max(max).optional().default("")

export const showInputSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(140, "Title is too long"),
  author: z.string().trim().min(1, "Author is required").max(140, "Author is too long"),
  description: optionalText(4000),
  website: z
    .string()
    .trim()
    .max(400)
    .refine(
      (value) => value === "" || /^https?:\/\//i.test(value),
      "Website must start with http:// or https://",
    )
    .optional()
    .default(""),
  license: optionalText(240),
  attribution: optionalText(600),
  artworkUrl: artworkUrlSchema,
  categorySlug: z.string().trim().min(1, "Pick a category").max(60),
})

export const showUpdateSchema = showInputSchema.extend({
  id: z.number().int().positive(),
})

const episodeBaseSchema = z.object({
  showId: z.number().int().positive("Choose a show"),
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(200, "Title is too long"),
  description: optionalText(6000),
  publishedAt: z
    .string()
    .trim()
    .min(1, "Publish date is required")
    .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date"),
  durationSeconds: z
    .number({ error: "Duration is required" })
    .int("Duration must be whole seconds")
    .min(1, "Duration must be greater than zero")
    .max(60 * 60 * 24 * 7, "Duration is too long"),
  artworkUrl: artworkUrlSchema,
  license: optionalText(240),
  attribution: optionalText(600),
  episodeNumber: z.number().int().min(0).max(100000).optional(),
  mimeType: z.string().trim().max(80).optional(),
  sizeBytes: z.number().int().positive().optional(),
})

export const r2EpisodeInputSchema = episodeBaseSchema.extend({
  audioKind: z.literal("r2"),
  audioKey: z
    .string()
    .trim()
    .max(400)
    .regex(/^audio\/[a-zA-Z0-9/_.-]+$/, "Invalid uploaded audio key")
    .refine((value) => !value.includes("..") && !value.includes("//") && !value.endsWith("/"), {
      message: "Invalid uploaded audio key",
    }),
})

export const externalEpisodeInputSchema = episodeBaseSchema.extend({
  audioKind: z.literal("external"),
  audioUrl: z
    .string()
    .trim()
    .max(2000)
    .refine(
      (value) => /^https?:\/\//i.test(value),
      "Audio URL must start with http:// or https://",
    ),
})

export const episodeInputSchema = z.discriminatedUnion("audioKind", [
  r2EpisodeInputSchema,
  externalEpisodeInputSchema,
])

export const episodeUpdateSchema = z.object({
  id: z.number().int().positive(),
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters")
    .max(200, "Title is too long"),
  description: optionalText(6000),
  publishedAt: z
    .string()
    .trim()
    .min(1, "Publish date is required")
    .refine((value) => !Number.isNaN(Date.parse(value)), "Enter a valid date"),
  artworkUrl: artworkUrlSchema,
  license: optionalText(240),
  attribution: optionalText(600),
  episodeNumber: z.number().int().min(0).max(100000).optional(),
})

export const uploadInitSchema = z.object({
  filename: z.string().trim().min(1, "Filename is required").max(240),
  contentType: z.string().trim().min(1).max(100),
  sizeBytes: z
    .number()
    .int()
    .min(1, "The file is empty")
    .max(10 * 1024 * 1024 * 1024, "Audio files are too large"),
})

export const progressSchema = z.object({
  episodeId: z.number().int().positive(),
  positionSeconds: z
    .number()
    .min(0)
    .max(60 * 60 * 24 * 7),
  durationSeconds: z
    .number()
    .min(0)
    .max(60 * 60 * 24 * 7),
  completed: z.boolean().optional().default(false),
})

export type ShowInput = z.infer<typeof showInputSchema>
export type ShowUpdateInput = z.infer<typeof showUpdateSchema>
export type EpisodeInput = z.infer<typeof episodeInputSchema>
export type EpisodeUpdateInput = z.infer<typeof episodeUpdateSchema>
export type UploadInitInput = z.infer<typeof uploadInitSchema>
export type ProgressInput = z.infer<typeof progressSchema>
