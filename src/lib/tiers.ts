// Лестница уровней по баллам. Пороги калиброваны под объём контента
// (3 демо-материала × 3 вопроса = до 9 баллов; с появлением новых материалов
// планка растёт). Уровни тематически привязаны к эпохе 1940–1970-х.

export interface Tier {
  min: number;
  name: string;
  note: string;
}

export const TIERS: Tier[] = [
  { min: 0, name: "Новичок", note: "Сделайте первый шаг — пройдите микро-тест после любого материала." },
  { min: 3, name: "Чтец", note: "Вы начали разбираться в контексте эпохи." },
  { min: 6, name: "Эстрадный голос", note: "Уверенно ориентируетесь в оттепели." },
  { min: 9, name: "Тихий лирик", note: "Глубокое знание материала." },
  { min: 12, name: "Самиздатчик", note: "Знаете и неофициальную литературу." },
  { min: 18, name: "Литературовед", note: "Высший пилотаж — эпоха ваша." },
];

export function tierFor(points: number): Tier {
  let current = TIERS[0];
  for (const t of TIERS) if (points >= t.min) current = t;
  return current;
}

export function nextTier(points: number): Tier | null {
  return TIERS.find((t) => t.min > points) ?? null;
}
