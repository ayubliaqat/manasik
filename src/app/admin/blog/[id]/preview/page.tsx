import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { getPostForPreview } from "@/app/admin/blog/actions"
import { PostPreviewView } from "@/app/admin/blog/PostPreviewView"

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

      <PostPreviewView
        title={post.title}
        excerpt={post.excerpt}
        featuredImage={post.featuredImage}
        content={post.content}
      />
    </div>
  )
}