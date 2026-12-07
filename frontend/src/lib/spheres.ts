// Who the user is drives the dashboard: the goal picks the sections, the sphere adapts the
// texts and a few special sections. Specialties are free text; the lists below are only
// suggestions, so there is no catalog of all professions to maintain.
// Mirrors Profile.Sphere / Profile.Goal in backend/apps/profiles/models.py.
import type { components } from "@/lib/api-schema";

export type Sphere = components["schemas"]["SphereEnum"];
export type Goal = components["schemas"]["GoalEnum"];

// --- Texts ---------------------------------------------------------------------------
// Every text is written once, neutral enough for anyone. A sphere overrides only what
// really differs for it.

const DEFAULT_COPY = {
  professionPlaceholder: "Например, косметолог-эстетист",
  servicePlaceholder: "Например, первичная консультация",

  skillsTitle: "Навыки",
  skillsDescription: "Чем вы владеете: методики, инструменты, направления. Порядок меняется перетаскиванием.",
  skillsPlaceholder: "Например, работа с детьми",

  projectsTitle: "Работы",
  projectsDescription: "Примеры ваших работ с фото и описанием. Перетаскивайте, чтобы изменить порядок.",
  projectPlaceholder: "Например, ремонт ванной под ключ",
  projectDescriptionPlaceholder: "Что было сделано и какой результат",
  projectTagsPlaceholder: "Материалы, техники — Enter или запятая",

  linksDescription: "Соцсети и сайты, где вас можно найти. Перетаскивайте, чтобы изменить порядок.",
  linkTitlePlaceholder: "Instagram",
  linkUrlPlaceholder: "instagram.com/username",

  resumeTitle: "Опыт и образование",
  resumeDescription: "Стаж, места работы, образование и курсы: то, что вызывает доверие у клиентов.",
  positionPlaceholder: "Например, врач-косметолог",
  companyPlaceholder: "Клиника или салон",
};
export type Copy = typeof DEFAULT_COPY;

const IT_COPY: Partial<Copy> = {
  professionPlaceholder: "Например, Python-разработчик",
  servicePlaceholder: "Например, разработка лендинга",
  skillsDescription: "Технологии и инструменты, с которыми вы работаете. Порядок меняется перетаскиванием.",
  skillsPlaceholder: "Например, Django",
  projectsTitle: "Проекты",
  projectsDescription: "Карточки проектов для портфолио. Перетаскивайте, чтобы изменить порядок.",
  projectPlaceholder: "Например, MyCar",
  projectDescriptionPlaceholder: "Что делает проект и какую задачу решает",
  projectTagsPlaceholder: "Django, Vue, PostgreSQL — Enter или запятая",
  linksDescription: "GitHub, Telegram, LinkedIn и другие ссылки. Перетаскивайте, чтобы изменить порядок.",
  linkTitlePlaceholder: "GitHub",
  linkUrlPlaceholder: "github.com/username",
  positionPlaceholder: "Backend developer",
  companyPlaceholder: "ООО «Ромашка»",
};

type SphereInfo = {
  label: string;
  /** Shown under the label in the survey */
  hint: string;
  /** Suggestions for the specialty field; anything else can be typed */
  specialties: string[];
  copy: Partial<Copy>;
};

export const SPHERES: Record<Sphere, SphereInfo> = {
  medicine: {
    label: "Медицина",
    hint: "Врачи, стоматологи, медсёстры",
    specialties: ["Стоматолог", "Стоматолог-терапевт", "Стоматолог-ортопед", "Терапевт", "Педиатр", "Гинеколог", "Дерматолог", "Невролог", "Остеопат", "Медсестра"],
    copy: {
      professionPlaceholder: "Например, стоматолог-терапевт",
      servicePlaceholder: "Например, профессиональная чистка зубов",
      skillsTitle: "Направления",
      skillsDescription: "Чем вы занимаетесь как специалист: направления, методики, оборудование.",
      skillsPlaceholder: "Например, лечение каналов под микроскопом",
      projectDescriptionPlaceholder: "Клинический случай: что было и что сделано",
      positionPlaceholder: "Например, стоматолог-терапевт",
      companyPlaceholder: "Клиника",
    },
  },
  beauty: {
    label: "Красота и уход",
    hint: "Косметологи, мастера, парикмахеры",
    specialties: ["Косметолог", "Косметолог-эстетист", "Мастер маникюра", "Мастер педикюра", "Парикмахер", "Колорист", "Визажист", "Бровист", "Лешмейкер", "Массажист"],
    copy: {
      professionPlaceholder: "Например, косметолог-эстетист",
      servicePlaceholder: "Например, чистка лица",
      skillsTitle: "Специализация",
      skillsDescription: "Процедуры и техники, в которых вы сильны. Порядок меняется перетаскиванием.",
      skillsPlaceholder: "Например, аппаратная косметология",
      projectPlaceholder: "Например, коррекция бровей",
      projectDescriptionPlaceholder: "Что делали, сколько длилась процедура, результат",
      positionPlaceholder: "Например, мастер маникюра",
      companyPlaceholder: "Салон или студия",
    },
  },
  law: {
    label: "Право и финансы",
    hint: "Юристы, бухгалтеры, консультанты",
    specialties: ["Юрист", "Адвокат", "Семейный юрист", "Юрист по банкротству", "Бухгалтер", "Налоговый консультант", "Финансовый консультант", "Риелтор"],
    copy: {
      professionPlaceholder: "Например, юрист по семейным делам",
      servicePlaceholder: "Например, консультация юриста",
      skillsTitle: "Специализация",
      skillsDescription: "Направления практики и типы дел, с которыми вы работаете.",
      skillsPlaceholder: "Например, раздел имущества",
      projectsTitle: "Кейсы",
      projectsDescription: "Дела и задачи, которые вы решили. Без персональных данных клиентов.",
      projectPlaceholder: "Например, возврат долга по расписке",
      projectDescriptionPlaceholder: "Ситуация клиента, что сделали, итог",
      positionPlaceholder: "Например, юрист",
      companyPlaceholder: "Юридическая фирма",
    },
  },
  education: {
    label: "Образование",
    hint: "Репетиторы, преподаватели, тренеры курсов",
    specialties: ["Репетитор по математике", "Репетитор по английскому", "Репетитор по русскому", "Подготовка к ЕГЭ", "Логопед", "Преподаватель музыки", "Учитель начальных классов"],
    copy: {
      professionPlaceholder: "Например, репетитор по математике",
      servicePlaceholder: "Например, занятие 60 минут",
      skillsTitle: "Предметы и методики",
      skillsDescription: "Чему учите и как: предметы, уровни, подходы.",
      skillsPlaceholder: "Например, подготовка к ОГЭ",
      projectsTitle: "Результаты учеников",
      projectsDescription: "Чего добились ваши ученики. Без фамилий, если ученики не против.",
      projectPlaceholder: "Например, ЕГЭ по математике — 92 балла",
      projectDescriptionPlaceholder: "С чего начинали, сколько занимались, результат",
      positionPlaceholder: "Например, учитель математики",
      companyPlaceholder: "Школа или учебный центр",
    },
  },
  psychology: {
    label: "Психология",
    hint: "Психологи, психотерапевты, коучи",
    specialties: ["Психолог", "Клинический психолог", "Психотерапевт", "Семейный психолог", "Детский психолог", "Коуч", "Нутрициолог"],
    copy: {
      professionPlaceholder: "Например, семейный психолог",
      servicePlaceholder: "Например, индивидуальная консультация",
      skillsTitle: "Подходы",
      skillsDescription: "Методы и направления, в которых вы работаете.",
      skillsPlaceholder: "Например, КПТ",
      projectsTitle: "Материалы",
      projectsDescription: "Статьи, вебинары, программы — то, что помогает узнать вас ближе.",
      projectPlaceholder: "Например, вебинар о тревожности",
      positionPlaceholder: "Например, психолог",
      companyPlaceholder: "Центр или частная практика",
    },
  },
  sport: {
    label: "Спорт и здоровье",
    hint: "Тренеры, инструкторы, массажисты",
    specialties: ["Фитнес-тренер", "Персональный тренер", "Инструктор по йоге", "Тренер по плаванию", "Массажист", "Реабилитолог"],
    copy: {
      professionPlaceholder: "Например, персональный тренер",
      servicePlaceholder: "Например, персональная тренировка",
      skillsTitle: "Направления",
      skillsDescription: "Виды тренировок и методики, которые вы ведёте.",
      skillsPlaceholder: "Например, функциональный тренинг",
      projectsTitle: "Результаты",
      projectsDescription: "Результаты подопечных и ваши достижения.",
      projectPlaceholder: "Например, минус 12 кг за 4 месяца",
      positionPlaceholder: "Например, тренер тренажёрного зала",
      companyPlaceholder: "Фитнес-клуб",
    },
  },
  home: {
    label: "Ремонт и быт",
    hint: "Мастера, ремонтники, клининг",
    specialties: ["Мастер на час", "Электрик", "Сантехник", "Плиточник", "Мастер по ремонту квартир", "Сборщик мебели", "Клининг"],
    copy: {
      professionPlaceholder: "Например, мастер по ремонту квартир",
      servicePlaceholder: "Например, укладка плитки, м²",
      skillsTitle: "Виды работ",
      skillsDescription: "Что вы умеете делать. Порядок меняется перетаскиванием.",
      skillsPlaceholder: "Например, электромонтаж",
      positionPlaceholder: "Например, прораб",
      companyPlaceholder: "Компания",
    },
  },
  creative: {
    label: "Творчество",
    hint: "Фотографы, дизайнеры, музыканты",
    specialties: ["Фотограф", "Видеограф", "Графический дизайнер", "Дизайнер интерьера", "Иллюстратор", "Музыкант", "Ведущий мероприятий"],
    copy: {
      professionPlaceholder: "Например, свадебный фотограф",
      servicePlaceholder: "Например, фотосессия 1 час",
      skillsDescription: "Жанры, стили и инструменты, с которыми вы работаете.",
      skillsPlaceholder: "Например, репортажная съёмка",
      projectPlaceholder: "Например, свадьба в Суздале",
      projectDescriptionPlaceholder: "Что за проект, задача и результат",
      linksDescription: "Портфолио и соцсети: Behance, Instagram, Telegram. Перетаскивайте, чтобы изменить порядок.",
      linkTitlePlaceholder: "Behance",
      linkUrlPlaceholder: "behance.net/username",
      positionPlaceholder: "Например, дизайнер",
      companyPlaceholder: "Студия или агентство",
    },
  },
  it: {
    label: "IT",
    hint: "Разработчики, тестировщики, аналитики",
    specialties: ["Frontend-разработчик", "Backend-разработчик", "Fullstack-разработчик", "Python-разработчик", "DevOps-инженер", "QA-инженер", "Аналитик данных", "UX/UI-дизайнер"],
    copy: IT_COPY,
  },
  other: {
    label: "Другое",
    hint: "Впишите свою профессию",
    specialties: [],
    copy: {},
  },
};

export const SPHERE_KEYS = Object.keys(SPHERES) as Sphere[];

export const GOALS: Record<Goal, { label: string; hint: string }> = {
  clients: { label: "Привлекать клиентов", hint: "Визитка, прайс и запись" },
  job: { label: "Найти работу", hint: "Резюме, опыт и навыки" },
};

export function copyFor(sphere: Sphere | undefined, goal: Goal | undefined): Copy {
  const copy = { ...DEFAULT_COPY, ...SPHERES[sphere ?? "other"].copy };
  if (goal === "job") {
    copy.resumeTitle = "Резюме";
    copy.resumeDescription = "Опыт, образование и языки. На странице показываются блоками, а целиком скачиваются в PDF.";
  }
  return copy;
}

// --- Dashboard sections ---------------------------------------------------------------

/** Sections that depend on who the user is; the rest (overview, builder, profile, links,
 *  analytics) are always there. */
export type Section = "services" | "contacts" | "projects" | "skills" | "resume" | "import" | "github";

export const SECTION_LABELS: Record<Section, string> = {
  services: "Услуги и цены",
  contacts: "Контакты, адрес и часы",
  projects: "Работы / проекты",
  skills: "Навыки",
  resume: "Опыт и образование",
  import: "Импорт резюме",
  github: "GitHub",
};

export function defaultSections(sphere: Sphere | undefined, goal: Goal | undefined): Set<Section> {
  const it = sphere === "it";
  const sections = new Set<Section>(["contacts", "projects", "skills", "resume"]);
  if (goal === "job") {
    sections.add("import");
  } else {
    sections.add("services");
  }
  if (it) sections.add("github");
  return sections;
}

export type SectionOverrides = Partial<Record<Section, boolean>>;

export function visibleSections(
  sphere: Sphere | undefined,
  goal: Goal | undefined,
  overrides: SectionOverrides | undefined,
): Set<Section> {
  const sections = defaultSections(sphere, goal);
  for (const [section, on] of Object.entries(overrides ?? {}) as [Section, boolean][]) {
    if (on) sections.add(section);
    else sections.delete(section);
  }
  return sections;
}

/** Which section a page block belongs to: blocks of hidden sections aren't offered */
export const BLOCK_SECTION: Partial<Record<string, Section>> = {
  services: "services",
  location: "contacts",
  projects: "projects",
  skills: "skills",
  experience: "resume",
  education: "resume",
  languages: "resume",
  github: "github",
};
