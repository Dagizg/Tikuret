const titles: Array<Array<{ en: string; am: string }>> = [
  [
    { en: "Understand ADHD", am: "ADHDን መረዳት" },
    { en: "Inside the ADHD Brain", am: "የADHD አእምሮን መረዳት" },
    { en: "Recognize ADHD Patterns", am: "የADHD ምልክቶችን ለይ" },
    { en: "ADHD Through Life", am: "ADHD በዕለት ተዕለት ሕይወት" },
  ],
  [
    { en: "Know Your Attention", am: "ትኩረትህን እወቅ" },
    { en: "Focus in Short Bursts", am: "በአጭር ጊዜ ትኩረት" },
    { en: "Return After Distraction", am: "ትኩረት ሲበተን ተመለስ" },
    { en: "Shape Your Focus Space", am: "ለትኩረት የሚረዳ አካባቢ" },
  ],
  [
    { en: "Reclaim Your Time", am: "ጊዜህን መልሰህ ተቆጣጠር" },
    { en: "Combat Time Blindness", am: "የጊዜ ግንዛቤን አጠናክር" },
    { en: "Break Big Tasks Down", am: "ትልቅ ሥራን ክፈል" },
    { en: "Make Starting Easier", am: "ሥራን መጀመር አቅልል" },
  ],
  [
    { en: "Name What You Feel", am: "ስሜትህን ለይ" },
    { en: "Ease Stress", am: "ጭንቀትን አሳንስ" },
    { en: "Pause Before Reacting", am: "ከመመለስህ በፊት ቆም" },
    { en: "Learn From Setbacks", am: "ከውድቀት ተማር" },
  ],
  [
    { en: "Build Habits That Stick", am: "የሚጸኑ ልማዶችን ገንባ" },
    { en: "Start and End Your Day", am: "ቀንህን በሥርዓት ጀምርና ጨርስ" },
    { en: "Care for Your Body", am: "ሰውነትህን ተንከባከብ" },
    { en: "Get Back on Track", am: "ከመቋረጥ በኋላ ተመለስ" },
  ],
  [
    { en: "Understand ADHD in Relationships", am: "ADHDን በግንኙነት ውስጥ መረዳት" },
    { en: "Listen and Stay Present", am: "አዳምጥና በውይይት ተሳተፍ" },
    { en: "Set Boundaries, Repair Conflict", am: "ድንበር አድርግና ግጭትን ፍታ" },
    { en: "Build Your Support Network", am: "የድጋፍ አውታር ገንባ" },
  ],
  [
    { en: "Break the Self-Blame Cycle", am: "ራስን መውቀስ አቁም" },
    { en: "Notice Your Strengths", am: "ጥንካሬዎችህን ለይ" },
    { en: "Choose Goals That Matter", am: "ትርጉም ያላቸው ግቦችን ምረጥ" },
    { en: "Build Your Own Path", am: "የራስህን መንገድ ገንባ" },
  ],
  [
    { en: "Understand Your Needs", am: "ፈተናዎችህንና ፍላጎቶችህን አጠቃልል" },
    { en: "Design a Daily Routine", am: "የግል ዕለታዊ ሥርዓት አዘጋጅ" },
    { en: "Plan for Support and Setbacks", am: "የድጋፍና የአደጋ ጊዜ ዕቅድ አዘጋጅ" },
    { en: "Make a 30-Day Plan", am: "የ30 ቀን የግል እቅድ ገንባ" },
  ],
];

export function lessonGroupTitle(
  moduleOrder: number,
  lessonOrder: number,
  locale: string,
  fallback: string,
) {
  const title = titles[moduleOrder - 1]?.[lessonOrder - 1];
  return title ? (locale === "en" ? title.en : title.am) : fallback;
}
