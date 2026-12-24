# Vanta-Aether

**Vanta-Aether** — обсидиановый браузер на движке **Chromium (Electron)** со встроенным **анти-SEO поисковиком**, изолированными орбитами приватности и пространственным графом вкладок.

> *Vanta — абсолютная тишина и фокус. Aether — чистый свет, связи и скорость.*

---

## Что внутри

- **Движок Chromium (Electron)** — полноценная десктопная оболочка без рамок (`frame: false` на Windows/Linux, `hiddenInset` на macOS) с кастомной стеклянной панелью управления и нативным `<webview>`.
- **Орбиты приватности (изолированные контейнеры)**:
  - **Aether** (`persist:orbit-aether`) — основной спокойный контур.
  - **Work** (`persist:orbit-work`) — раздельные куки и логины для работы.
  - **Ghost** (`ghost-ephemeral`) — чисто в оперативной памяти: ноль записи истории на диск и кнопка **«Испарить Ghost»**.
- **Щит и радар трекеров (`aether://shield`)** — перехват сетевых запросов через `session.webRequest.onBeforeRequest`:
  - Блокировка рекламы, аналитики, фингерпринтинга, телеметрии и пикселей соцсетей.
  - Автоматическая очистка URL-меток (`utm_*`, `fbclid`, `gclid`, `yclid`, `mc_eid`, и др.).
  - Заголовки приватности `DNT: 1` и `Sec-GPC: 1`.
- **Поисковик Aether (`aether://search`)** — метапоиск + собственный движок ранжирования:
  - Параллельные источники: **DuckDuckGo**, **Wikipedia (RU/EN)**, **GitHub**, **Hacker News**, **OpenAlex** + встроенный **Aether Index** как мгновенный fallback.
  - **Анти-SEO фильтр** и прозрачная формула **Signal Score** (Релевантность, Доверие, Чистота, Свежесть, Глубина).
  - **Линзы**: `Всё`, `Глубина`, `Код`, `Факты`, `Анти-SEO` (работают и через омнибокс: `!code`, `!deep`, `!fact`, `!clean`).
  - **Синтез Aether** — краткая выжимка с цитатами из реальных найденных источников.
  - 3 режима выдачи: **Список**, **Орбитальный граф знаний**, **Таблица сравнения**.
- **Пространственный граф орбит (`aether://graph`)** — перетаскиваемые узлы орбит, вкладок и закладок вместо тесной полосы вкладок.
- **Два экрана (`Ctrl+\`)**, **Режим чтения**, **Command Palette (`Ctrl+K`)**, **4 эфирные темы** (`Glacier`, `Nebula`, `Solar`, `Emerald`), **RU / EN**.

---

## Как скачать готовое приложение через GitHub Actions

Репозиторий уже настроен с автосборкой `.github/workflows/build.yml`:

1. Запушь изменения в ветку `main` (или открой вкладку **Actions** → **Build Vanta-Aether** → нажми **Run workflow**).
2. Подожди, пока зелёной галочкой завершатся джобы:
   - **Windows** → `Vanta-Aether-Windows` (`.exe` установщик NSIS + Portable)
   - **macOS** → `Vanta-Aether-macOS` (`.dmg` + `.zip` для arm64 и x64)
   - **Linux** → `Vanta-Aether-Linux` (`.AppImage` + `.deb`)
   - **Android** → `Vanta-Aether-Android-APK` (`Vanta-Aether-android.apk` на базе Capacitor)
3. Скачай нужный архив из раздела **Artifacts** внизу страницы запуска.
   - На Android можно сразу установить `.apk` (разрешив установку из неизвестных источников).
   - На iPhone и любом мобильном браузере работает **PWA-версия** с адаптивной нижней навигацией и выдвижной панелью орбит («Поделиться» → «На экран „Домой“»).
4. Если запушить тег версии (например, `git tag v0.1.0 && git push origin v0.1.0`), GitHub автоматически создаст **Release** со всеми готовыми установщиками!

---

## Локальный запуск для разработки

```bash
npm install

# Веб-превью (быстрый запуск UI + API поиска)
npm run dev

# Полноценный десктоп-браузер на Chromium / Electron
npm run dev:electron

# Проверки и тесты
npm run typecheck
npm test
npm run build
```

## Структура проекта

```text
├── .github/workflows/build.yml   # Автосборка Windows / macOS / Linux
├── build/icon.png                # Иконка приложения Vanta-Aether
├── electron/
│   ├── main.ts                   # Chromium shell, орбиты, щит webRequest, IPC
│   ├── preload.ts                # Типизированный мост window.vantaAPI
│   └── vault.ts                  # Локальное хранилище закладок, истории и настроек
├── src/
│   ├── core/                     # Общее ядро (поисковик, анти-SEO ранжирование, щит)
│   ├── components/               # UI-оболочка (Orbit Rail, Omnibox, Command Palette)
│   ├── components/pages/         # Внутренние страницы aether://
│   ├── hooks/useVantaStore.ts    # Состояние браузера (Electron + Web Preview)
│   └── i18n.ts                   # Локализация RU / EN
└── tests/core.test.ts            # Тесты анти-SEO ранжирования и блокатора
```
