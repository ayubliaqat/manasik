
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { ArrowLeft } from "lucide-react"
import { getPostForPreview } from "@/app/admin/blog/actions"

export default async function BlogPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const post = await getPostForPreview(id)

  if (!post) {
    notFound()
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link
          href="/admin/blog"
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-teal transition-colors hover:text-emerald"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Posts
        </Link>

        <span className="rounded-full bg-soft-beige px-3 py-1 text-xs font-semibold capitalize text-muted-teal">
          {post.status}
        </span>
      </div>

      <article className="overflow-hidden rounded-2xl border border-emerald/10 bg-white shadow-sm">
        {post.featuredImage && (
          <div className="relative aspect-[16/7] w-full overflow-hidden bg-soft-beige">
            <Image
              src={post.featuredImage}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 1024px"
              className="object-cover"
            />
          </div>
        )}

        <div className="px-6 py-10 sm:px-10 sm:py-14">
          <h1 className="mb-6 text-3xl font-bold leading-tight text-charcoal sm:text-5xl">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="mb-8 text-lg leading-relaxed text-muted-teal">
              {post.excerpt}
            </p>
          )}

          <div
            className="prose prose-lg max-w-none
              prose-headings:text-charcoal
              prose-p:text-muted-teal
              prose-a:text-emerald
              prose-strong:text-charcoal
              prose-img:rounded-xl
              prose-table:block
              prose-table:max-w-full
              prose-table:overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: post.content }}
          />
        </div>
      </article>
    </div>
  )
}
