export type DimensionKey = "inattention" | "hyperactivity" | "emotional";

export type ScoringConfiguration = {
  dimensions: Array<{
    key: DimensionKey;
    sectionKey: string;
    maxScore: number;
    label: string;
  }>;
  functionalImpactSectionKey?: string;
  contextSectionKey?: string;
  disclaimer?: string;
};

export type ScorableQuestion = {
  id: string;
  questionKey: string;
  sectionKey: string | null;
  order: number;
};

export type ScorableResponse = {
  questionId: string;
  score: number;
  answer: unknown;
};

export type DimensionResult = {
  key: DimensionKey;
  label: string;
  score: number;
  maxScore: number;
  percentage: number;
  band: "fewer" | "some" | "more";
  summary: string;
};

type Locale = "am" | "en";

const EMPTY_CONFIG: ScoringConfiguration = { dimensions: [] };

export function parseScoringConfiguration(value: unknown): ScoringConfiguration {
  if (!value || typeof value !== "object" || !("dimensions" in value)) return EMPTY_CONFIG;
  const dimensions = Array.isArray(value.dimensions) ? value.dimensions : [];
  return {
    dimensions: dimensions.flatMap((dimension) => {
      if (!dimension || typeof dimension !== "object") return [];
      const record = dimension as Record<string, unknown>;
      if (
        typeof record.key !== "string"
        || !["inattention", "hyperactivity", "emotional"].includes(record.key)
        || typeof record.sectionKey !== "string"
        || typeof record.maxScore !== "number"
        || typeof record.label !== "string"
      ) return [];
      return [{
        key: record.key as DimensionKey,
        sectionKey: record.sectionKey,
        maxScore: record.maxScore,
        label: record.label,
      }];
    }),
    functionalImpactSectionKey: typeof (value as Record<string, unknown>).functionalImpactSectionKey === "string"
      ? (value as Record<string, string>).functionalImpactSectionKey
      : undefined,
    contextSectionKey: typeof (value as Record<string, unknown>).contextSectionKey === "string"
      ? (value as Record<string, string>).contextSectionKey
      : undefined,
    disclaimer: typeof (value as Record<string, unknown>).disclaimer === "string"
      ? (value as Record<string, string>).disclaimer
      : undefined,
  };
}

export function bandFor(score: number, maxScore: number): DimensionResult["band"] {
  if (maxScore <= 0) return "fewer";
  const ratio = score / maxScore;
  if (ratio < 1 / 3) return "fewer";
  if (ratio < 2 / 3) return "some";
  return "more";
}

const summaries: Record<DimensionKey, Record<DimensionResult["band"], Record<Locale, string>>> = {
  inattention: {
    fewer: {
      en: "You reported fewer day-to-day difficulties with sustaining attention, organising tasks, or following through. Keep using the routines that already work for you.",
      am: "በትኩረት ማቆየት፣ ተግባራትን ማደራጀት ወይም ነገሮችን ማጠናቀቅ ረገድ ብዙም ችግር አላጋጠምዎትም። አሁን እየሠሩት ያለውን ልማድ መቀጠል ይጠቅማል።",
    },
    some: {
      en: "You reported some difficulties with sustaining attention, organising tasks, or following through. Practical focus and planning strategies may help on busier days.",
      am: "በትኩረት ማቆየት፣ ተግባራትን ማደራጀት ወይም ነገሮችን ማጠናቀቅ ረገድ የተወሰነ ችግር አጋጥሞዎታል። በተግባራዊ የትኩረትና የእቅድ ስልቶች በተጨናነቁ ቀናት ሊረዱዎት ይችላሉ።",
    },
    more: {
      en: "You reported more frequent difficulties with sustaining attention, organising tasks, or following through. Structured focus, planning, and environment strategies may be especially useful to explore.",
      am: "በትኩረት ማቆየት፣ ተግባራትን ማደራጀት ወይም ነገሮችን ማጠናቀቅ ረገድ ተደጋጋሚ ችግር አጋጥሞዎታል። የተዋቀሩ የትኩረት፣ የእቅድና የአካባቢ ስልቶች ለእርስዎ ጠቃሚ ሊሆኑ ይችላሉ።",
    },
  },
  hyperactivity: {
    fewer: {
      en: "You reported fewer experiences of restlessness or acting before thinking. Movement breaks and pacing may still support your energy.",
      am: "የመንቀሳቀስ ፍላጎት ወይም ከማሰብ በፊት መሥራት ብዙም አላጋጠምዎትም። የእንቅስቃሴ እረፍቶች ኃይልዎን ለማስተካከል ይጠቅማሉ።",
    },
    some: {
      en: "You reported some experiences of restlessness or impulsivity. Short movement breaks, pauses, and planning ahead may help you channel energy.",
      am: "የመንቀሳቀስ ፍላጎት ወይም ፈጣን ውሳኔ በተወሰነ መጠን አጋጥሞዎታል። አጭር የእንቅስቃሴ እረፍቶች፣ ማቆምና ማቀድ ኃይልዎን ለመምራት ይረዳሉ።",
    },
    more: {
      en: "You reported more frequent experiences of restlessness or acting before thinking. Movement, pause-and-plan routines, and supportive environments may be worth exploring.",
      am: "የመንቀሳቀስ ፍላጎት ወይም ከማሰብ በፊት መሥራት በተደጋጋሚ አጋጥሞዎታል። እንቅስቃሴ፣ ማቆምና ማቀድ እንዲሁም ደጋፊ አካባቢ መፈለግ ጠቃሚ ሊሆን ይችላል።",
    },
  },
  emotional: {
    fewer: {
      en: "You reported fewer difficulties with emotional regulation and stress. Continue noticing what helps you stay steady.",
      am: "ስሜትን ማስተናገድና ውጥረት ረገድ ብዙም ችግር አላጋጠምዎትም። ምን እንደሚረዳዎት መከታተልዎን ይቀጥሉ።",
    },
    some: {
      en: "You reported some difficulties with emotional regulation or stress. Naming feelings, small resets, and stress-management routines may help.",
      am: "ስሜትን ማስተናገድ ወይም ውጥረት ረገድ የተወሰነ ችግር አጋጥሞዎታል። ስሜትን መሰየም፣ አጭር ማደስና የውጥረት አስተዳደር ልማዶች ይረዳሉ።",
    },
    more: {
      en: "You reported more frequent difficulties with emotional regulation or stress. Emotional awareness, grounding, and support strategies may be especially valuable.",
      am: "ስሜትን ማስተናገድ ወይም ውጥረት ረገድ ተደጋጋሚ ችግር አጋጥሞዎታል። የስሜት ግንዛቤ፣ መሬት ላይ መሆን እና የድጋፍ ስልቶች በጣም ጠቃሚ ሊሆኑ ይችላሉ።",
    },
  },
};

export function computeDimensionResults(
  configuration: ScoringConfiguration,
  questions: ScorableQuestion[],
  responses: ScorableResponse[],
  locale: Locale = "en",
): DimensionResult[] {
  const scoreByQuestion = new Map(responses.map((response) => [response.questionId, response.score]));
  return configuration.dimensions.map((dimension) => {
    const sectionQuestions = questions.filter((question) => question.sectionKey === dimension.sectionKey);
    const score = sectionQuestions.reduce(
      (total, question) => total + (scoreByQuestion.get(question.id) ?? 0),
      0,
    );
    const maxScore = dimension.maxScore > 0
      ? dimension.maxScore
      : sectionQuestions.length * 4;
    const band = bandFor(score, maxScore);
    return {
      key: dimension.key,
      label: dimension.label,
      score,
      maxScore,
      percentage: maxScore === 0 ? 0 : Math.round((score / maxScore) * 100),
      band,
      summary: summaries[dimension.key][band][locale],
    };
  });
}

export type GoalRecord = {
  key: string;
  priority: number;
};

export type ModuleRecord = {
  id: string;
  slug: string;
  title: string;
};

export type RecommendationRecord = {
  targetId: string;
  reason: string;
  priority: number;
};

const goalModuleSlugs: Record<string, number[]> = {
  focus: [2, 1],
  time: [3, 5],
  learning: [2, 3],
  career: [3],
  relationships: [6],
  financial: [3, 5],
  emotional: [4],
  confidence: [7],
  health: [5],
  other: [8],
};

const goalReason: Record<string, Record<Locale, string>> = {
  focus: {
    en: "because focus and self-improvement is one of your chosen goals",
    am: "ትኩረትና ራስን ማሻሻል ከመረጡት ግቦች አንዱ ስለሆነ",
  },
  time: {
    en: "because you chose time and daily routines as a priority",
    am: "ጊዜንና የዕለት ተዕለት ልማዶችን እንደ ቅድሚያ ስለመረጡ",
  },
  learning: {
    en: "because education and learning is one of your priorities",
    am: "ትምህርትና መማር ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  career: {
    en: "because work and career development is one of your priorities",
    am: "ሥራና የሙያ እድገት ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  relationships: {
    en: "because relationships and communication is one of your priorities",
    am: "ግንኙነቶችና ውይይት ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  financial: {
    en: "because financial organisation is one of your priorities",
    am: "የገንዘብ አደረጃጀት ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  emotional: {
    en: "because emotional regulation and stress management is one of your priorities",
    am: "ስሜትን ማስተናገድና ውጥረትን ማስተዳደር ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  confidence: {
    en: "because self-acceptance and confidence is one of your priorities",
    am: "ራስን መቀበልና በራስ መተማመን ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  health: {
    en: "because a healthy lifestyle is one of your priorities",
    am: "ጤናማ የአኗኗር ዘይቤ ከቅድሚያዎችዎ አንዱ ስለሆነ",
  },
  other: {
    en: "because it connects to the personal goal you described",
    am: "ከገለጹት የግል ግብ ጋር ስለሚገናኝ",
  },
};

const dimensionModuleSlugs: Record<DimensionKey, number[]> = {
  inattention: [2, 3],
  hyperactivity: [4, 3],
  emotional: [4],
};

const dimensionReason: Record<DimensionKey, Record<DimensionResult["band"], Record<Locale, string> | null>> = {
  inattention: {
    fewer: null,
    some: {
      en: "because your reflection noted some day-to-day attention and task-follow-through challenges",
      am: "ራስ-ነጸብራቅዎ የተወሰነ የትኩረትና ተግባር ማጠናቀቅ ችግር ስለጠቆመ",
    },
    more: {
      en: "because your reflection noted frequent attention and task-follow-through challenges",
      am: "ራስ-ነጸብራቅዎ ተደጋጋሚ የትኩረትና ተግባር ማጠናቀቅ ችግር ስለጠቆመ",
    },
  },
  hyperactivity: {
    fewer: null,
    some: {
      en: "because your reflection noted some restlessness or impulsivity experiences",
      am: "ራስ-ነጸብራቅዎ የተወሰነ የመንቀሳቀስ ፍላጎት ወይም ፈጣን ውሳኔ ስለጠቆመ",
    },
    more: {
      en: "because your reflection noted frequent restlessness or impulsivity experiences",
      am: "ራስ-ነጸብራቅዎ ተደጋጋሚ የመንቀሳቀስ ፍላጎት ወይም ፈጣን ውሳኔ ስለጠቆመ",
    },
  },
  emotional: {
    fewer: null,
    some: {
      en: "because your reflection noted some emotional regulation or stress experiences",
      am: "ራስ-ነጸብራቅዎ የተወሰነ የስሜት ማስተናገድ ወይም ውጥረት ስለጠቆመ",
    },
    more: {
      en: "because your reflection noted frequent emotional regulation or stress experiences",
      am: "ራስ-ነጸብራቅዎ ተደጋጋሚ የስሜት ማስተናገድ ወይም ውጥረት ስለጠቆመ",
    },
  },
};

export function buildRecommendations(input: {
  goals: GoalRecord[];
  dimensions: DimensionResult[];
  modules: ModuleRecord[];
  locale?: Locale;
}): RecommendationRecord[] {
  const locale = input.locale ?? "en";
  const recommendations = new Map<string, RecommendationRecord>();
  const moduleByNumber = new Map(
    input.modules.map((module) => [Number(module.slug.replace("module-", "")), module]),
  );

  const add = (moduleNumber: number, reason: string, priority: number) => {
    const module = moduleByNumber.get(moduleNumber);
    if (!module) return;
    const existing = recommendations.get(module.id);
    if (existing && existing.priority >= priority) return;
    recommendations.set(module.id, {
      targetId: module.id,
      reason: locale === "am"
        ? `${module.title} የተመከረው ${reason}።`
        : `${module.title} is suggested ${reason}.`,
      priority,
    });
  };

  for (const goal of input.goals) {
    const reason = (goalReason[goal.key] ?? goalReason.other)[locale];
    for (const moduleNumber of goalModuleSlugs[goal.key] ?? goalModuleSlugs.other) {
      add(moduleNumber, reason, 4 - goal.priority);
    }
  }

  for (const dimension of input.dimensions) {
    const reason = dimensionReason[dimension.key][dimension.band]?.[locale];
    if (!reason) continue;
    for (const moduleNumber of dimensionModuleSlugs[dimension.key]) {
      add(moduleNumber, reason, dimension.band === "more" ? 4 : 3);
    }
  }

  const highestImpact = input.dimensions.some((dimension) => dimension.band === "more");
  if (highestImpact) {
    add(
      8,
      locale === "am"
        ? "በርካታ የራስ-ሪፖርት ፍላጎቶች የግል የሕይወት እቅድ ሊጠቅሙ ስለሚችሉ"
        : "because several self-reported needs may benefit from a personal life plan",
      4,
    );
  }

  // Everyone starts with the foundational understanding module.
  add(
    1,
    locale === "am"
      ? "ትኩረትን ለመረዳትና ስልቶችን ለመምረጥ እንደ መሠረት"
      : "as a foundation for understanding attention and choosing strategies",
    1,
  );

  return [...recommendations.values()].sort((a, b) => b.priority - a.priority);
}

export function buildStrengths(dimensions: DimensionResult[], locale: Locale = "en"): string[] {
  const strengths: string[] = [];
  for (const dimension of dimensions) {
    if (dimension.band !== "fewer") continue;
    if (dimension.key === "inattention") {
      strengths.push(locale === "am"
        ? "በትኩረት ማቆየትና ተግባርን ማጠናቀቅ ረገድ ብዙም ችግር እንዳላጋጠምዎት ገልጸዋል።"
        : "You reported fewer difficulties sustaining attention and following through on tasks.");
    } else if (dimension.key === "hyperactivity") {
      strengths.push(locale === "am"
        ? "የመንቀሳቀስ ፍላጎት ወይም ከማሰብ በፊት መሥራት ብዙም እንዳላጋጠምዎት ገልጸዋል።"
        : "You reported fewer experiences of restlessness or acting before thinking.");
    } else {
      strengths.push(locale === "am"
        ? "ስሜትን ማስተናገድና ውጥረት ረገድ ብዙም ችግር እንዳላጋጠምዎት ገልጸዋል።"
        : "You reported fewer difficulties with emotional regulation and stress.");
    }
  }
  strengths.push(locale === "am"
    ? "ይህን ራስ-ነጸብራቅ መጨረስ ራስን ለመረዳትና ለራስ መከላከል የሚደረግ ተግባራዊ እርምጃ ነው።"
    : "Completing this reflection is itself a practical step in self-understanding and self-advocacy.");
  return strengths;
}
