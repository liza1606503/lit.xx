"use client";

import { useState } from "react";
import type { PhotoSchool } from "@/lib/news-photos";
import { IconArrowDown } from "@/components/site/sharp-icons";

// basePath github.io/lit.xx/ для прямых ссылок на полноразмерные фото.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/**
 * Раздел «Фото» на вкладке «Новости»: школы-гости выставок.
 * Название школы — раскрывающаяся вкладка; фото рендерятся только после
 * раскрытия (поэтому грузятся гарантированно, без lazy-особенностей details).
 */
export function SchoolsPhotoAccordion({
  schools,
}: {
  schools: PhotoSchool[];
}) {
  const [openIds, setOpenIds] = useState<Record<string, boolean>>({});

  const toggle = (id: string) =>
    setOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="grid gap-4">
      {schools.map((school) => {
        const open = !!openIds[school.id];
        return (
          <article key={school.id} id={school.id} className="border border-border bg-card">
            <button
              type="button"
              onClick={() => toggle(school.id)}
              aria-expanded={open}
              className="flex w-full cursor-pointer select-none items-center justify-between gap-3 border-b-2 border-primary bg-primary/5 px-6 py-5 text-left transition-colors hover:bg-primary/10 md:px-8 md:py-6"
            >
              <span className="min-w-0">
                <span className="block font-display text-2xl leading-snug text-foreground md:text-3xl">
                  {school.name}
                </span>
                <span className="mt-1 block font-sans-ui text-xs uppercase tracking-widest text-muted-foreground">
                  {school.date} · {school.gallery.length} фото
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <IconArrowDown
                  size={16}
                  className={`text-primary transition-transform ${open ? "rotate-180" : ""}`}
                />
              </span>
            </button>
            {open && (
              <div className="p-6 md:p-8">
                <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                  {school.gallery.map((src, i) => (
                    <a
                      key={src}
                      href={`${basePath}${src}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block overflow-hidden border border-border bg-card transition-colors hover:border-primary"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`${basePath}${src}`}
                        alt={`${school.name} — фото ${i + 1}`}
                        className="h-44 w-full object-cover transition-transform duration-300 hover:scale-[1.03] md:h-52"
                      />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
