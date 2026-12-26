import Link from "next/link";
import Image from "next/image";
import type { Post } from "@/lib/posts";
import { IconChevronRight, IconCalendar } from "@/components/site/sharp-icons";

const typeLabel: Record<Post["type"], string> = {
  post: "Пост-факт",
  podcast: "Подкаст",
  article: "Статья",
};

// Проект живёт на github.io/lit.xx/ — next/image (unoptimized) сам basePath
// к src не добавляет, поэтому префиксуем обложки вручную.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function PostCard({ post, className }: { post: Post; className?: string }) {
  return (
    <Link
      href={`/${post.section}/${post.slug}`}
      prefetch={false}
      draggable={false}
      className={
        "group flex h-full flex-col border border-border bg-card transition-all hover:border-primary hover:shadow-sharp-sm " +
        (className ?? "")
      }
    >
      {post.cover ? (
        <div className="relative h-44 w-full overflow-hidden border-b border-border bg-secondary">
          <Image
            src={`${basePath}${post.cover}`}
            alt=""
            width={800}
            height={450}
            draggable={false}
            className="h-full w-full select-none object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      ) : (
        <div className="flex h-20 items-center border-b border-border bg-secondary/40 px-4">
          <span className="tag-stamp tag-stamp-filled">{typeLabel[post.type]}</span>
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex flex-wrap items-center gap-2 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-primary">
          <span>{post.tag || typeLabel[post.type]}</span>
          <span className="text-border">·</span>
          <span className="text-muted-foreground">{post.readTime} мин</span>
        </div>
        <h3 className="font-display text-xl leading-snug text-foreground">
          {post.title}
        </h3>
        <p className="font-serif text-sm leading-relaxed text-foreground/80">
          {post.excerpt}
        </p>
        <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
          <span className="flex items-center gap-1.5 font-sans-ui text-xs text-muted-foreground">
            <IconCalendar size={12} />
            {post.date}
          </span>
          <span className="flex items-center gap-1 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
            Открыть
            <IconChevronRight
              size={12}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}
