import { CategoryModel } from "./models/index.js";

export interface DefaultCategorySeedItem {
  name: string;
  slug: string;
  description: string;
  icon: string;
  displayOrder: number;
}

export const DEFAULT_COURSE_CATEGORIES: readonly DefaultCategorySeedItem[] = [
  {
    name: "Programming & Software Development",
    slug: "programming-software-development",
    description:
      "Core computer science, algorithms, TypeScript, Python, Java, and scalable backend architecture.",
    icon: "Code2",
    displayOrder: 1,
  },
  {
    name: "Web Development",
    slug: "web-development",
    description:
      "Modern frontend frameworks, React, Node.js, REST & GraphQL APIs, and responsive CSS craft.",
    icon: "Globe",
    displayOrder: 2,
  },
  {
    name: "Artificial Intelligence & Machine Learning",
    slug: "artificial-intelligence-machine-learning",
    description:
      "LLMs, retrieval-augmented generation, neural networks, prompt engineering, and applied ML.",
    icon: "BrainCircuit",
    displayOrder: 3,
  },
  {
    name: "Data Science & Analytics",
    slug: "data-science-analytics",
    description:
      "Data modeling, SQL querying, Python analytics, experimentation, and business intelligence.",
    icon: "BarChart3",
    displayOrder: 4,
  },
  {
    name: "Cybersecurity",
    slug: "cybersecurity",
    description:
      "Application security, OWASP defense, zero-trust authentication, and network hardening.",
    icon: "ShieldCheck",
    displayOrder: 5,
  },
  {
    name: "Cloud Computing & DevOps",
    slug: "cloud-computing-devops",
    description:
      "Containers, Kubernetes, CI/CD pipelines, infrastructure automation, and cloud reliability.",
    icon: "Cloud",
    displayOrder: 6,
  },
  {
    name: "Database Management",
    slug: "database-management",
    description:
      "Relational & NoSQL modeling, MongoDB, PostgreSQL indexing, migrations, and query tuning.",
    icon: "Database",
    displayOrder: 7,
  },
  {
    name: "UI/UX & Graphic Design",
    slug: "ui-ux-graphic-design",
    description:
      "Design systems, Figma prototyping, accessibility standards, visual branding, and UX research.",
    icon: "Palette",
    displayOrder: 8,
  },
  {
    name: "Business & Entrepreneurship",
    slug: "business-entrepreneurship",
    description:
      "Startup execution, product strategy, financial fundamentals, operations, and leadership.",
    icon: "Briefcase",
    displayOrder: 9,
  },
  {
    name: "Digital Marketing",
    slug: "digital-marketing",
    description:
      "Growth strategy, SEO, content distribution, performance analytics, and customer acquisition.",
    icon: "Megaphone",
    displayOrder: 10,
  },
  {
    name: "Personal Development",
    slug: "personal-development",
    description:
      "Deep-work habits, productivity systems, critical thinking, and effective communication.",
    icon: "Sparkles",
    displayOrder: 11,
  },
  {
    name: "Career Development",
    slug: "career-development",
    description:
      "Technical interview preparation, portfolio storytelling, mentorship, and career transitions.",
    icon: "TrendingUp",
    displayOrder: 12,
  },
  {
    name: "Mobile App Development",
    slug: "mobile-app-development",
    description:
      "Cross-platform React Native & Flutter apps, native iOS/Android architecture, and app releases.",
    icon: "Smartphone",
    displayOrder: 13,
  },
  {
    name: "Game Development",
    slug: "game-development",
    description:
      "Real-time rendering, Unity & Unreal engines, game physics, C#/C++, and interactive worlds.",
    icon: "Gamepad2",
    displayOrder: 14,
  },
  {
    name: "Mathematics & Science",
    slug: "mathematics-science",
    description:
      "Linear algebra, calculus, probability, statistics, physics foundations, and scientific computing.",
    icon: "Calculator",
    displayOrder: 15,
  },
] as const;

export async function seedDefaultCategories(): Promise<number> {
  let insertedCount = 0;

  for (const cat of DEFAULT_COURSE_CATEGORIES) {
    const escapedName = cat.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const existing = await CategoryModel.findOne({
      $or: [{ slug: cat.slug }, { name: new RegExp(`^${escapedName}$`, "i") }],
    })
      .select("_id")
      .lean();

    if (existing) {
      continue;
    }

    const res = await CategoryModel.updateOne(
      { slug: cat.slug },
      {
        $setOnInsert: {
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          icon: cat.icon,
          parentId: null,
          isActive: true,
          displayOrder: cat.displayOrder,
        },
      },
      { upsert: true },
    );
    insertedCount += res.upsertedCount ?? 0;
  }

  return insertedCount;
}
