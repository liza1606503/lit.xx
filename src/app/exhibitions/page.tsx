import Link from "next/link";
import Image from "next/image";
import { newsArchive } from "@/lib/news-archive";
import { newsArchive2 } from "@/lib/news-archive-2";
import { photoSchools } from "@/lib/news-photos";
import { posts } from "@/lib/posts";
import { SchoolsPhotoAccordion } from "@/components/site/schools-photo-accordion";
import {
  IconNewspaper,
  IconImage,
  IconArrowRight,
} from "@/components/site/sharp-icons";

export const metadata = {
  title: "Новости — Слово и эпоха",
};

// basePath github.io/lit.xx/ для обложек (next/image его не подставляет).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function NewsPage() {
  const freshPosts = posts.slice(0, 3);

  return (
    <div>
      {/* Заголовок */}
      <section className="border-b-2 border-primary bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
          <div className="flex items-center gap-2">
            <IconNewspaper size={20} className="text-primary" />
            <span className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              Новости
            </span>
          </div>
          <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
            Анонсы и пост-релизы
          </h1>
        </div>
      </section>

      {/* Новые публикации */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
          <div className="mb-6 flex items-center gap-2">
            <IconNewspaper size={18} className="text-primary" />
            <h2 className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              Новые публикации
            </h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {freshPosts.map((post) => (
              <Link
                key={post.slug}
                href={`/${post.section}/${post.slug}`}
                prefetch={false}
                draggable={false}
                className="group flex flex-col border border-border bg-card transition-all hover:border-primary hover:shadow-sharp-sm"
              >
                {post.cover ? (
                  <div className="relative h-40 w-full overflow-hidden border-b border-border bg-secondary">
                    <Image
                      src={`${basePath}${post.cover}`}
                      alt=""
                      width={800}
                      height={450}
                      draggable={false}
                      className="h-full w-full select-none object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                ) : null}
                <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
                  <span className="tag-stamp tag-stamp-filled">
                    Новая публикация
                  </span>
                  <span className="font-mono text-[10px] text-muted-foreground">
                    {post.date}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h3 className="font-display text-lg leading-snug text-foreground">
                    {post.title}
                  </h3>
                  <p className="font-serif text-sm leading-relaxed text-foreground/80">
                    {post.excerpt}
                  </p>
                  <div className="mt-auto flex items-center gap-1.5 border-t border-border pt-3 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
                    Читать
                    <IconArrowRight
                      size={12}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Архив: пост-релизы прошедших выставок (друг за другом) */}
      <div dangerouslySetInnerHTML={{ __html: newsArchive }} />
      <div dangerouslySetInnerHTML={{ __html: newsArchive2 }} />

      {/* Фото: школы на выставках — раскрывающиеся галереи */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
          <div className="mb-6 flex items-center gap-2">
            <IconImage size={18} className="text-primary" />
            <h2 className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              Фото
            </h2>
          </div>
          <SchoolsPhotoAccordion schools={photoSchools} />
        </div>
      </section>
    </div>
  );
}
