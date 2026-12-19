import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { ContentStatus, PrismaClient } from "../src/generated/prisma/client.js";
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { parseCurriculum } from "../src/curriculum.js";
import { inflowLessonSeeds, moduleEnglishTitles } from "./inflowLessons.js";
import { inflowQuizSeeds } from "./inflowQuizzes.js";
import { courseEnglish, curriculumEnglish } from "./curriculumEnglish.js";

config({ path: resolve(process.cwd(), ".env") });
config({ path: resolve(process.cwd(), "../../.env"), override: false });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL must be set before running the seed.");
const adapter = new PrismaPg({ connectionString: databaseUrl, connectionTimeoutMillis: 5000 });
const prisma = new PrismaClient({ adapter });

const frequencyOptions = [
  { key: "0", score: 0, en: "Never", am: "በጭራሽ" },
  { key: "1", score: 1, en: "Rarely", am: "ብዙም አይደለም" },
  { key: "2", score: 2, en: "Sometimes", am: "አንዳንድ ጊዜ" },
  { key: "3", score: 3, en: "Often", am: "ብዙ ጊዜ" },
  { key: "4", score: 4, en: "Very often", am: "በጣም ብዙ ጊዜ" },
];

const contextOptions = [
  { key: "yes", en: "Yes", am: "አዎ" },
  { key: "no", en: "No", am: "አይ" },
  { key: "not_sure", en: "Not sure", am: "እርግጠኛ አልሆንኩም" },
];

const durationOptions = [
  { key: "less_3_months", en: "Less than 3 months", am: "ከ3 ወራት በታች" },
  { key: "3_to_6_months", en: "3 to 6 months", am: "ከ3 እስከ 6 ወራት" },
  { key: "more_6_months", en: "More than 6 months", am: "ከ6 ወራት በላይ" },
  { key: "since_childhood", en: "Since childhood", am: "ከልጅነት ጀምሮ" },
];

const supportOptions = [
  { key: "not_discussed", en: "I have not discussed this with a professional", am: "ይህን ከባለሙያ ጋር አልተወያየሁም" },
  { key: "discussed", en: "I have discussed it with a health or education professional", am: "ከጤና ወይም ከትምህርት ባለሙያ ጋር ተወያይቻለሁ" },
  { key: "prefer_not_say", en: "Prefer not to say", am: "መናገር አልፈልግም" },
];

const topicSeeds = [
  { slug: "productivity", order: 1, en: "Productivity", am: "ምርታማነት", modules: [2, 3] },
  { slug: "wellbeing", order: 2, en: "Wellbeing", am: "ደህንነት", modules: [4, 5, 6, 7] },
  { slug: "daily-routines", order: 3, en: "Daily routines", am: "የዕለት ተዕለት ልማዶች", modules: [3, 5, 8] },
  { slug: "adhd-challenges", order: 4, en: "ADHD challenges", am: "የADHD ተግዳሮቶች", modules: [1, 2, 8] },
  { slug: "organization", order: 5, en: "Organization", am: "አደረጃጀት", modules: [2, 3, 8] },
  { slug: "relationships", order: 6, en: "Relationships", am: "ግንኙነቶች", modules: [4, 6] },
  { slug: "self-improvement", order: 7, en: "Self-improvement", am: "ራስን ማሻሻል", modules: [1, 4, 5, 7] },
  { slug: "unique-perspectives", order: 8, en: "Unique perspectives", am: "ልዩ አመለካከቶች", modules: [1, 7] },
  { slug: "mental-health", order: 9, en: "Mental health", am: "የአእምሮ ጤና", modules: [1, 4, 7] },
  { slug: "lifestyle", order: 10, en: "Lifestyle", am: "የኑሮ ዘይቤ", modules: [5, 6, 8] },
  { slug: "school-and-family", order: 11, en: "School and family", am: "ትምህርት ቤትና ቤተሰብ", modules: [3, 6, 8] },
];

const assessmentSections = [
  {
    key: "inattention",
    order: 1,
    title: "Attention experiences",
    titleAm: "የትኩረት ልምዶች",
    description: "Consider your experiences over the past six months. There are no right or wrong answers.",
    descriptionAm: "ባለፉት ስድስት ወራት ያጋጠሙዎትን ልምዶች ያስቡ። ትክክል ወይም ስህተት የሆነ መልስ የለም።",
    options: frequencyOptions,
    questions: [
      ["ia_1", "How often did you have difficulty paying close attention to details or make careless mistakes?", "ባለፉት ስድስት ወራት ለዝርዝር ነገሮች ትኩረት መስጠት ሲከብድዎት ወይም በጥንቃቄ ማነስ ሲያጋጥምዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_2", "How often did you find it difficult to sustain attention on tasks or activities?", "በተግባር ወይም በእንቅስቃሴ ላይ ትኩረትዎን ማቆየት ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_3", "How often did you find it hard to listen carefully when someone spoke to you directly?", "አንድ ሰው በቀጥታ ሲናገርዎት በጥንቃቄ ማዳመጥ ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_4", "How often did you start a task but struggle to finish it?", "ተግባር ጀምረው ማጠናቀቅ ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_5", "How often did you have difficulty organising tasks, time, or belongings?", "ተግባራትን፣ ጊዜን ወይም ንብረቶችን ማደራጀት ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_6", "How often did you avoid or delay tasks that required sustained mental effort?", "ቀጣይ የአእምሮ ጥረት የሚፈልጉ ተግባራትን ሲያስወግዱ ወይም ሲያዘገዩ ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_7", "How often did you lose things you needed for tasks or daily activities?", "ለተግባር ወይም ለዕለታዊ እንቅስቃሴ የሚያስፈልጉ ነገሮችን ሲያጡ ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_8", "How often were you easily distracted by your surroundings or your own thoughts?", "በአካባቢዎ ወይም በራስዎ ሐሳብ በቀላሉ ሲበተኑ ምን ያህል ተደጋግሞ ነበር?"],
      ["ia_9", "How often did you forget everyday commitments or responsibilities?", "የዕለት ተዕለት ቃልዎችን ወይም ኃላፊነቶችን ሲረሱ ምን ያህል ተደጋግሞ ነበር?"],
    ],
  },
  {
    key: "hyperactivity",
    order: 2,
    title: "Activity and impulse experiences",
    titleAm: "የእንቅስቃሴና የፍጥነት ልምዶች",
    description: "Think about restlessness, activity, and acting or speaking before thinking.",
    descriptionAm: "ስለ መንቀሳቀስ ፍላጎት፣ እንቅስቃሴ እና ከማሰብ በፊት ስለመናገር ወይም መሥራት ያስቡ።",
    options: frequencyOptions,
    questions: [
      ["hi_1", "How often did you fidget, tap, or find it hard to sit still?", "ሲንቀሳቀሱ፣ ሲነካኩ ወይም በአንድ ቦታ መቀመጥ ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_2", "How often did you leave your seat when you were expected to stay seated?", "መቀመጥ ሲጠበቅብዎት ከመቀመጫዎ ሲነሱ ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_3", "How often did you feel restless or as if you were driven by a motor?", "እንደሚንቀሳቀሱ ወይም በሞተር እንደሚገፉ ስሜት ሲኖርዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_4", "How often did you find it difficult to take part in activities quietly?", "በእንቅስቃሴዎች ውስጥ በጸጥታ መሳተፍ ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_5", "How often did you talk more than others in a conversation?", "በውይይት ውስጥ ከሌሎች በላይ ሲናገሩ ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_6", "How often did you speak or act before thinking it through?", "ከማሰብ በፊት ሲናገሩ ወይም ሲሠሩ ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_7", "How often did you find it hard to wait for your turn?", "ተራዎን መጠበቅ ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_8", "How often did you interrupt or intrude on others while they were busy?", "ሌሎች በሥራ ላይ ሳሉ ሲያቋርጡ ወይም ሲገቡባቸው ምን ያህል ተደጋግሞ ነበር?"],
      ["hi_9", "How often did you begin something quickly and later realise it needed more planning?", "አንድን ነገር በፍጥነት ጀምረው በኋላ የበለጠ እቅድ እንደሚፈልግ ሲገነዘቡ ምን ያህል ተደጋግሞ ነበር?"],
    ],
  },
  {
    key: "emotional",
    order: 3,
    title: "Emotional regulation",
    titleAm: "ስሜትን ማስተናገድ",
    description: "These questions ask about managing feelings and stress, not about diagnosing a condition.",
    descriptionAm: "እነዚህ ጥያቄዎች ስሜትንና ውጥረትን ስለማስተዳደር ናቸው፤ ሁኔታን ለመመርመር አይደሉም።",
    options: frequencyOptions,
    questions: [
      ["er_1", "How often did you become frustrated easily when a task was difficult?", "ተግባር ሲከብድ በቀላሉ ሲበሳጩ ምን ያህል ተደጋግሞ ነበር?"],
      ["er_2", "How often did you feel overwhelmed by several demands at once?", "ብዙ ጥያቄዎች በአንድ ጊዜ ሲመጡ ከመጠን በላይ ሲጫኑብዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["er_3", "How often was it hard to calm down after becoming upset?", "ሲናደዱ ወይም ሲጨነቁ በኋላ መረጋጋት ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["er_4", "How often did your mood shift quickly during the day?", "በቀኑ ውስጥ ስሜትዎ በፍጥነት ሲቀያየር ምን ያህል ተደጋግሞ ነበር?"],
      ["er_5", "How often did fear of failure or criticism keep you from trying something?", "የመውደቅ ወይም የመተቸት ፍርሃት አንድን ነገር ከመሞከር ሲያግድዎት ምን ያህል ተደጋግሞ ነበር?"],
      ["er_6", "How often was it hard to notice or name what you were feeling in the moment?", "በዚያ ቅጽበት ምን እየተሰማዎት እንደሆነ ማወቅ ወይም መሰየም ሲከብድዎት ምን ያህል ተደጋግሞ ነበር?"],
    ],
  },
  {
    key: "functional_impact",
    order: 4,
    title: "Daily impact",
    titleAm: "በዕለታዊ ሕይወት ላይ ያለው ተፅዕኖ",
    description: "How much have these experiences affected different parts of your life over the past six months?",
    descriptionAm: "ባለፉት ስድስት ወራት እነዚህ ልምዶች በተለያዩ የሕይወትዎ ክፍሎች ላይ ምን ያህል ተፅዕኖ አሳድረዋል?",
    options: frequencyOptions,
    questions: [
      ["fi_work", "Work, education, or training", "ሥራ፣ ትምህርት ወይም ሥልጠና"],
      ["fi_relationships", "Relationships and communication", "ግንኙነቶችና ውይይት"],
      ["fi_household", "Household responsibilities and daily routines", "የቤት ኃላፊነቶችና የዕለት ተዕለት ልማዶች"],
      ["fi_financial", "Money management and organisation", "የገንዘብ አስተዳደርና አደረጃጀት"],
      ["fi_selfcare", "Sleep, rest, and self-care", "እንቅልፍ፣ እረፍትና ራስን መንከባከብ"],
      ["fi_wellbeing", "Emotional wellbeing and stress", "የስሜት ደህንነትና ውጥረት"],
    ],
  },
  {
    key: "context",
    order: 5,
    title: "History and context",
    titleAm: "ታሪክና ዐውደ ጉዳይ",
    description: "These questions help describe when difficulties began and where they appear. You may skip them.",
    descriptionAm: "እነዚህ ጥያቄዎች ችግሮቹ መቼ እንደጀመሩና የት እንደሚታዩ ለመግለጽ ይረዳሉ። መዝለል ይችላሉ።",
    questions: [
      ["ctx_childhood", "Before age 12, did you experience similar attention or activity difficulties?", "ከ12 ዓመት በፊት ተመሳሳይ የትኩረት ወይም የእንቅስቃሴ ችግሮች አጋጥመውዎት ነበር?", contextOptions],
      ["ctx_settings", "Do these experiences occur in more than one setting, such as home, school, work, or community?", "እነዚህ ልምዶች በቤት፣ በትምህርት ቤት፣ በሥራ ወይም በማኅበረሰብ እንደ ቤት ባሉ ከአንድ በላይ ቦታዎች ይከሰታሉ?"],
      ["ctx_duration", "How long have these experiences been present?", "እነዚህ ልምዶች ምን ያህል ጊዜ ሆነው አሉ?", durationOptions],
      ["ctx_support", "Have you discussed these experiences with a health or education professional?", "እነዚህን ልምዶች ከጤና ወይም ከትምህርት ባለሙያ ጋር ተወያይተዋል?", supportOptions],
    ],
  },
];

const seedQuizzes = [
  {
    lessonKey: "1-1",
    title: "Quiz · Understanding ADHD",
    titleAm: "ኩዊዝ · ADHDን መረዳት",
    passingScore: 70,
    questions: [
      {
        type: "SINGLE_CHOICE",
        points: 1,
        en: "Which statement best describes ADHD?",
        am: "ADHDን በተሻለ መንገድ የሚገልጸው የትኛው ነው?",
        explanationEn: "ADHD can affect attention, organisation, impulse control, and activity regulation. It is not a measure of effort, intelligence, or personal worth.",
        explanationAm: "ADHD በትኩረት፣ በአደረጃጀት፣ በግፊት መቆጣጠርና በእንቅስቃሴ ላይ ተፅዕኖ ሊያመጣ ይችላል። የጥረት፣ የብልህነት ወይም የግል ዋጋ መለኪያ አይደለም።",
        options: [
          ["a", "A difference in attention and self-regulation that can affect daily life", "በትኩረትና በራስ-ቁጥጥር ላይ ተፅዕኖ የሚያመጣና በዕለታዊ ሕይወት ላይ የሚታይ ልዩነት", true],
          ["b", "A lack of effort or discipline", "የጥረት ወይም የተግሣጽ እጥረት", false],
          ["c", "A sign of low intelligence", "የዝቅተኛ ብልህነት ምልክት", false],
        ],
      },
      {
        type: "TRUE_FALSE",
        points: 1,
        en: "Using reminders and checklists can be a practical support strategy.",
        am: "ማስታወሻዎችንና ዝርዝሮችን መጠቀም ተግባራዊ የድጋፍ ስልት ሊሆን ይችላል።",
        explanationEn: "External reminders reduce the effort needed to hold everything in mind and are a practical accommodation.",
        explanationAm: "ውጫዊ ማስታወሻዎች ሁሉንም በአእምሮ የመያዝ ጫናን ይቀንሳሉ፤ ተግባራዊ ድጋፍም ናቸው።",
        options: [["true", "True", "እውነት", true], ["false", "False", "ሐሰት", false]],
      },
      {
        type: "TRUE_FALSE",
        points: 1,
        en: "A single quiz result can confirm whether someone has ADHD.",
        am: "አንድ የእውቀት ማረጋገጫ ውጤት አንድ ሰው ADHD እንዳለው ሊያረጋግጥ ይችላል።",
        explanationEn: "No educational quiz or self-reflection tool can diagnose ADHD. Only a qualified professional can assess and diagnose it.",
        explanationAm: "ምንም የትምህርት ማረጋገጫ ወይም የራስ-ነጸብራቅ መሣሪያ ADHDን ሊመረምር አይችልም። ብቁ ባለሙያ ብቻ መገምገምና መመርመር ይችላል።",
        options: [["true", "True", "እውነት", false], ["false", "False", "ሐሰት", true]],
      },
      {
        type: "MULTIPLE_CHOICE",
        points: 2,
        en: "Which of these are examples of external supports? Select all that apply.",
        am: "ከሚከተሉት ውስጥ ውጫዊ ድጋፎች የትኞቹ ናቸው? የሚመለከቱትን ሁሉ ይምረጡ።",
        explanationEn: "Visible reminders, scheduled alarms, and a consistent place for important items are external supports.",
        explanationAm: "የሚታዩ ማስታወሻዎች፣ የተያዙ ማንቂያዎችና አስፈላጊ ነገሮች ቋሚ መገኛ ውጫዊ ድጋፎች ናቸው።",
        options: [
          ["a", "A visible checklist", "የሚታይ ዝርዝር", true],
          ["b", "A scheduled phone alarm", "የተያዘ የስልክ ማንቂያ", true],
          ["c", "A consistent place for keys", "ለቁልፎች ቋሚ መገኛ", true],
          ["d", "Ignoring every deadline", "ሁሉንም የመጨረሻ ቀናት ችላ ማለት", false],
        ],
      },
    ],
  },
];

function tokenCount(text: string): number {
  return text
    .replace(/['’]s\b/gi, "")
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean).length;
}

function loadInflowLesson(folder: "output" | "output_am", file: string, reconstructTitle = false): { title: string; sentences: string[] } {
  const path = resolve(process.cwd(), "../../services/ocr", folder, `${file}.txt`);
  const lines = readFileSync(path, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) throw new Error(`Empty OCR lesson: ${folder}/${file}`);
  let title = lines[0];
  let sentences = lines.slice(1);
  if (reconstructTitle) {
    const base = file.replace(/_\d+$/, "").replace(/_/g, " ");
    const missing = tokenCount(base) - tokenCount(title);
    if (missing > 0 && sentences.length > 0) {
      const words = sentences[0].split(/\s+/);
      const take = Math.min(missing, words.length);
      title = `${title} ${words.slice(0, take).join(" ")}`.replace(/\s+/g, " ").trim();
      const rest = words.slice(take).join(" ").trim();
      sentences = rest ? [rest, ...sentences.slice(1)] : sentences.slice(1);
    }
  }
  return { title, sentences };
}

function inflowSlug(file: string): string {
  return file
    .replace(/_\d+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function pickSentenceIndex(
  sentences: string[],
  kind: "takeaway" | "practice",
  exclude?: number,
): number {
  let best = -1;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const [index, raw] of sentences.entries()) {
    if (exclude !== undefined && index === exclude) continue;
    const text = raw.trim();
    if (!text) continue;
    if (kind === "takeaway") {
      if (text.length < 35 || text.length > 240 || text.endsWith("?")) continue;
      const score = Math.min(text.length, 200);
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
      continue;
    }
    if (text.length < 25 || text.length > 240) continue;
    const cueCount = (text.match(/\b(try|can|could|use|practice|start|write|make|create|plan|set|take|keep|ask|tell|remember|choose|focus|help|instead|when)\b/gi) ?? []).length;
    const score = cueCount * 20 + Math.min(text.length, 160) / 10 - (text.endsWith("?") ? 5 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = index;
    }
  }
  if (best >= 0) return best;
  if (kind === "takeaway") return 0;
  return exclude === 0 && sentences.length > 1 ? 1 : 0;
}

async function main() {
  const curriculum = parseCurriculum(
    readFileSync(resolve(process.cwd(), "../../lesons.md"), "utf8"),
  );
  if (curriculum.length !== 8 || curriculum.some((module) => module.lessons.length === 0)) {
    throw new Error("The source curriculum must contain all eight modules and at least one lesson per module.");
  }

  const permissions = await Promise.all([
    "content.view", "content.edit", "content.approve", "content.publish",
    "assessment.manage", "media.manage", "users.manage",
  ].map((key) => prisma.permission.upsert({
    where: { key },
    update: {},
    create: { key, description: key },
  })));

  const adminRole = await prisma.role.upsert({
    where: { name: "ADMIN" },
    update: {},
    create: { name: "ADMIN", description: "Tikuret administrator" },
  });
  await Promise.all(permissions.map((permission) => prisma.rolePermission.upsert({
    where: { roleId_permissionId: { roleId: adminRole.id, permissionId: permission.id } },
    update: {},
    create: { roleId: adminRole.id, permissionId: permission.id },
  })));

  const permissionMap = new Map(permissions.map((permission) => [permission.key, permission]));
  const roleDefinitions = [
    { name: "CONTENT_ADMIN", description: "Manage content, workflow, assessments, media, and editors", permissions: ["content.view", "content.edit", "content.approve", "content.publish", "assessment.manage", "media.manage", "users.manage"] },
    { name: "CONTENT_EDITOR", description: "Create and edit learning content", permissions: ["content.view", "content.edit"] },
    { name: "CONTENT_REVIEWER", description: "Review and approve content", permissions: ["content.view", "content.approve"] },
    { name: "PUBLISHER", description: "Publish approved content", permissions: ["content.view", "content.publish"] },
    { name: "TRANSLATOR", description: "Edit localized content", permissions: ["content.view", "content.edit"] },
    { name: "ASSESSMENT_ADMIN", description: "Manage assessment definitions and scoring", permissions: ["content.view", "assessment.manage"] },
    { name: "MEDIA_MANAGER", description: "Manage the media library", permissions: ["content.view", "media.manage"] },
    { name: "ANALYTICS_VIEWER", description: "View CMS content and dashboards", permissions: ["content.view"] },
  ];
  for (const definition of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { name: definition.name },
      update: { description: definition.description },
      create: { name: definition.name, description: definition.description },
    });
    await Promise.all(definition.permissions.map((key) => {
      const permission = permissionMap.get(key);
      if (!permission) throw new Error(`Missing seeded permission: ${key}`);
      return prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
        update: {},
        create: { roleId: role.id, permissionId: permission.id },
      });
    }));
  }

  const goalSeeds = [
    ["focus", "Focus and self-improvement"],
    ["time", "Time and daily routines"],
    ["learning", "Education and learning"],
    ["career", "Work and career development"],
    ["relationships", "Relationships and communication"],
    ["financial", "Financial organization"],
    ["emotional", "Emotional regulation"],
    ["confidence", "Self-acceptance and confidence"],
    ["health", "Healthy lifestyle"],
  ];
  for (const [key, name] of goalSeeds) {
    await prisma.goal.upsert({
      where: { key },
      update: { name, isActive: true },
      create: { key, name, isActive: true },
    });
  }

  const course = await prisma.course.upsert({
    where: { slug: "foundations" },
    update: { status: ContentStatus.PUBLISHED, order: 1 },
    create: {
      slug: "foundations",
      status: ContentStatus.PUBLISHED,
      order: 1,
      translations: { create: [{ locale: "am", title: "የADHD ትምህርትና የራስ-ማሻሻያ ፕሮግራም", description: "8 ሞጁሎች፣ 32 ትምህርቶች። የትምህርትና የራስ-ግንዛቤ ፕሮግራም፤ የሕክምና ምክርን ወይም የADHD ምርመራን አይተካም።" }] },
    },
  });

  await prisma.courseTranslation.upsert({
    where: { courseId_locale: { courseId: course.id, locale: "en" } },
    update: { title: courseEnglish.title, description: courseEnglish.description },
    create: {
      courseId: course.id,
      locale: "en",
      title: courseEnglish.title,
      description: courseEnglish.description,
    },
  });
  await prisma.courseTranslation.upsert({
    where: { courseId_locale: { courseId: course.id, locale: "am" } },
    update: {
      title: "የADHD ትምህርትና የራስ-ማሻሻያ ፕሮግራም",
      description: "8 ሞጁሎች፣ 32 ትምህርቶች። የትምህርትና የራስ-ግንዛቤ ፕሮግራም፤ የሕክምና ምክርን ወይም የADHD ምርመራን አይተካም።",
    },
    create: {
      courseId: course.id,
      locale: "am",
      title: "የADHD ትምህርትና የራስ-ማሻሻያ ፕሮግራም",
      description: "8 ሞጁሎች፣ 32 ትምህርቶች። የትምህርትና የራስ-ግንዛቤ ፕሮግራም፤ የሕክምና ምክርን ወይም የADHD ምርመራን አይተካም။",
    },
  });

  const topicsBySlug = new Map<string, string>();
  for (const topicSeed of topicSeeds) {
    const topic = await prisma.topic.upsert({
      where: { slug: topicSeed.slug },
      update: { order: topicSeed.order },
      create: { slug: topicSeed.slug, order: topicSeed.order },
    });
    topicsBySlug.set(topicSeed.slug, topic.id);
    for (const [locale, title] of [["am", topicSeed.am], ["en", topicSeed.en]] as const) {
      await prisma.topicTranslation.upsert({
        where: { topicId_locale: { topicId: topic.id, locale } },
        update: { title },
        create: { topicId: topic.id, locale, title },
      });
    }
  }

  const modulesByNumber = new Map<number, string>();
  for (const curriculumModule of curriculum) {
    const slug = `module-${curriculumModule.number}`;
    const module = await prisma.learningModule.upsert({
      where: { courseId_slug: { courseId: course.id, slug } },
      update: {
        order: curriculumModule.number,
        status: ContentStatus.PUBLISHED,
        estimatedDuration: curriculumModule.lessons.length * 7,
      },
      create: {
        courseId: course.id,
        slug,
        order: curriculumModule.number,
        status: ContentStatus.PUBLISHED,
        estimatedDuration: curriculumModule.lessons.length * 7,
      },
    });
    modulesByNumber.set(curriculumModule.number, module.id);
    await prisma.moduleTranslation.upsert({
      where: { moduleId_locale: { moduleId: module.id, locale: "am" } },
      update: {
        title: curriculumModule.title,
        description: curriculumModule.objective,
        objectives: curriculumModule.lessons[0]?.blocks.find((block) => block.type === "objectives")?.items ?? [],
      },
      create: {
        moduleId: module.id,
        locale: "am",
        title: curriculumModule.title,
        description: curriculumModule.objective,
        objectives: curriculumModule.lessons[0]?.blocks.find((block) => block.type === "objectives")?.items ?? [],
      },
    });

    for (const [lessonIndex, curriculumLesson] of curriculumModule.lessons.entries()) {
      const lesson = await prisma.lesson.upsert({
        where: { moduleId_slug: { moduleId: module.id, slug: curriculumLesson.key.replace(".", "-") } },
        update: {
          order: lessonIndex + 1,
          estimatedDuration: 7,
          status: ContentStatus.PUBLISHED,
          contentVersion: 1,
        },
        create: {
          moduleId: module.id,
          slug: curriculumLesson.key.replace(".", "-"),
          order: lessonIndex + 1,
          estimatedDuration: 7,
          status: ContentStatus.PUBLISHED,
          contentVersion: 1,
        },
      });
      const englishLesson = curriculumEnglish[curriculumLesson.key];
      if (!englishLesson) throw new Error(`Missing English curriculum for ${curriculumLesson.key}`);
      const lessonTranslations = [
        {
          locale: "am",
          title: curriculumLesson.title,
          blocks: curriculumLesson.blocks,
          introduction: `የ${curriculumLesson.key} ትምህርት።`,
        },
        {
          locale: "en",
          title: englishLesson.title,
          blocks: englishLesson.blocks,
          introduction: `Lesson ${curriculumLesson.key}.`,
        },
      ];
      for (const translation of lessonTranslations) {
        const takeawayText = translation.blocks.find((block) => block.type === "takeaway")?.text ?? null;
        await prisma.lessonTranslation.upsert({
          where: { lessonId_locale: { lessonId: lesson.id, locale: translation.locale } },
          update: {
            title: translation.title,
            contentBlocks: translation.blocks,
            introduction: translation.introduction,
            keyTakeaway: takeawayText,
          },
          create: {
            lessonId: lesson.id,
            locale: translation.locale,
            title: translation.title,
            contentBlocks: translation.blocks,
            introduction: translation.introduction,
            keyTakeaway: takeawayText,
          },
        });
      }

      const knowledgeCheck = curriculumLesson.blocks.find((block) => block.type === "knowledge_check");
      const englishKnowledgeCheck = englishLesson.blocks.find((block) => block.type === "knowledge_check");
      if (knowledgeCheck?.type === "knowledge_check" && knowledgeCheck.questions.length > 0) {
        const quizTitle = `Quiz · ${englishLesson.title}`;
        const quiz = await prisma.quiz.upsert({
          where: { lessonId_version: { lessonId: lesson.id, version: 1 } },
          update: {
            title: quizTitle,
            status: ContentStatus.PUBLISHED,
          },
          create: {
            lessonId: lesson.id,
            title: quizTitle,
            version: 1,
            passingScore: 0,
            status: ContentStatus.PUBLISHED,
          },
        });

        const staleCurriculumQuestions = await prisma.quizQuestion.findMany({
          where: { quizId: quiz.id, order: { gt: knowledgeCheck.questions.length } },
          select: { id: true },
        });
        const staleCurriculumIds = staleCurriculumQuestions.map((item) => item.id);
        if (staleCurriculumIds.length > 0) {
          await prisma.quizAnswer.deleteMany({ where: { questionId: { in: staleCurriculumIds } } });
          await prisma.quizQuestion.deleteMany({ where: { id: { in: staleCurriculumIds } } });
        }
        for (const [questionIndex, item] of knowledgeCheck.questions.entries()) {
          const englishItem = englishKnowledgeCheck?.type === "knowledge_check"
            ? englishKnowledgeCheck.questions[questionIndex]
            : undefined;
          if (!englishItem) {
            throw new Error(`Missing English quiz question for ${curriculumLesson.key} #${questionIndex + 1}`);
          }
          const question = await prisma.quizQuestion.upsert({
            where: { quizId_order: { quizId: quiz.id, order: questionIndex + 1 } },
            update: {
              questionType: "SINGLE_CHOICE",
              points: 1,
              configuration: { difficulty: "foundational" },
            },
            create: {
              quizId: quiz.id,
              questionType: "SINGLE_CHOICE",
              order: questionIndex + 1,
              points: 1,
              configuration: { difficulty: "foundational" },
            },
          });
          for (const [locale, questionItem] of [
            ["am", item],
            ["en", englishItem],
          ] as const) {
            await prisma.quizQuestionTranslation.upsert({
              where: { questionId_locale: { questionId: question.id, locale } },
              update: { questionText: questionItem.prompt, explanation: questionItem.answer },
              create: {
                questionId: question.id,
                locale,
                questionText: questionItem.prompt,
                explanation: questionItem.answer,
              },
            });
          }
          await prisma.quizOption.deleteMany({ where: { questionId: question.id } });
          const options = [
            { en: englishItem.answer, am: item.answer, isCorrect: true },
            { en: "None of the above", am: "ከላይ የተጠቀሰው አንዳቸውም የለም", isCorrect: false },
            { en: "I am not sure yet", am: "እርግጠኛ አይደለሁም", isCorrect: false },
          ];
          for (const [optionIndex, option] of options.entries()) {
            await prisma.quizOption.create({
              data: {
                questionId: question.id,
                optionKey: String.fromCharCode(97 + optionIndex),
                isCorrect: option.isCorrect,
                order: optionIndex + 1,
                translations: {
                  create: [
                    { locale: "en", label: option.en },
                    { locale: "am", label: option.am },
                  ],
                },
              },
            });
          }
        }
      }
    }
  }

  for (const [number, meta] of Object.entries(moduleEnglishTitles)) {
    const moduleId = modulesByNumber.get(Number(number));
    if (!moduleId) continue;
    await prisma.moduleTranslation.upsert({
      where: { moduleId_locale: { moduleId, locale: "en" } },
      update: { title: meta.title, description: meta.description },
      create: {
        moduleId,
        locale: "en",
        title: meta.title,
        description: meta.description,
      },
    });
  }

  const inflowSlugs = inflowLessonSeeds.map((seedItem) => inflowSlug(seedItem.file));
  const existingInflowLessons = await prisma.lesson.findMany({
    where: { slug: { in: inflowSlugs }, module: { courseId: course.id } },
    select: { id: true, translations: { select: { locale: true } } },
  });
  const incompleteInflowIds = new Set(
    existingInflowLessons
      .filter((lesson) => {
        const locales = new Set(lesson.translations.map((translation) => translation.locale));
        return !locales.has("en") || !locales.has("am");
      })
      .map((lesson) => lesson.id),
  );
  if (incompleteInflowIds.size > 0) {
    for (const moduleId of modulesByNumber.values()) {
      const moduleRow = await prisma.learningModule.findUnique({
        where: { id: moduleId },
        select: { cardFlow: true },
      });
      if (!Array.isArray(moduleRow?.cardFlow)) continue;
      const filtered = moduleRow.cardFlow.filter((card) => {
        if (card === null || typeof card !== "object" || Array.isArray(card)) return true;
        const lessonId = (card as Record<string, unknown>).lessonId;
        return typeof lessonId !== "string" || !incompleteInflowIds.has(lessonId);
      });
      if (filtered.length === moduleRow.cardFlow.length) continue;
      const cards = filtered.map((card, index) =>
        card !== null && typeof card === "object" && !Array.isArray(card)
          ? { ...(card as Record<string, unknown>), order: index + 1 }
          : card,
      );
      await prisma.learningModule.update({
        where: { id: moduleId },
        data: { cardFlow: cards },
      });
    }
    await prisma.lesson.deleteMany({ where: { id: { in: [...incompleteInflowIds] } } });
  }

  const inflowLessonIds = new Set(existingInflowLessons.map((lesson) => lesson.id));
  const moduleCards = new Map<number, Array<Record<string, unknown>>>();
  const preservedCardIds = new Map<string, string>();
  for (const [moduleNumber, moduleId] of modulesByNumber) {
    const moduleRow = await prisma.learningModule.findUnique({
      where: { id: moduleId },
      select: { cardFlow: true },
    });
    const cards: Array<Record<string, unknown>> = [];
    for (const rawCard of Array.isArray(moduleRow?.cardFlow) ? moduleRow.cardFlow : []) {
      if (rawCard === null || typeof rawCard !== "object" || Array.isArray(rawCard)) {
        continue;
      }
      const card = rawCard as Record<string, unknown>;
      const lessonId = typeof card.lessonId === "string" ? card.lessonId : null;
      if (lessonId && inflowLessonIds.has(lessonId)) {
        const key = `${lessonId}:${String(card.type ?? "LESSON")}`;
        if (typeof card.id === "string") preservedCardIds.set(key, card.id);
        continue;
      }
      cards.push(card);
    }
    moduleCards.set(moduleNumber, cards);
  }

  const inflowOrder = new Map<number, number>();
  for (const seedItem of inflowLessonSeeds) {
    const moduleId = modulesByNumber.get(seedItem.module);
    const topicId = topicsBySlug.get(seedItem.topic);
    if (!moduleId) throw new Error(`Unknown module for ${seedItem.file}`);
    if (!topicId) throw new Error(`Unknown topic for ${seedItem.file}`);
    const slug = inflowSlug(seedItem.file);
    const nextOrder = 4 + (inflowOrder.get(seedItem.module) ?? 0) + 1;
    inflowOrder.set(seedItem.module, nextOrder - 4);
    const english = loadInflowLesson("output", seedItem.file, true);
    const amharic = loadInflowLesson("output_am", seedItem.file, false);
    if (english.sentences.length !== amharic.sentences.length) {
      throw new Error(`English and Amharic sentence count mismatch for ${seedItem.file}`);
    }
    const takeawayIndex = pickSentenceIndex(english.sentences, "takeaway");
    const practiceIndex = pickSentenceIndex(english.sentences, "practice", takeawayIndex);
    const takeaway = {
      en: english.sentences[takeawayIndex],
      am: amharic.sentences[takeawayIndex],
    };
    const practice = {
      en: english.sentences[practiceIndex],
      am: amharic.sentences[practiceIndex],
    };
    const reflection = {
      en: `How can you use what you learned in “${english.title}” in your daily life this week?`,
      am: `በዚህ ሳምንት «${amharic.title}» ከተማሩት ሐሳብ በዕለታዊ ሕይወትዎ ላይ እንዴት መጠቀም ይችላሉ?`,
    };
    const words = english.sentences.join(" ").split(/\s+/).filter(Boolean).length;
    const estimatedDuration = Math.max(3, Math.ceil(words / 150));
    const lesson = await prisma.lesson.upsert({
      where: { moduleId_slug: { moduleId, slug } },
      update: {
        order: nextOrder,
        estimatedDuration,
        status: ContentStatus.PUBLISHED,
        contentVersion: 1,
      },
      create: {
        moduleId,
        slug,
        order: nextOrder,
        estimatedDuration,
        status: ContentStatus.PUBLISHED,
        contentVersion: 1,
      },
    });
    const lessonContentByLocale = {
      en: { title: english.title, sentences: english.sentences, takeaway: takeaway.en, reflection: reflection.en },
      am: { title: amharic.title, sentences: amharic.sentences, takeaway: takeaway.am, reflection: reflection.am },
    };
    for (const locale of ["en", "am"] as const) {
      const lessonContent = lessonContentByLocale[locale];
      const contentBlocks = [
        ...lessonContent.sentences.map((text) => ({ type: "text", text })),
        { type: "takeaway", text: lessonContent.takeaway },
        { type: "reflection", text: lessonContent.reflection },
      ];
      await prisma.lessonTranslation.upsert({
        where: { lessonId_locale: { lessonId: lesson.id, locale } },
        update: {
          title: lessonContent.title,
          introduction: null,
          contentBlocks,
          keyTakeaway: lessonContent.takeaway,
        },
        create: {
          lessonId: lesson.id,
          locale,
          title: lessonContent.title,
          introduction: null,
          contentBlocks,
          keyTakeaway: lessonContent.takeaway,
        },
      });
    }

    const quizTitle = `Quiz · ${english.title}`;
    const amQuizTitle = `ኩዊዝ · ${amharic.title}`;
    const quiz = await prisma.quiz.upsert({
      where: { lessonId_version: { lessonId: lesson.id, version: 1 } },
      update: {
        title: quizTitle,
        passingScore: 70,
        status: ContentStatus.PUBLISHED,
        configuration: {
          feedback: "after_submission",
          showExplanations: true,
          randomizeQuestions: false,
          randomizeOptions: false,
        },
      },
      create: {
        lessonId: lesson.id,
        title: quizTitle,
        version: 1,
        passingScore: 70,
        status: ContentStatus.PUBLISHED,
        configuration: {
          feedback: "after_submission",
          showExplanations: true,
          randomizeQuestions: false,
          randomizeOptions: false,
        },
      },
    });
    const quizQuestions = inflowQuizSeeds[seedItem.file] ?? [
      {
        en: {
          questionText: `What is the main idea of “${english.title}”?`,
          options: [takeaway.en, practice.en, reflection.en],
          correctIndex: 0,
          explanation: takeaway.en,
        },
        am: {
          questionText: `የ«${amharic.title}» ዋና ሐሳብ ምንድን ነው?`,
          options: [takeaway.am, practice.am, reflection.am],
          correctIndex: 0,
          explanation: takeaway.am,
        },
      },
      {
        en: {
          questionText: `Which idea from “${english.title}” can you try in your daily life?`,
          options: [practice.en, takeaway.en, reflection.en],
          correctIndex: 0,
          explanation: practice.en,
        },
        am: {
          questionText: `ከ«${amharic.title}» ትምህርት ውስጥ የትኛውን ሐሳብ በዕለታዊ ሕይወትዎ ላይ መሞከር ይችላሉ?`,
          options: [practice.am, takeaway.am, reflection.am],
          correctIndex: 0,
          explanation: practice.am,
        },
      },
    ];
    const staleQuizQuestions = await prisma.quizQuestion.findMany({
      where: { quizId: quiz.id, order: { gt: quizQuestions.length } },
      select: { id: true },
    });
    const staleQuizIds = staleQuizQuestions.map((item) => item.id);
    if (staleQuizIds.length > 0) {
      await prisma.quizAnswer.deleteMany({ where: { questionId: { in: staleQuizIds } } });
      await prisma.quizQuestion.deleteMany({ where: { id: { in: staleQuizIds } } });
    }
    for (const [questionIndex, quizQuestion] of quizQuestions.entries()) {
      const order = questionIndex + 1;
      const question = await prisma.quizQuestion.upsert({
        where: { quizId_order: { quizId: quiz.id, order } },
        update: {
          questionType: "SINGLE_CHOICE",
          points: 1,
          configuration: { difficulty: "foundational" },
        },
        create: {
          quizId: quiz.id,
          questionType: "SINGLE_CHOICE",
          order,
          points: 1,
          configuration: { difficulty: "foundational" },
        },
      });
      for (const locale of ["en", "am"] as const) {
        await prisma.quizQuestionTranslation.upsert({
          where: { questionId_locale: { questionId: question.id, locale } },
          update: {
            questionText: quizQuestion[locale].questionText,
            explanation: quizQuestion[locale].explanation,
          },
          create: {
            questionId: question.id,
            locale,
            questionText: quizQuestion[locale].questionText,
            explanation: quizQuestion[locale].explanation,
          },
        });
      }
      await prisma.quizOption.deleteMany({ where: { questionId: question.id } });
      for (const [optionIndex, optionKey] of ["a", "b", "c", "d", "e"].entries()) {
        if (optionIndex >= quizQuestion.en.options.length) break;
        await prisma.quizOption.create({
          data: {
            questionId: question.id,
            optionKey,
            isCorrect: optionIndex === quizQuestion.en.correctIndex,
            order: optionIndex + 1,
            translations: {
              create: [
                { locale: "en", label: quizQuestion.en.options[optionIndex] },
                { locale: "am", label: quizQuestion.am.options[optionIndex] },
              ],
            },
          },
        });
      }
    }

    await prisma.moduleTopic.upsert({
      where: { moduleId_topicId: { moduleId, topicId } },
      update: {},
      create: { moduleId, topicId },
    });
    const cards = moduleCards.get(seedItem.module) ?? [];
    moduleCards.set(seedItem.module, cards);
    const addCard = (
      type: "LESSON" | "REFLECTION" | "QUIZ",
      baseTitle: string,
      baseDescription: string,
      translations: Array<{ locale: "en" | "am"; title: string; description: string }>,
      reference: { lessonId?: string; quizId?: string },
    ) => {
      const id = preservedCardIds.get(`${lesson.id}:${type}`) ?? randomUUID();
      cards.push({
        id,
        type,
        order: cards.length + 1,
        title: baseTitle.slice(0, 160),
        description: baseDescription,
        translations: translations.map((item) => ({
          ...item,
          title: item.title.slice(0, 160),
        })),
        ...reference,
      });
    };
    addCard(
      "LESSON",
      english.title,
      "",
      [
        { locale: "en", title: english.title, description: "" },
        { locale: "am", title: amharic.title, description: "" },
      ],
      { lessonId: lesson.id },
    );
    addCard(
      "REFLECTION",
      `ራስ-ነጸብራቅ · ${amharic.title}`,
      reflection.am,
      [
        { locale: "en", title: `Reflection · ${english.title}`, description: reflection.en },
        { locale: "am", title: `ራስ-ነጸብራቅ · ${amharic.title}`, description: reflection.am },
      ],
      { lessonId: lesson.id },
    );
    addCard(
      "QUIZ",
      quizTitle,
      "",
      [
        { locale: "en", title: quizTitle, description: "" },
        { locale: "am", title: amQuizTitle, description: "" },
      ],
      { quizId: quiz.id, lessonId: lesson.id },
    );
    await prisma.learningModule.update({
      where: { id: moduleId },
      data: { cardFlow: cards },
    });
  }

  for (const topicSeed of topicSeeds) {
    const topicId = topicsBySlug.get(topicSeed.slug);
    if (!topicId) continue;
    for (const moduleNumber of topicSeed.modules) {
      const moduleId = modulesByNumber.get(moduleNumber);
      if (!moduleId) continue;
      await prisma.moduleTopic.upsert({
        where: { moduleId_topicId: { moduleId, topicId } },
        update: {},
        create: { moduleId, topicId },
      });
    }
  }

  const assessment = await prisma.assessmentDefinition.upsert({
    where: { assessmentType_version: { assessmentType: "attention_self_reflection", version: 1 } },
    update: {
      title: "Attention and self-regulation reflection",
      description: "A structured six-month self-reflection about attention, activity, emotional regulation, and daily impact. This is not a diagnostic test.",
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
      scoringConfiguration: {
        dimensions: [
          { key: "inattention", sectionKey: "inattention", maxScore: 36, label: "Attention experiences" },
          { key: "hyperactivity", sectionKey: "hyperactivity", maxScore: 36, label: "Activity and impulse experiences" },
          { key: "emotional", sectionKey: "emotional", maxScore: 24, label: "Emotional regulation experiences" },
        ],
        functionalImpactSectionKey: "functional_impact",
        contextSectionKey: "context",
        disclaimer: "This self-reflection is educational and is not a diagnosis. Only a qualified professional can assess and diagnose ADHD.",
      },
    },
    create: {
      title: "Attention and self-regulation reflection",
      description: "A structured six-month self-reflection about attention, activity, emotional regulation, and daily impact. This is not a diagnostic test.",
      assessmentType: "attention_self_reflection",
      version: 1,
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
      scoringConfiguration: {
        dimensions: [
          { key: "inattention", sectionKey: "inattention", maxScore: 36, label: "Attention experiences" },
          { key: "hyperactivity", sectionKey: "hyperactivity", maxScore: 36, label: "Activity and impulse experiences" },
          { key: "emotional", sectionKey: "emotional", maxScore: 24, label: "Emotional regulation experiences" },
        ],
        functionalImpactSectionKey: "functional_impact",
        contextSectionKey: "context",
        disclaimer: "This self-reflection is educational and is not a diagnosis. Only a qualified professional can assess and diagnose ADHD.",
      },
    },
  });

  for (const sectionSeed of assessmentSections) {
    const sectionData = {
      assessmentId: assessment.id,
      key: sectionSeed.key,
      title: sectionSeed.title,
      description: sectionSeed.description,
      order: sectionSeed.order,
    };
    await prisma.assessmentSection.upsert({
      where: { assessmentId_order: { assessmentId: assessment.id, order: sectionSeed.order } },
      update: {
        key: sectionSeed.key,
        title: sectionSeed.title,
        description: sectionSeed.description,
      },
      create: sectionData,
    });
    const section = await prisma.assessmentSection.findUniqueOrThrow({
      where: { assessmentId_order: { assessmentId: assessment.id, order: sectionSeed.order } },
    });
    await prisma.assessmentSectionTranslation.deleteMany({ where: { sectionId: section.id } });
    await prisma.assessmentSectionTranslation.createMany({
      data: [
        { sectionId: section.id, locale: "en", title: sectionSeed.title, description: sectionSeed.description },
        { sectionId: section.id, locale: "am", title: sectionSeed.titleAm, description: sectionSeed.descriptionAm },
      ],
    });

    for (const [questionIndex, questionSeed] of sectionSeed.questions.entries()) {
      const [questionKey, englishText, amharicText, providedOptions] = questionSeed as [
        string,
        string,
        string,
        Array<{ key: string; en: string; am: string; score?: number }>?,
      ];
      const optionSeed = providedOptions ?? frequencyOptions;
      const question = await prisma.assessmentQuestion.upsert({
        where: { sectionId_questionKey: { sectionId: section.id, questionKey } },
        update: {
          questionType: optionSeed === frequencyOptions ? "FREQUENCY" : "SINGLE_CHOICE",
          isRequired: sectionSeed.key !== "context",
          order: questionIndex + 1,
          scoringWeight: 1,
        },
        create: {
          sectionId: section.id,
          questionKey,
          questionType: optionSeed === frequencyOptions ? "FREQUENCY" : "SINGLE_CHOICE",
          isRequired: sectionSeed.key !== "context",
          order: questionIndex + 1,
          scoringWeight: 1,
        },
      });
      await prisma.assessmentQuestionTranslation.deleteMany({ where: { questionId: question.id } });
      await prisma.assessmentQuestionTranslation.createMany({
        data: [
          { questionId: question.id, locale: "en", questionText: englishText },
          { questionId: question.id, locale: "am", questionText: amharicText },
        ],
      });
      for (const [optionIndex, option] of optionSeed.entries()) {
        await prisma.assessmentOption.upsert({
          where: { questionId_optionKey: { questionId: question.id, optionKey: option.key } },
          update: { score: option.score ?? 0, order: optionIndex + 1 },
          create: {
            questionId: question.id,
            optionKey: option.key,
            score: option.score ?? 0,
            order: optionIndex + 1,
          },
        });
        const optionRecord = await prisma.assessmentOption.findUniqueOrThrow({
          where: { questionId_optionKey: { questionId: question.id, optionKey: option.key } },
        });
        await prisma.assessmentOptionTranslation.deleteMany({ where: { optionId: optionRecord.id } });
        await prisma.assessmentOptionTranslation.createMany({
          data: [
            { optionId: optionRecord.id, locale: "en", label: option.en },
            { optionId: optionRecord.id, locale: "am", label: option.am },
          ],
        });
      }
    }
  }

  for (const quizSeed of seedQuizzes) {
    const lesson = await prisma.lesson.findFirst({
      where: { slug: quizSeed.lessonKey, module: { courseId: course.id } },
      select: { id: true },
    });
    if (!lesson) continue;
    const quiz = await prisma.quiz.upsert({
      where: { lessonId_version: { lessonId: lesson.id, version: 2 } },
      update: {
        title: quizSeed.title,
        passingScore: quizSeed.passingScore,
        status: ContentStatus.PUBLISHED,
        configuration: {
          feedback: "after_submission",
          showExplanations: true,
          randomizeQuestions: false,
          randomizeOptions: false,
        },
      },
      create: {
        lessonId: lesson.id,
        title: quizSeed.title,
        version: 2,
        passingScore: quizSeed.passingScore,
        status: ContentStatus.PUBLISHED,
        configuration: {
          feedback: "after_submission",
          showExplanations: true,
          randomizeQuestions: false,
          randomizeOptions: false,
        },
      },
    });
    const attempts = await prisma.quizAttempt.count({ where: { quizId: quiz.id } });
    if (attempts > 0) continue;
    await prisma.quizQuestion.deleteMany({ where: { quizId: quiz.id } });
    for (const [questionIndex, questionSeed] of quizSeed.questions.entries()) {
      const question = await prisma.quizQuestion.create({
        data: {
          quizId: quiz.id,
          questionType: questionSeed.type,
          order: questionIndex + 1,
          points: questionSeed.points,
          configuration: { difficulty: "foundational" },
          translations: {
            create: [
              { locale: "en", questionText: questionSeed.en, explanation: questionSeed.explanationEn },
              { locale: "am", questionText: questionSeed.am, explanation: questionSeed.explanationAm },
            ],
          },
          options: {
            create: questionSeed.options.map(([optionKey, en, am, isCorrect], optionIndex) => ({
              optionKey,
              isCorrect,
              order: optionIndex + 1,
              translations: {
                create: [
                  { locale: "en", label: en },
                  { locale: "am", label: am },
                ],
              },
            })),
          },
        },
      });
      void question;
    }
  }

  const modulesForFlow = await prisma.learningModule.findMany({
    where: { courseId: course.id },
    orderBy: { order: "asc" },
    include: {
      lessons: {
        orderBy: { order: "asc" },
        include: {
          translations: true,
          quizzes: {
            where: { status: ContentStatus.PUBLISHED },
            orderBy: { version: "desc" },
            take: 1,
            select: { id: true },
          },
        },
      },
    },
  });

  for (const module of modulesForFlow) {
    const cards: Array<Record<string, unknown>> = [];
    for (const lesson of module.lessons) {
      const amharic = lesson.translations.find((translation) => translation.locale === "am");
      const english = lesson.translations.find((translation) => translation.locale === "en");
      if (!amharic || !english) {
        throw new Error(`Lesson ${lesson.slug} is missing an Amharic or English translation.`);
      }
      const blockText = (
        translation: typeof amharic,
        type: "reflection" | "exercise",
      ) => {
        const blocks = Array.isArray(translation.contentBlocks)
          ? (translation.contentBlocks as Array<{ type?: string; text?: string }>)
          : [];
        return blocks
          .filter((block) => block.type === type && typeof block.text === "string")
          .map((block) => block.text!.trim())
          .filter(Boolean)
          .join("\n\n");
      };
      const reflection = {
        am: blockText(amharic, "reflection"),
        en: blockText(english, "reflection"),
      };
      const strategy = {
        am: blockText(amharic, "exercise"),
        en: blockText(english, "exercise"),
      };
      const quiz = lesson.quizzes[0];
      const addCard = (
        type: "LESSON" | "REFLECTION" | "BRAIN_HACK" | "QUIZ",
        content: { amTitle: string; enTitle: string; amDescription: string; enDescription: string },
        reference?: { lessonId?: string; quizId?: string },
      ) => {
        const order = cards.length + 1;
        const amTitle = content.amTitle.slice(0, 160);
        const enTitle = content.enTitle.slice(0, 160);
        const amDescription = content.amDescription.slice(0, 2000);
        const enDescription = content.enDescription.slice(0, 2000);
        cards.push({
          id: randomUUID(),
          type,
          order,
          title: amTitle,
          description: amDescription,
          translations: [
            { locale: "en", title: enTitle, description: enDescription },
            { locale: "am", title: amTitle, description: amDescription },
          ],
          ...reference,
        });
      };
      addCard(
        "LESSON",
        {
          amTitle: amharic.title,
          enTitle: english.title,
          amDescription: amharic.introduction ?? "",
          enDescription: english.introduction ?? "",
        },
        { lessonId: lesson.id },
      );
      if (reflection.am && reflection.en) {
        addCard("REFLECTION", {
          amTitle: `ራስ-ነጸብራቅ · ${amharic.title}`,
          enTitle: `Reflection · ${english.title}`,
          amDescription: reflection.am,
          enDescription: reflection.en,
        });
      }
      if (strategy.am && strategy.en) {
        addCard("BRAIN_HACK", {
          amTitle: `ተግባራዊ ልምምድ · ${amharic.title}`,
          enTitle: `Practical exercise · ${english.title}`,
          amDescription: strategy.am,
          enDescription: strategy.en,
        }, { lessonId: lesson.id });
      }
      if (quiz) {
        addCard(
          "QUIZ",
          {
            amTitle: `ኩዊዝ · ${amharic.title}`,
            enTitle: `Quiz · ${english.title}`,
            amDescription: "",
            enDescription: "",
          },
          { quizId: quiz.id },
        );
      }
    }
    await prisma.learningModule.update({
      where: { id: module.id },
      data: { cardFlow: cards },
    });
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    const admin = await prisma.user.upsert({
      where: { email: adminEmail.toLowerCase() },
      update: { passwordHash },
      create: {
        email: adminEmail.toLowerCase(),
        passwordHash,
        profile: { create: { displayName: "Tikuret Administrator", preferredLanguage: "en" } },
      },
    });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: adminRole.id } },
      update: {},
      create: { userId: admin.id, roleId: adminRole.id },
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
