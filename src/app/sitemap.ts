import type { MetadataRoute } from "next"
import { desc, eq } from "drizzle-orm"
import { db } from "@/db"
import { posts } from "@/db/schema"

const BASE_URL = "https://www.islam-religion.com"

export const revalidate = 300

type StaticRoute = {
  path: string
  changeFrequency: "daily" | "weekly" | "monthly" | "yearly"
  priority: number
}

const STATIC_ROUTES: StaticRoute[] = [
  // Main pages
  { path: "", changeFrequency: "daily", priority: 1.0 },
  { path: "/blog", changeFrequency: "daily", priority: 0.9 },

  // Guides
  { path: "/hajj-guide", changeFrequency: "weekly", priority: 0.8 },
  { path: "/umrah-guide", changeFrequency: "weekly", priority: 0.8 },
  { path: "/duas", changeFrequency: "weekly", priority: 0.8 },
  { path: "/travel-tips", changeFrequency: "weekly", priority: 0.8 },
  { path: "/ziyaraat-guide", changeFrequency: "weekly", priority: 0.8 },

  // Tools hub
  { path: "/islamic-tools", changeFrequency: "weekly", priority: 0.9 },

  // Tool pages (all 13)
  {
    path: "/islamic-tools/hajj-packing-checklist",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/umrah-packing-checklist",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/hajj-umrah-cost-estimator",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/zakat-calculator",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/99-names-of-allah",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/tasbih-counter",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/qibla-direction",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/noorani-qaida",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/prayer-times",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/mosque-finder",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/hijri-date-converter",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/ramadan-counter",
    changeFrequency: "monthly",
    priority: 0.8,
  },
  {
    path: "/islamic-tools/inheritance-calculator",
    changeFrequency: "monthly",
    priority: 0.8,
  },

  // Company and legal pages
  { path: "/about-us", changeFrequency: "monthly", priority: 0.5 },
  { path: "/contact-us", changeFrequency: "monthly", priority: 0.5 },
  { path: "/privacy-policy", changeFrequency: "yearly", priority: 0.3 },
  // "&" is written as %26 so the sitemap XML stays valid
  { path: "/terms-%26-conditions", changeFrequency: "yearly", priority: 0.3 },
]

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date()

  const staticRoutes: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${BASE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))

  try {
    const publishedPosts = await db
      .select({
        slug: posts.slug,
        updatedAt: posts.updatedAt,
        publishedAt: posts.publishedAt,
      })
      .from(posts)
      .where(eq(posts.status, "published"))
      .orderBy(desc(posts.publishedAt))

    const postRoutes: MetadataRoute.Sitemap = publishedPosts
      .filter((post) => Boolean(post.slug && post.slug.trim()))
      .map((post) => {
        const dateSource = post.updatedAt || post.publishedAt
        const parsedDate = dateSource ? new Date(dateSource) : now
        const lastModified = Number.isNaN(parsedDate.getTime())
          ? now
          : parsedDate

        return {
          url: `${BASE_URL}/blog/${post.slug.trim()}`,
          lastModified,
          changeFrequency: "weekly" as const,
          priority: 0.7,
        }
      })

    return [...staticRoutes, ...postRoutes]
  } catch {
    return staticRoutes
  }
}