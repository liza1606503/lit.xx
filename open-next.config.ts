import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Конфиг OpenNext для Cloudflare Workers.
// R2-инкрементальный кеш не подключаем (бесплатный план, отдельный bucket не нужен):
// статические страницы раздаются из .open-next/assets, динамические маршруты
// пересчитываются при каждом запросе — для этой образовательной платформы приемлемо.
export default defineCloudflareConfig({});
