/**
 * English OCR lessons from Tikuret, grouped by Tikuret module and topic.
 * `file` is the base name in services/ocr/output (without .txt).
 */
export type InflowLessonSeed = {
  file: string;
  module: number;
  topic: string;
};

export const inflowLessonSeeds: InflowLessonSeed[] = [
  // Module 1: Understanding ADHD (5 lessons)
  { file: "What_is_adult_ADHD", module: 1, topic: "adhd-challenges" },
  { file: "Get_to_know_your_brain", module: 1, topic: "adhd-challenges" },
  { file: "Cognitive_behavioral_therapy_for_ADHD", module: 1, topic: "mental-health" },
  { file: "Make_smart_medication_choices", module: 1, topic: "mental-health" },
  { file: "School", module: 1, topic: "school-and-family" },

  // Module 2: Attention and Organization (3 lessons)
  { file: "Organization", module: 2, topic: "organization" },
  { file: "Focus_on_what_matters", module: 2, topic: "productivity" },
  { file: "Create_a_Not_To_Do_List", module: 2, topic: "organization" },

  // Module 3: Planning and Priorities (3 lessons)
  { file: "Never_be_late_again", module: 3, topic: "productivity" },
  { file: "Launchpad", module: 3, topic: "daily-routines" },
  { file: "Do_the_hard_thing_first", module: 3, topic: "daily-routines" },

  // Module 4: Managing Emotions and Stress (10 lessons)
  { file: "Manage_angry_outbursts", module: 4, topic: "mental-health" },
  { file: "Face_your_anxiety", module: 4, topic: "mental-health" },
  { file: "Fact_check_the_feeling_of_shame", module: 4, topic: "mental-health" },
  { file: "Stop_mind_reading", module: 4, topic: "mental-health" },
  { file: "Avoid_Mind_Reading", module: 4, topic: "mental-health" },
  { file: "Develop_emotion_opposites", module: 4, topic: "mental-health" },
  { file: "Emotional_intensity_2", module: 4, topic: "mental-health" },
  { file: "Journal_about_shame", module: 4, topic: "mental-health" },
  { file: "Dogs_to_the_Rescue", module: 4, topic: "mental-health" },
  { file: "Byron_Katie_Four_Questions", module: 4, topic: "mental-health" },

  // Module 5: Habits and Routines (12 lessons)
  { file: "Atomic_Habits_by_James_Clear", module: 5, topic: "daily-routines" },
  { file: "Make_any_habit_stick", module: 5, topic: "daily-routines" },
  { file: "Tiny_habits_big_results", module: 5, topic: "daily-routines" },
  { file: "How_to_break_a_habit", module: 5, topic: "daily-routines" },
  { file: "Miles_story_Reward_yourself", module: 5, topic: "daily-routines" },
  { file: "Be_a_coach", module: 5, topic: "self-improvement" },
  { file: "State_the_cue_and_action_out_loud", module: 5, topic: "daily-routines" },
  { file: "Have_an_end_cue", module: 5, topic: "daily-routines" },
  { file: "Maintain_routines_with_ADHD", module: 5, topic: "daily-routines" },
  { file: "Take_control_of_your_morning", module: 5, topic: "daily-routines" },
  { file: "Set_Your_Intention", module: 5, topic: "daily-routines" },
  { file: "Give_Yourself_Options", module: 5, topic: "daily-routines" },

  // Module 9: Sleep and Rest (9 lessons). Displayed as module 6.
  { file: "Get_a_better_night_sleep", module: 9, topic: "lifestyle" },
  { file: "Sleep_cycles", module: 9, topic: "lifestyle" },
  { file: "ADHD_falling_asleep", module: 9, topic: "lifestyle" },
  { file: "Master_the_10_3_2_1_formula", module: 9, topic: "lifestyle" },
  { file: "10_3_2_1_0_Routine", module: 9, topic: "lifestyle" },
  { file: "Take_control_of_your_caffeine_intake", module: 9, topic: "lifestyle" },
  { file: "Binaural_Beats", module: 9, topic: "lifestyle" },
  { file: "Any_Year_of_My_Life", module: 9, topic: "lifestyle" },
  { file: "Avoid_caffeine_after_2pm", module: 9, topic: "lifestyle" },

  // Module 10: Food, Eating and Exercise (12 lessons). Displayed as module 7.
  { file: "Learn_to_love_exercise", module: 10, topic: "lifestyle" },
  { file: "Trick_yourself_into_drinking_more_water", module: 10, topic: "lifestyle" },
  { file: "Overcome_emotional_eating", module: 10, topic: "lifestyle" },
  { file: "Change_your_relationship_with_food", module: 10, topic: "lifestyle" },
  { file: "Rebuild_your_relationship_with_food", module: 10, topic: "lifestyle" },
  { file: "Get_your_eating_on_track", module: 10, topic: "lifestyle" },
  { file: "Use_the_thirds_method_to_eat_healthy", module: 10, topic: "lifestyle" },
  { file: "Consistent_eating", module: 10, topic: "lifestyle" },
  { file: "Easy_prep_food_list", module: 10, topic: "lifestyle" },
  { file: "The_Thirds_Method", module: 10, topic: "lifestyle" },
  { file: "Shopping_list_of_healthy_snacks", module: 10, topic: "lifestyle" },
  { file: "Avoid_Overeating", module: 10, topic: "lifestyle" },

  // Module 6: Relationships and Social Life (3 lessons). Displayed as module 8.
  { file: "Relationships", module: 6, topic: "relationships" },
  { file: "Impact_on_parents", module: 6, topic: "school-and-family" },
  { file: "Logistics", module: 6, topic: "school-and-family" },

  // Module 7: Self-Acceptance and Resilience (8 lessons). Displayed as module 9.
  { file: "Unpack_your_limiting_beliefs", module: 7, topic: "self-improvement" },
  { file: "Stop_fixing_yourself", module: 7, topic: "self-improvement" },
  { file: "Replace_your_shoulds_with_coulds", module: 7, topic: "self-improvement" },
  { file: "Settle_for_good_enough", module: 7, topic: "self-improvement" },
  { file: "Improve_your_skills_over_time", module: 7, topic: "self-improvement" },
  { file: "Reframe_Your_Struggles", module: 7, topic: "self-improvement" },
  { file: "Dream_Boards", module: 7, topic: "self-improvement" },
  { file: "The_Why_Journal_Unearth_Your_Real_Motivations", module: 7, topic: "self-improvement" },

  // Module 8: Money and Sustainable Progress (8 lessons). Displayed as module 10.
  { file: "Pay_off_debt_with_a_snowball_method", module: 8, topic: "lifestyle" },
  { file: "Save_money_with_mindfulness", module: 8, topic: "lifestyle" },
  { file: "Choose_the_right_budget_system", module: 8, topic: "lifestyle" },
  { file: "Establish_a_noodle_budget", module: 8, topic: "lifestyle" },
  { file: "Build_a_50_30_20_budget", module: 8, topic: "lifestyle" },
  { file: "Start_an_Emergency_Fund", module: 8, topic: "lifestyle" },
  { file: "Check_in_before_a_purchase", module: 8, topic: "lifestyle" },
  { file: "Snowball_method", module: 8, topic: "lifestyle" },
];

export const moduleEnglishTitles: Record<
  number,
  { order: number; title: string; description: string; amTitle: string; amDescription: string }
> = {
  1: {
    order: 1,
    title: "Understanding ADHD",
    description: "Learn what ADHD is and how it affects attention, behaviour, and daily life.",
    amTitle: "ADHDን መረዳት",
    amDescription: "ADHD ምን እንደሆነ፣ በአእምሮና በዕለታዊ ሕይወት ላይ እንዴት ሊታይ እንደሚችል፣ እና ሰዎች በተለያየ መንገድ ሊያጋጥሙት እንደሚችሉ መረዳት።",
  },
  2: {
    order: 2,
    title: "Attention and Organization",
    description: "Practical tools to improve attention, focus, and organization.",
    amTitle: "ትኩረትንና የአእምሮ አደረጃጀትን ማሻሻል",
    amDescription: "ትኩረትን በተግባር ማስቀጠል፣ ትኩረት ሲበተን መመለስ፣ ማስታወሻና የአካባቢ አደረጃጀት መጠቀም።",
  },
  3: {
    order: 3,
    title: "Planning and Priorities",
    description: "Manage time, tasks, and priorities in an ADHD-friendly way.",
    amTitle: "ጊዜንና ተግባራትን ማስተዳደር",
    amDescription: "ጊዜን በተጨባጭ መገመት፣ ቅድሚያ መስጠት፣ ተግባራትን ወደ ትንንሽ እርምጃዎች መክፈልና ማዘግየትን መቀነስ።",
  },
  4: {
    order: 4,
    title: "Managing Emotions and Stress",
    description: "Understand emotions and build skills to manage stress and strong feelings.",
    amTitle: "ስሜትንና ውጥረትን ማስተናገድ",
    amDescription: "ስሜትን መለየት፣ ከስሜት ጋር በደህና መቆየት፣ ጭንቀትን መቀነስና ለራስ ደጋፊ መሆን።",
  },
  5: {
    order: 5,
    title: "Habits and Routines",
    description: "Build simple habits and daily routines that last.",
    amTitle: "ልማዶችንና የዕለት ተዕለት ሥርዓቶችን መገንባት",
    amDescription: "ቀላል የጠዋትና የማታ ሥርዓቶችን መገንባት፣ ልማዶችን ከትንሽ እርምጃ መጀመርና ልማዶችን ማቆየት።",
  },
  9: {
    order: 6,
    title: "Sleep and Rest",
    description: "Understand sleep and build a calm bedtime routine for better rest.",
    amTitle: "እንቅልፍና እረፍት",
    amDescription: "እንቅልፍን መረዳት፣ የመኝታ ሥርዓት መገንባትና በሌሊት በተሻለ ሁኔታ ማረፍ።",
  },
  10: {
    order: 7,
    title: "Food, Eating and Exercise",
    description: "Build healthy habits for eating, drinking water, and exercise.",
    amTitle: "ምግብ፣ አመጋገብና አካላዊ እንቅስቃሴ",
    amDescription: "የጤናማ አመጋገብ፣ ውሃ መጠጣትና አካላዊ እንቅስቃሴን ልማድ ማድረግ።",
  },
  6: {
    order: 8,
    title: "Relationships and Social Life",
    description: "Improve relationships, communication, and social life.",
    amTitle: "ግንኙነቶችንና ማህበራዊ ሕይወትን ማሻሻል",
    amDescription: "በግንኙነት ውስጥ ግልጽ መግባባት፣ ማዳመጥ፣ ድንበር ማስቀመጥና ድጋፍ መጠየቅ ማዳበር።",
  },
  7: {
    order: 9,
    title: "Self-Acceptance and Resilience",
    description: "Build self-acceptance, resilience, and confidence.",
    amTitle: "ራስን መቀበልና ጥንካሬን ማዳበር",
    amDescription: "ራስን ያለ ማሸማቀቅ መቀበል፣ ጥንካሬዎችን መለየት፣ የግል እሴቶችን ማወቅና በተግባር የሚቻል እድገት መገንባት።",
  },
  8: {
    order: 10,
    title: "Money and Sustainable Progress",
    description: "Manage money with simple systems and make lasting progress.",
    amTitle: "ገንዘብና ዘላቂ እድገት",
    amDescription: "ቀላል የበጀት ሥርዓቶችን መጠቀም፣ ዕዳን መቀነስና የገንዘብ ደህንነትን መገንባት።",
  },
};
