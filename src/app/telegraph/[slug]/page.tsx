import type { Metadata } from "next";
import { postsBySection, getPost } from "@/lib/posts";
import { PostPage } from "@/components/site/post-page";

export function generateStaticParams() {
  return postsBySection("telegraph").map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost("telegraph", slug);
  return {
    title: post ? `${post.title} — Слово и эпоха` : "Материал — Слово и эпоха",
    description: post?.excerpt,
  };
}

export default async function TelegraphPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PostPage section="telegraph" slug={slug} />;
}
