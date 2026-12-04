import Link from "next/link";
import { notFound } from "next/navigation";
import { getPost, type PostSection } from "@/lib/posts";
import { MicroQuiz } from "@/components/site/micro-quiz";
import {
  IconChevronRight,
  IconArrowRight,
  IconCalendar,
} from "@/components/site/sharp-icons";

const sectionLabel: Record<PostSection, string> = {
  context: "В контексте",
  text: "В тексте",
  telegraph: "В телеграфе",
};

const typeLabel = {
  post: "Пост",
  podcast: "Подкаст",
  article: "Статья",
} as const;

export function PostPage({ section, slug }: { section: PostSection; slug: string }) {
  const post = getPost(section, slug);
  if (!post) notFound();

  return (
    <article>
      {/* Хлебные крошки */}
      <div className="border-b border-border bg-secondary/30">
        <div className="mx-auto flex max-w-3xl items-center gap-1 px-4 py-3 font-sans-ui text-xs text-muted-foreground md:px-6">
          <Link href="/" className="hover:text-primary">
            Главная
          </Link>
          <IconChevronRight size={12} />
          <Link href={`/${section}`} className="hover:text-primary">
            {sectionLabel[section]}
          </Link>
          <IconChevronRight size={12} />
          <span className="line-clamp-1 text-foreground">{post.tag}</span>
        </div>
      </div>

      {/* Заголовок */}
      <header className="border-b border-border">
        <div className="mx-auto max-w-3xl px-4 py-10 md:px-6 md:py-14">
          <span className="flex w-fit items-center gap-1.5 border border-primary px-2 py-1 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-primary">
            {typeLabel[post.type]}
          </span>
          <h1 className="mt-4 font-display text-3xl leading-tight text-foreground md:text-[2.75rem]">
            {post.title}
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 font-sans-ui text-xs text-muted-foreground">
            {post.tag && (
              <>
                <span className="font-bold text-foreground/80">{post.tag}</span>
                <span className="text-border">·</span>
              </>
            )}
            <span>{post.readTime} мин</span>
            {post.date && (
              <>
                <span className="text-border">·</span>
                <span className="flex items-center gap-1.5">
                  <IconCalendar size={12} />
                  {post.date}
                </span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Текст материала */}
      <div className="mx-auto max-w-3xl px-4 py-10 md:px-6 md:py-14">
        <div
          className="flex flex-col gap-5"
          dangerouslySetInnerHTML={{ __html: post.content }}
        />

        <MicroQuiz
          contentId={post.slug}
          contentType={post.type}
          contentTitle={post.title}
        />

        <div className="mt-12 border-t border-border pt-6">
          <Link
            href={`/${section}`}
            className="flex items-center gap-2 font-sans-ui text-sm font-bold uppercase tracking-widest text-primary hover:opacity-70"
          >
            <IconArrowRight size={14} className="rotate-180" />
            Все посты раздела
          </Link>
        </div>
      </div>
    </article>
  );
}
