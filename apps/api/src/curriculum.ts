export type LessonBlock =
  | { type: "objectives"; items: string[] }
  | { type: "text"; text: string }
  | { type: "example"; text: string }
  | { type: "exercise"; text: string }
  | { type: "reflection"; text: string }
  | { type: "takeaway"; text: string }
  | {
      type: "knowledge_check";
      questions: Array<{ prompt: string; answer: string }>;
    };

export type CurriculumLesson = {
  key: string;
  title: string;
  blocks: LessonBlock[];
};

export type CurriculumModule = {
  number: number;
  title: string;
  objective: string;
  lessons: CurriculumLesson[];
};

function cleanParagraphs(markdown: string): string[] {
  return markdown
    .split(/\n\s*\n/)
    .map((paragraph) =>
      paragraph
        .split("\n")
        .map((line) => line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, "").trim())
        .filter(Boolean)
        .join("\n")
        .replace(/\*\*/g, "")
        .trim(),
    )
    .filter(Boolean);
}

function parseSection(label: string, value: string): LessonBlock[] {
  const content = value.trim();
  if (!content) return [];

  if (label.includes("የትምህርቱ ዋና ዓላማዎች")) {
    return [{ type: "objectives", items: cleanParagraphs(content) }];
  }
  if (label.includes("ተግባራዊ")) {
    return cleanParagraphs(content).map((text) => ({ type: "exercise", text }));
  }
  if (label.includes("ራስ-ነጸብራቅ")) {
    return cleanParagraphs(content).map((text) => ({
      type: "reflection",
      text,
    }));
  }
  if (label.includes("ዋና መልዕክት")) {
    return cleanParagraphs(content).map((text) => ({ type: "takeaway", text }));
  }
  if (label.includes("እውቀት ማረጋገጫ")) {
    const questions = content
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const answerMatch = line.match(/\*\*መልስ፡\s*(.*?)\*\*/);
        const prompt = line
          .replace(/^\d+\.\s*/, "")
          .replace(/\s*\*\*መልስ፡.*?\*\*/, "")
          .replace(/\*\*/g, "")
          .trim();
        return { prompt, answer: answerMatch?.[1]?.trim() ?? "" };
      })
      .filter((question) => question.prompt.length > 0);
    return questions.length ? [{ type: "knowledge_check", questions }] : [];
  }
  if (label.includes("ምሳሌ")) {
    return cleanParagraphs(content).map((text) => ({ type: "example", text }));
  }
  return cleanParagraphs(content).map((text) => ({ type: "text", text }));
}

export function parseCurriculum(markdown: string): CurriculumModule[] {
  const source = markdown.replace(/\r\n/g, "\n");
  const moduleHeaders = [...source.matchAll(/^#\s*ሞጁል\s*(\d+)፡\s*(.+)$/gm)];

  return moduleHeaders.map((moduleHeader, index) => {
    const moduleStart = moduleHeader.index ?? 0;
    const end = moduleHeaders[index + 1]?.index ?? source.length;
    const moduleContent = source.slice(moduleStart, end);
    const number = Number(moduleHeader[1]);
    const lessonHeaders = [
      ...moduleContent.matchAll(/^##\s+(\d+\.\d+)\s+(.+)$/gm),
    ];
    const preface = moduleContent.slice(
      moduleHeader[0].length,
      lessonHeaders[0]?.index ?? moduleContent.length,
    );
    const objective =
      preface.match(/\*\*የሞጁሉ ዓላማ፡\*\*\s*([^\n]+)/)?.[1]?.trim() ?? "";

    const lessons = lessonHeaders.map((lessonHeader, lessonIndex) => {
      const lessonStart = lessonHeader.index ?? 0;
      const lessonEnd =
        lessonHeaders[lessonIndex + 1]?.index ?? moduleContent.length;
      const lessonContent = moduleContent.slice(lessonStart, lessonEnd);
      const sections = [...lessonContent.matchAll(/^###\s+(.+)$/gm)];
      const blocks: LessonBlock[] = [];

      for (
        let sectionIndex = 0;
        sectionIndex < sections.length;
        sectionIndex += 1
      ) {
        const section = sections[sectionIndex];
        const contentStart = (section.index ?? 0) + section[0].length;
        const contentEnd =
          sections[sectionIndex + 1]?.index ?? lessonContent.length;
        blocks.push(
          ...parseSection(
            section[1].trim(),
            lessonContent.slice(contentStart, contentEnd),
          ),
        );
      }

      return {
        key: lessonHeader[1],
        title: lessonHeader[2].trim(),
        blocks,
      };
    });

    return {
      number,
      title: moduleHeader[2].trim(),
      objective,
      lessons,
    };
  });
}
