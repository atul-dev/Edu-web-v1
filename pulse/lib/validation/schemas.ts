import { z } from "zod";

export const MAX_TOPIC_LENGTH = 100;

// Control characters (except normal whitespace) are rejected outright.
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export const topicSchema = z
  .string({ error: "Topic is required." })
  .trim()
  .min(1, "Enter a topic to search.")
  .max(MAX_TOPIC_LENGTH, `Topics are limited to ${MAX_TOPIC_LENGTH} characters.`)
  .refine((value) => !CONTROL_CHARS.test(value), "Topic contains invalid characters.");

export const searchRequestSchema = z
  .object({
    topic: topicSchema,
    /** Start every provider at the 7-day window instead of 24 hours. */
    extendedWindow: z.boolean().optional().default(false),
  })
  .strict();

export type SearchRequest = z.infer<typeof searchRequestSchema>;

export const expandRequestSchema = z.object({ topic: topicSchema }).strict();

const engagementSchema = z.object({
  likes: z.number().int().nonnegative().nullable(),
  comments: z.number().int().nonnegative().nullable(),
  shares: z.number().int().nonnegative().nullable(),
  views: z.number().int().nonnegative().nullable(),
});

/** Runtime validation for every result that leaves a provider. */
export const normalizedResultSchema = z.object({
  id: z.string().min(1),
  source: z.enum(["x", "instagram", "tiktok", "youtube", "facebook", "web"]),
  title: z.string().nullable(),
  snippet: z.string(),
  url: z.url({ protocol: /^https?$/ }),
  author: z.string().nullable(),
  authorHandle: z.string().nullable(),
  publishedAt: z.iso.datetime({ offset: true }).nullable(),
  engagement: engagementSchema,
  domain: z.string().nullable(),
  imageUrl: z.url({ protocol: /^https$/ }).nullable(),
  hashtags: z.array(z.string()),
  discoveryMethod: z.enum(["x_search_api", "platform_api", "web_index"]),
  providerScore: z.number().min(0).max(1).nullable(),
});

// ---------------------------------------------------------------------------
// LLM output schemas. The model output is untrusted: every field is validated
// and clamped before use.
// ---------------------------------------------------------------------------

const shortString = (max: number) => z.string().trim().min(1).max(max);

export const expansionOutputSchema = z.object({
  queries: z.array(z.string()).max(10),
  keywords: z.array(z.string()).max(20),
  hashtags: z.array(z.string()).max(15),
  people: z.array(z.string()).max(10),
  companies: z.array(z.string()).max(10),
  products: z.array(z.string()).max(10),
  events: z.array(z.string()).max(10),
});
export type ExpansionOutput = z.infer<typeof expansionOutputSchema>;

export const analysisOutputSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      relevance: z.number(),
      spam: z.boolean(),
      summary: z.string(),
    }),
  ),
  trending: z.object({
    bullets: z.array(z.string()).max(8),
    insufficient_evidence: z.boolean(),
  }),
});
export type AnalysisOutput = z.infer<typeof analysisOutputSchema>;

/** Posts returned by Grok's x_search, as JSON text. Every field is optional. */
export const xPostSchema = z.object({
  url: z.string(),
  text: z.string().nullable().optional(),
  author_username: z.string().nullable().optional(),
  author_name: z.string().nullable().optional(),
  created_at: z.string().nullable().optional(),
  likes: z.number().nullable().optional(),
  reposts: z.number().nullable().optional(),
  replies: z.number().nullable().optional(),
  views: z.number().nullable().optional(),
  hashtags: z.array(z.string()).nullable().optional(),
});
export const xPostsOutputSchema = z.object({ posts: z.array(z.unknown()) });

export { shortString };

/** GET /api/trending query string. */
export const trendingQuerySchema = z
  .object({
    platform: z.enum(["youtube", "tiktok", "instagram", "facebook"], { message: "Unknown platform." }),
    region: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, { message: "Region must be a two-letter country code." })
      .default("IN"),
  })
  .strict();
