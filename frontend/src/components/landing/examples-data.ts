// Sample people for the landing page. They go through the real ProfileView, so every
// example uses only blocks and themes that a new account gets.
import type { ProfileViewData } from "@/components/profile-view";
import type { ThemeName } from "@/lib/themes";

export type Example = {
  key: string;
  /** Short role for the caption */
  role: string;
  /** Who this layout suits, shown under the phone */
  caption: string;
  profile: ProfileViewData;
};

function svgUri(svg: string) {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Gradient avatar with initials, so the examples need no photo files */
function avatar(initials: string, from: string, to: string) {
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="96" height="96" fill="url(#g)"/><text x="48" y="60" font-family="system-ui,sans-serif" font-size="34" font-weight="600" fill="#fff" text-anchor="middle">${initials}</text></svg>`,
  );
}

/** Abstract cover for a project card */
function cover(bg: string, a: string, b: string) {
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${bg}"/><circle cx="90" cy="120" r="80" fill="${a}"/><rect x="170" y="30" width="110" height="110" rx="24" fill="${b}"/></svg>`,
  );
}

let nextId = 1;
const id = () => nextId++;

function profile(
  theme: ThemeName,
  data: Pick<ProfileViewData, "username" | "blocks"> & Partial<ProfileViewData>,
): ProfileViewData {
  return {
    avatar: null,
    links: [],
    projects: [],
    skills: [],
    experience: [],
    education: [],
    languages: [],
    services: [],
    github: null,
    reviews: [],
    review_stats: { count: 0, average: null },
    theme,
    ...data,
  };
}

const reviews = [
  { author_name: "Ольга", rating: 5, text: "Кожа после чистки как новая, всё бережно и без спешки. Записалась ещё." },
  { author_name: "Марина", rating: 5, text: "Подобрали домашний уход, через месяц результат видно." },
  { author_name: "Ирина", rating: 4, text: "Всё понравилось, только пришлось немного подождать." },
].map((r) => ({ ...r, id: id(), created_at: "2026-09-20T10:00:00Z" }));

export const EXAMPLES: Example[] = [
  {
    key: "specialist",
    role: "Косметолог",
    caption: "Мастеру и специалисту: прайс, работы, отзывы, адрес и запись",
    profile: profile("portfolio", {
      username: "anna_cosmo",
      display_name: "Анна Смирнова",
      profession: "Косметолог-эстетист",
      location: "Казань",
      bio: "9 лет практики. Чистки, пилинги и уход, который подходит именно вашей коже.",
      status: "Есть окна на этой неделе",
      telegram: "anna_cosmo",
      phone: "+79001234567",
      primary_action: "telegram",
      work_formats: ["office"],
      address: "Казань, ул. Баумана, 10",
      hours: [...Array(5).fill({ from: "10:00", to: "20:00" }), { from: "11:00", to: "17:00" }, null],
      avatar: avatar("АС", "#e9a07a", "#b4552d"),
      blocks: [
        { id: id(), type: "profile", config: {} },
        { id: id(), type: "services", config: { title: "" } },
        { id: id(), type: "reviews", config: { title: "" } },
        { id: id(), type: "location", config: { title: "" } },
        { id: id(), type: "contact", config: { title: "Записаться", text: "" } },
      ],
      services: [
        { title: "Консультация", price: 1000, price_type: "fixed", duration: 30 },
        { title: "Чистка лица", price: 3500, price_type: "fixed", duration: 90 },
        { title: "Пилинг", price: 2500, price_type: "from", duration: 60 },
      ].map((s, i) => ({ ...s, id: id(), order: i + 1, description: "", category: "" })) as ProfileViewData["services"],
      reviews,
      review_stats: { count: reviews.length, average: 4.7 },
    }),
  },
  {
    key: "developer",
    role: "Бэкенд-разработчик",
    caption: "Разработчику: стек, проекты со ссылками на GitHub и контакты",
    profile: profile("developer", {
      username: "damir",
      display_name: "Дамир Хасанов",
      profession: "Backend-разработчик, Go и Python",
      location: "Казань",
      bio: "Пишу платёжные сервисы в финтехе. По вечерам контрибьючу в open source и веду канал про Go.",
      contact_email: "damir@example.com",
      avatar: avatar("ДХ", "#1f8f5f", "#0f3d4a"),
      blocks: [
        { id: id(), type: "profile", config: {} },
        { id: id(), type: "links", config: { layout: "icons" } },
        { id: id(), type: "skills", config: { title: "Стек" } },
        { id: id(), type: "projects", config: { title: "Проекты", featured_only: false } },
        { id: id(), type: "github", config: { title: "GitHub" } },
        { id: id(), type: "contact", config: { title: "Связаться", text: "Открыт к предложениям по Go." } },
      ],
      links: [
        { id: id(), title: "GitHub", url: "https://github.com", icon: "github" },
        { id: id(), title: "Telegram", url: "https://t.me", icon: "telegram" },
        { id: id(), title: "LinkedIn", url: "https://linkedin.com", icon: "linkedin" },
        { id: id(), title: "Email", url: "mailto:damir@example.com", icon: "email" },
      ],
      skills: ["Go", "Python", "PostgreSQL", "Kafka", "gRPC", "Docker", "Kubernetes"],
      github: {
        login: "damir-kh",
        html_url: "https://github.com",
        public_repos: 34,
        followers: 128,
        total_stars: 412,
        languages: [
          { name: "Go", repos: 14 },
          { name: "Python", repos: 9 },
          { name: "Shell", repos: 4 },
        ],
      },
      projects: [
        {
          id: id(),
          order: 0,
          title: "ledgerd",
          description: "Сервис двойной записи для учёта платежей.",
          image: null,
          technologies: ["Go", "PostgreSQL"],
          github_url: "https://github.com",
          is_featured: true,
        },
        {
          id: id(),
          order: 1,
          title: "pg-slowlog-bot",
          description: "Telegram-бот, который присылает медленные запросы из pg_stat_statements.",
          image: null,
          technologies: ["Python", "aiogram"],
          github_url: "https://github.com",
        },
      ],
    }),
  },
  {
    key: "designer",
    role: "Продуктовый дизайнер",
    caption: "Дизайнеру: кейсы с обложками, Behance и Dribbble",
    profile: profile("portfolio", {
      username: "vera",
      display_name: "Вера Соколова",
      profession: "Продуктовый дизайнер",
      location: "Санкт-Петербург",
      bio: "Проектирую интерфейсы банковских приложений. Шесть лет в продукте, до этого занималась графическим дизайном.",
      contact_email: "vera@example.com",
      avatar: avatar("ВС", "#e07a4f", "#8a3b2a"),
      blocks: [
        { id: id(), type: "profile", config: {} },
        { id: id(), type: "projects", config: { title: "Кейсы", featured_only: false } },
        { id: id(), type: "links", config: { layout: "list" } },
        { id: id(), type: "contact", config: { title: "Обсудить проект", text: "Беру новые проекты с марта." } },
      ],
      links: [
        { id: id(), title: "Behance", url: "https://behance.net", icon: "behance" },
        { id: id(), title: "Dribbble", url: "https://dribbble.com", icon: "dribbble" },
        { id: id(), title: "Telegram", url: "https://t.me", icon: "telegram" },
      ],
      projects: [
        {
          id: id(),
          order: 0,
          title: "Онбординг в банке",
          description: "Путь до первой покупки сократился с девяти экранов до четырёх.",
          image: cover("#f3e3d3", "#e07a4f", "#2b2b2b"),
          technologies: ["Figma", "UX-исследования"],
          is_featured: true,
        },
        {
          id: id(),
          order: 1,
          title: "Дизайн-система Pulse",
          description: "120 компонентов в Figma и документация для разработчиков.",
          image: cover("#e3e8f3", "#4a5bd4", "#f2b84b"),
          technologies: ["Figma", "Storybook"],
        },
      ],
    }),
  },
  {
    key: "photographer",
    role: "Фотограф",
    caption: "Фотографу: крупные кнопки для записи, соцсети и прайс",
    profile: profile("creative", {
      username: "nika",
      display_name: "Ника Орлова",
      profession: "Фотограф",
      location: "Сочи",
      bio: "Снимаю свадьбы и путешествия, на плёнку и на цифру.",
      contact_email: "nika@example.com",
      avatar: avatar("НО", "#ffb36b", "#d9468f"),
      blocks: [
        { id: id(), type: "profile", config: {} },
        { id: id(), type: "links", config: { layout: "list" } },
        { id: id(), type: "contact", config: { title: "Свободные даты", text: "Летние выходные расходятся к апрелю." } },
      ],
      links: [
        { id: id(), title: "Записаться на съёмку", url: "https://t.me", icon: "telegram" },
        { id: id(), title: "Портфолио в Instagram", url: "https://instagram.com", icon: "instagram" },
        { id: id(), title: "Влог со съёмок", url: "https://youtube.com", icon: "youtube" },
        { id: id(), title: "Прайс на 2026 год", url: "https://example.com", icon: "website" },
      ],
    }),
  },
  {
    key: "student",
    role: "Студент",
    caption: "Студенту: учёба, первая стажировка и языки",
    profile: profile("dark", {
      username: "artem",
      display_name: "Артём Белов",
      profession: "Ищу стажировку в аналитике данных",
      location: "Москва",
      bio: "Учусь на третьем курсе ВШЭ. Летом работал стажёром-аналитиком в маркетплейсе.",
      contact_email: "artem@example.com",
      avatar: avatar("АБ", "#5b6cff", "#1b1c22"),
      blocks: [
        { id: id(), type: "profile", config: {} },
        { id: id(), type: "links", config: { layout: "icons" } },
        { id: id(), type: "experience", config: { title: "Опыт" } },
        { id: id(), type: "education", config: { title: "Образование" } },
        { id: id(), type: "skills", config: { title: "Навыки" } },
        { id: id(), type: "languages", config: { title: "Языки" } },
      ],
      links: [
        { id: id(), title: "GitHub", url: "https://github.com", icon: "github" },
        { id: id(), title: "Telegram", url: "https://t.me", icon: "telegram" },
        { id: id(), title: "Email", url: "mailto:artem@example.com", icon: "email" },
      ],
      experience: [
        {
          id: id(),
          order: 0,
          position: "Стажёр-аналитик",
          company: "Маркетплейс",
          start_date: "2026-06-01",
          end_date: "2026-08-31",
          description: "Собрал дашборд по возвратам в Superset.",
        },
      ],
      education: [
        {
          id: id(),
          order: 0,
          institution: "НИУ ВШЭ",
          degree: "Бакалавриат",
          field: "Прикладная математика",
          start_year: 2024,
          end_year: 2028,
        },
      ],
      skills: ["SQL", "Python", "pandas", "Superset", "A/B-тесты"],
      languages: [
        { id: id(), order: 0, name: "Русский", level: "native" },
        { id: id(), order: 1, name: "Английский", level: "B2" },
      ],
    }),
  },
  {
    key: "minimal",
    role: "Разработчик",
    caption: "Всем, кому нужна простая визитка: фото, пара строк и ссылки",
    profile: profile("minimal", {
      username: "demo",
      display_name: "Алексей Петров",
      profession: "Python / Django backend developer",
      location: "Москва",
      website: "https://petrov.dev",
      bio: "Пять лет делаю бэкенды на Django и DRF.",
      contact_email: "demo@myhub.site",
      avatar: avatar("АП", "#3a3a3a", "#0e0e0e"),
      blocks: [
        { id: id(), type: "profile", config: {} },
        { id: id(), type: "links", config: { layout: "list" } },
        { id: id(), type: "contact", config: { title: "Контакты", text: "" } },
      ],
      links: [
        { id: id(), title: "GitHub", url: "https://github.com", icon: "github" },
        { id: id(), title: "LinkedIn", url: "https://linkedin.com", icon: "linkedin" },
        { id: id(), title: "Telegram", url: "https://t.me", icon: "telegram" },
      ],
    }),
  },
];

export const exampleByKey = (key: string) => EXAMPLES.find((e) => e.key === key)!;
