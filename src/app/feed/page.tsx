import Link from "next/link";
import Image from "next/image";
import { exhibitionReports } from "@/lib/content";
import { posts } from "@/lib/posts";
import { IconFeed, IconArrowRight } from "@/components/site/sharp-icons";

export const metadata = {
  title: "Лента — Слово и эпоха",
};

const typeBadge: Record<string, string> = {
  post: "В контексте",
  podcast: "В тексте",
  article: "В телеграфе",
  "exhibition-report": "Новости",
};

// basePath github.io/lit.xx/ для обложек (next/image его не подставляет).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function FeedPage() {
  // Общая лента — посты подряд, без деления по разделам.
  // У каждого поста тег раздела.
  const items = [
    ...posts.map((p) => ({
      id: p.slug,
      type: p.type,
      title: p.title,
      excerpt: p.excerpt,
      cover: p.cover,
      href: `/${p.section}/${p.slug}`,
    })),
    ...exhibitionReports.map((r) => ({
      id: r.id,
      type: r.type,
      title: r.title,
      excerpt: r.excerpt,
      cover: "",
      href: `/exhibitions#${r.exhibitionId}`,
    })),
  ];

  return (
    <div>
      {/* Заголовок страницы */}
      <section className="border-b-2 border-primary bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
          <div className="flex items-center gap-2">
            <IconFeed size={20} className="text-primary" />
            <span className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              Лента
            </span>
          </div>
          <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
            Свежие материалы
          </h1>
        </div>
      </section>

      {/* Список материалов */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
          <div className="grid gap-5 md:grid-cols-2">
            {items.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                draggable={false}
                className="group flex flex-col border border-border bg-card transition-all hover:border-primary hover:shadow-sharp-sm"
              >
                {item.cover ? (
                  <div className="relative h-44 w-full overflow-hidden border-b border-border bg-secondary">
                    <Image
                      src={`${basePath}${item.cover}`}
                      alt=""
                      width={800}
                      height={450}
                      draggable={false}
                      className="h-full w-full select-none object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                ) : null}
                <div className="border-b border-border px-4 py-2.5">
                  <span className="tag-stamp tag-stamp-filled">
                    {typeBadge[item.type]}
                  </span>
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h3 className="font-display text-xl leading-snug text-foreground">
                    {item.title}
                  </h3>
                  <p className="font-serif text-sm leading-relaxed text-foreground/80">
                    {item.excerpt}
                  </p>
                  <div className="mt-auto flex items-center gap-1.5 border-t border-border pt-3 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
                    Открыть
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
    </div>
  );
}
