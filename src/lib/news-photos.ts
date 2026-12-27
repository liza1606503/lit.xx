// Фотоотчёты школ — гостей выставок. Источник: Google Doc «Раздел фото»,
// названия школ — как в документе. Изображения в public/images/news/foto/.
// Раздел «Фото» внизу вкладки «Новости»: аккордеон по школам,
// date — день проведения выставки в этой школе.

export interface PhotoSchool {
  id: string;
  name: string;
  date: string;
  gallery: string[];
}

const G = (slug: string, n: number): string[] =>
  Array.from(
    { length: n },
    (_, i) => `/images/news/foto/${slug}/image${String(i + 1).padStart(2, "0")}.jpg`,
  );

export const photoSchools: PhotoSchool[] = [
  {
    id: "yaroslavskiy-kolledzh-kultury",
    name: "Ярославский колледж культуры",
    date: "14 декабря",
    gallery: G("yaroslavskiy-kolledzh-kultury", 4),
  },
  {
    id: "ok-flagman",
    name: "Школы Образовательного комплекса «Флагман» (10, 21, 43)",
    date: "21 декабря",
    gallery: G("ok-flagman", 8),
  },
  {
    id: "gimnaziya-8-marasinovoy",
    name: "Центр образования «Гимназия № 8 им. Л.М. Марасиновой»",
    date: "7 декабря",
    gallery: G("gimnaziya-8-marasinovoy", 5),
  },
  {
    id: "centr-17-gerasimova",
    name: "Центр образования № 17 им. А. А. Герасимова",
    date: "7 декабря",
    gallery: G("centr-17-gerasimova", 4),
  },
];
