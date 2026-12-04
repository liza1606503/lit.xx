import type { Metadata } from "next";
import { postsBySection, getPost } from "@/lib/posts";
import { PostPage } from "@/components/site/post-page";

export function generateStaticParams() {
  return postsBySection("context").map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost("context", slug);
  return {
    title: post ? `${post.title} — Слово и эпоха` : "Материал — Слово и эпоха",
    description: post?.excerpt,
  };
}

export default async function ContextPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PostPage section="context" slug={slug} />;
}
