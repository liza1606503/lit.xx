import { sections, type SectionInfo } from "@/lib/content";
import { postsBySection } from "@/lib/posts";
import { PostCard } from "@/components/site/post-card";
import { IconContext, IconText, IconTelegraph } from "@/components/site/sharp-icons";

const sectionIcons = {
  context: IconContext,
  text: IconText,
  telegraph: IconTelegraph,
};

interface SectionPageProps {
  sectionId: SectionInfo["id"];
}

export function SectionPage({ sectionId }: SectionPageProps) {
  const section = sections.find((s) => s.id === sectionId)!;
  const Icon = sectionIcons[section.iconName];
  const posts = postsBySection(sectionId);

  return (
    <div>
      {/* Заголовок раздела */}
      <section className="border-b-2 border-primary bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-10 md:px-6 md:py-14">
          <div className="flex items-center gap-2">
            <Icon size={20} className="text-primary" />
            <span className="font-sans-ui text-xs font-bold uppercase tracking-widest text-primary">
              {section.tab}
            </span>
          </div>
          <h1 className="mt-3 font-display text-5xl text-foreground md:text-6xl">
            {section.tagline}
          </h1>
          <p className="mt-4 max-w-2xl font-serif text-base leading-relaxed text-foreground/80">
            {section.description}
          </p>
        </div>
      </section>

      {/* Материалы раздела */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-7xl px-4 py-12 md:px-6 md:py-16">
          <div className="mb-6 flex items-center justify-between border-b border-border pb-3">
            <span className="tag-stamp tag-stamp-filled">
              Опубликовано · {posts.length}
            </span>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <PostCard key={post.slug} post={post} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
