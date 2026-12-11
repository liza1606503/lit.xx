import Link from "next/link";
import { platformInfo } from "@/lib/content";
import { latestPosts } from "@/lib/posts";
import { PostCard } from "@/components/site/post-card";
import {
  IconContext,
  IconText,
  IconTelegraph,
  IconFeed,
  IconNewspaper,
  IconTrophy,
  IconArrowRight,
  IconSparkle,
} from "@/components/site/sharp-icons";

const sectionLinks = [
  { href: "/feed", label: "Лента", Icon: IconFeed },
  { href: "/context", label: "В контексте", Icon: IconContext },
  { href: "/text", label: "В тексте", Icon: IconText },
  { href: "/telegraph", label: "В телеграфе", Icon: IconTelegraph },
  { href: "/exhibitions", label: "Новости", Icon: IconNewspaper },
];

const typeBadge: Record<string, string> = {
  post: "В контексте",
  podcast: "В тексте",
  article: "В телеграфе",
  "exhibition-report": "Новости",
};

const authorsLinks = [
  {
    href: "https://www.uniyar.ac.ru/",
    label: "Сайт университета",
    caption: "uniyar.ac.ru →",
  },
  {
    href: "https://vk.ru/ysu_fli",
    label: "Факультет филологии, иностранных языков и международной коммуникации",
    caption: "ВКонтакте →",
  },
  {
    href: "https://abitur.yarsu.ru/philology",
    label: "Направление «Прикладная филология и искусственный интеллект»",
    caption: "abitur.yarsu.ru →",
  },
];

const authors = [
  "Акимова Тоня",
  "Коричева Даша",
  "Мишина Илона",
  "Соловьева Катя",
  "Столярчук Лиза",
];

export default function HomePage() {
  return (
    <div className="flex flex-col">
      {/* Hero с правым сайдбаром — ссылки на разделы */}
      <section className="paper-texture relative overflow-hidden border-b-2 border-primary">
        <div className="pointer-events-none absolute -right-12 top-8 select-none font-display text-[220px] leading-[0.85] text-primary/[0.06] md:text-[320px]">
          1940
          <br />
          <span className="ml-16">— 70</span>
        </div>

        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-14 md:grid-cols-12 md:px-6 md:py-20">
          {/* Левая колонка — заголовок */}
          <div className="md:col-span-7">
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <span className="tag-stamp tag-stamp-filled">
                Образовательная платформа
              </span>
              <span className="tag-stamp">Литература · XX век</span>
            </div>

            <h1 className="font-display text-6xl leading-[0.95] text-foreground md:text-8xl">
              Слово
              <br />
              <span className="text-primary">и эпоха</span>
            </h1>

            <p className="mt-6 max-w-xl font-serif text-lg leading-relaxed text-foreground/85 md:text-xl">
              {platformInfo.tagline}
            </p>
          </div>

          {/* Правая колонка — ссылки на разделы */}
          <div className="md:col-span-5">
            <div className="border-2 border-primary bg-card p-5">
              <div className="mb-4 flex items-center gap-2 border-b border-border pb-3">
                <IconSparkle size={16} className="text-primary" />
                <span className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
                  Разделы
                </span>
              </div>
              <nav className="grid gap-1">
                {sectionLinks.map(({ href, label, Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    className="group flex items-center justify-between border-l-2 border-primary pl-3 py-2.5 transition-colors hover:bg-secondary/40"
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon size={16} className="text-primary" />
                      <span className="font-display text-lg text-foreground">
                        {label}
                      </span>
                    </span>
                    <IconArrowRight
                      size={14}
                      className="text-primary/60 transition-transform group-hover:translate-x-0.5"
                    />
                  </Link>
                ))}
              </nav>

              {/* Рейтинг — отдельно, без акцента */}
              <Link
                href="/leaderboard"
                className="group mt-3 flex items-center justify-between border-t border-border pl-3 pt-3 text-muted-foreground transition-colors hover:text-primary"
              >
                <span className="flex items-center gap-2.5">
                  <IconTrophy size={14} />
                  <span className="font-sans-ui text-xs font-medium uppercase tracking-widest">
                    Рейтинг
                  </span>
                </span>
                <IconArrowRight
                  size={12}
                  className="opacity-50 transition-transform group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Авторы проекта — блок под шапкой */}
      <section className="border-b border-border bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <span className="tag-stamp">Авторы проекта</span>
              <h2 className="mt-3 font-display text-3xl leading-tight text-foreground md:text-4xl">
                Студентки «Прикладной филологии» ЯрГУ
              </h2>
              <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-foreground/85">
                Платформу делают студентки выпускного курса бакалавриата,
                обучающиеся по программе{" "}
                <span className="font-bold">«Прикладная филология»</span> в{" "}
                <a
                  href="https://www.uniyar.ac.ru/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-primary underline underline-offset-2 hover:opacity-70"
                >
                  Ярославском государственном университете им. П. Г. Демидова
                </a>
                . Проект стал частью учебно-исследовательской работы на кафедре
                русского языка, литературы и прикладной филологии.
              </p>
              <div className="mt-5 grid gap-2">
                {authorsLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex items-center justify-between border-l-2 border-primary bg-card px-3 py-2.5 font-sans-ui text-sm transition-colors hover:bg-secondary/60"
                  >
                    <span className="text-foreground">{link.label}</span>
                    <span className="shrink-0 pl-3 text-primary">
                      {link.caption}
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div className="md:col-span-5">
              <div className="border-2 border-primary bg-card p-5">
                <div className="mb-3 border-b border-border pb-2 font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
                  Команда авторов
                </div>
                <ul className="grid gap-1.5 font-serif text-sm text-foreground">
                  {authors.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
                <div className="mt-4 border-t border-border pt-3">
                  <div className="font-sans-ui text-[10px] uppercase tracking-widest text-muted-foreground">
                    Руководитель проекта
                  </div>
                  <div className="mt-1 font-serif text-sm font-bold text-foreground">
                    Карпов Денис Львович
                  </div>
                  <div className="font-serif text-xs text-muted-foreground">
                    литературовед, кандидат филологических наук, доцент кафедры
                    русского языка, литературы и прикладной филологии
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Превью ленты — общая, без деления по разделам */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-14 md:px-6 md:py-20">
          <div className="mb-8 flex items-end justify-between border-b border-border pb-4">
            <div>
              <span className="tag-stamp">Лента</span>
              <h2 className="mt-2 font-display text-4xl text-foreground md:text-5xl">
                Свежие материалы
              </h2>
            </div>
            <Link
              href="/feed"
              className="hidden items-center gap-1.5 border-b-2 border-primary font-sans-ui text-sm font-bold uppercase tracking-widest text-primary hover:opacity-70 sm:flex"
            >
              Вся лента
              <IconArrowRight size={14} />
            </Link>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {latestPosts(4).map((post) => (
              <PostCard key={post.slug} post={post} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
