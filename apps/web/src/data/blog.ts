import blogInDemandSkillsImg from "@/assets/blog-in-demand-skills.jpg";
import blogOnlineEducationImg from "@/assets/blog-online-education.jpg";
import blogStudyProductivityImg from "@/assets/blog-study-productivity.jpg";
import blogStudyScheduleImg from "@/assets/blog-study-schedule.jpg";

export interface BlogArticleItem {
  id: string;
  title: string;
  category: string;
  publishedAt: string;
  readTime: string;
  imageSrc: string;
  imageAlt: string;
  excerpt: string;
  paragraphs: string[];
}

export const SKILLSPHERE_BLOG_ARTICLES: BlogArticleItem[] = [
  {
    id: "productive-online-learning",
    title: "10 Proven Tips to Stay Productive While Learning Online",
    category: "Career Tips",
    publishedAt: "May 15, 2026",
    readTime: "5 min read",
    imageSrc: blogStudyProductivityImg,
    imageAlt: "Open notebook, brass pen, and coffee mug on a bright wooden study desk",
    excerpt:
      "Build focused study blocks, eliminate context switching, and retain complex technical concepts faster.",
    paragraphs: [
      "Consistent online learning starts with treating every lesson like a dedicated workshop rather than background audio. Pick a fixed 45-minute window each day and keep a single notebook for key takeaways.",
      "Pause after each video module to summarize the concept in two sentences in your own words. Inside SkillSphere AI, pairing lesson notes with short practice quizzes locks concepts into long-term memory.",
      "Finally, anchor every week to one tangible deliverable—a working script, a clean component, or a completed assessment—so momentum builds visibly week over week.",
    ],
  },
  {
    id: "in-demand-tech-skills",
    title: "Top 5 In-Demand Tech Skills to Accelerate Your Career",
    category: "Education",
    publishedAt: "May 9, 2026",
    readTime: "6 min read",
    imageSrc: blogInDemandSkillsImg,
    imageAlt: "Minimalist laptop showing code and analytics workflow on a modern light desk",
    excerpt:
      "Why full-stack engineering, applied AI workflows, cloud security, and product analytics continue to lead hiring.",
    paragraphs: [
      "Modern teams value builders who can connect clean user interfaces with reliable APIs, structured databases, and practical AI automation.",
      "Developing fluency in TypeScript systems, SQL data modeling, application security fundamentals, and AI workflow integration lets you ship end-to-end improvements independently.",
      "Explore SkillSphere categories across Programming, Artificial Intelligence, Data Science, and Cybersecurity to pair foundational theory with real assessments.",
    ],
  },
  {
    id: "perfect-study-schedule",
    title: "How to Create a Sustainable Weekly Study Schedule",
    category: "Study Tips",
    publishedAt: "May 2, 2026",
    readTime: "4 min read",
    imageSrc: blogStudyScheduleImg,
    imageAlt: "Learner organizing a weekly study planner beside a tablet and stylus",
    excerpt:
      "Design a realistic weekly study cadence that fits around full-time work or university classes.",
    paragraphs: [
      "Ambitious weekend cram sessions rarely outlast two weeks. Instead, map three shorter 50-minute focus blocks across Tuesday, Thursday, and Saturday mornings.",
      "Reserve two sessions for video and reading lessons and dedicate the third session exclusively to active recall—quizzes, assignments, and reviewing personal bookmarks.",
      "Use SkillSphere's AI Learning Roadmap tool to turn your available weekly hours into realistic milestone targets you can actually sustain.",
    ],
  },
  {
    id: "future-of-online-education",
    title: "Why Interactive Online Learning Is Shaping Modern Careers",
    category: "E-Learning",
    publishedAt: "April 26, 2026",
    readTime: "5 min read",
    imageSrc: blogOnlineEducationImg,
    imageAlt: "Graduation cap, diploma ribbon, and open textbook on a sunlit desk",
    excerpt:
      "Combine self-paced curriculum depth with AI-guided explanations and verifiable completion certificates.",
    paragraphs: [
      "Today's best digital learning platforms blend structured educator curricula with immediate hands-on assessments and live mentorship access.",
      "Instead of passively watching hours of disconnected clips, learners progress section by section with resume tracking, grounded AI study help, and transparent verification.",
      "Whenever you complete an eligible SkillSphere course, your verifiable completion certificate provides proof of finished lessons and passed assessments.",
    ],
  },
];
