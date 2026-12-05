import Link from "next/link";
import { postsBySection } from "@/lib/posts";
import {
  IconHeadphones,
  IconPlay,
  IconCalendar,
  IconChevronRight,
} from "@/components/site/sharp-icons";

export const metadata = {
  title: "В тексте — Слово и эпоха",
};

export default function TextPage() {
  const posts = postsBySection("text");

  return (
    <div>
      {/* Заголовок раздела */}
      <section className="border-b-2 border-primary bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
          <div className="flex items-center gap-3">
            <IconHeadphones size={28} className="text-primary" />
            <h1 className="font-display text-5xl text-foreground md:text-6xl">
              В тексте
            </h1>
          </div>
          <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-foreground/70">
            Видеоподкаст по ключевому тексту или автору 1940–1970-х: разбор
            произведения, контекст эпохи, архивные записи. Смотрите на сайте или
            открывайте на RuTube.
          </p>
        </div>
      </section>

      {/* Опубликованные подкасты */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
          <div className="mb-6">
            <span className="tag-stamp tag-stamp-filled">
              Опубликованные подкасты · {posts.length}
            </span>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <Link
                key={post.slug}
                href={`/text/${post.slug}`}
                className="group block h-full"
              >
                <article className="flex h-full flex-col border border-border bg-card transition-all hover:border-primary hover:shadow-sharp-sm">
                  <div className="relative aspect-video overflow-hidden border-b border-border bg-foreground">
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-14 w-14 items-center justify-center border-2 border-background/80 text-background transition-transform group-hover:scale-110">
                        <IconPlay size={26} />
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                    <span className="inline-flex items-center gap-1.5 border border-primary px-2 py-0.5 font-sans-ui text-[10px] font-bold uppercase tracking-widest text-primary">
                      <IconHeadphones size={12} />
                      Подкаст
                    </span>
                    <span className="font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
                      Видео · RuTube
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col gap-2 p-5">
                    <h3 className="font-display text-xl leading-snug text-foreground">
                      {post.title}
                    </h3>
                    <p className="line-clamp-3 font-serif text-sm leading-relaxed text-foreground/80">
                      {post.excerpt}
                    </p>
                    <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
                      <span className="flex items-center gap-1.5 font-sans-ui text-xs text-muted-foreground">
                        <IconCalendar size={12} />
                        {post.date}
                      </span>
                      <span className="flex items-center gap-1 font-sans-ui text-xs font-medium text-primary">
                        Смотреть
                        <IconChevronRight
                          size={12}
                          className="transition-transform group-hover:translate-x-0.5"
                        />
                      </span>
                    </div>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
