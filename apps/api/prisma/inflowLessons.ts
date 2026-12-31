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
  // Module 1: Understanding Attention (ADHD basics, treatment, school impact)
  { file: "What_is_adult_ADHD", module: 1, topic: "adhd-challenges" },
  { file: "Get_to_know_your_brain", module: 1, topic: "adhd-challenges" },
  { file: "Cognitive_behavioral_therapy_for_ADHD", module: 1, topic: "mental-health" },
  { file: "Make_smart_medication_choices", module: 1, topic: "mental-health" },
  { file: "School", module: 1, topic: "school-and-family" },

  // Module 2: Attention and mental organization
  { file: "Organization", module: 2, topic: "organization" },
  { file: "Focus_on_what_matters", module: 2, topic: "productivity" },
  { file: "Create_a_Not_To_Do_List", module: 2, topic: "organization" },

  // Module 3: Managing time and tasks
  { file: "Never_be_late_again", module: 3, topic: "productivity" },

  // Module 4: Managing emotions and stress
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

  // Module 5: Habits and daily life (habits, sleep, food, drink, exercise)
  { file: "Atomic_Habits_by_James_Clear", module: 5, topic: "daily-routines" },
  { file: "Make_any_habit_stick_2", module: 5, topic: "daily-routines" },
  { file: "Tiny_habits_big_results", module: 5, topic: "daily-routines" },
  { file: "How_to_break_a_habit", module: 5, topic: "daily-routines" },
  { file: "Miles_story_Reward_yourself", module: 5, topic: "daily-routines" },
  { file: "Do_the_hard_thing_first", module: 5, topic: "daily-routines" },
  { file: "Be_a_coach", module: 5, topic: "self-improvement" },
  { file: "State_the_cue_and_action_out_loud", module: 5, topic: "daily-routines" },
  { file: "Have_an_end_cue", module: 5, topic: "daily-routines" },
  { file: "Maintain_routines_with_ADHD", module: 5, topic: "daily-routines" },
  { file: "Take_control_of_your_morning", module: 5, topic: "daily-routines" },
  { file: "Set_Your_Intention", module: 5, topic: "daily-routines" },
  { file: "Give_Yourself_Options", module: 5, topic: "daily-routines" },
  { file: "Write_Use_Inflow_on_sticky_note", module: 5, topic: "self-improvement" },
  { file: "Get_a_better_night_sleep", module: 5, topic: "lifestyle" },
  { file: "Sleep_cycles", module: 5, topic: "lifestyle" },
  { file: "ADHD_falling_asleep", module: 5, topic: "lifestyle" },
  { file: "Master_the_10_3_2_1_formula", module: 5, topic: "lifestyle" },
  { file: "10_3_2_1_0_Routine", module: 5, topic: "lifestyle" },
  { file: "Take_control_of_your_caffeine_intake", module: 5, topic: "lifestyle" },
  { file: "Binaural_Beats", module: 5, topic: "lifestyle" },
  { file: "Any_Year_of_My_Life", module: 5, topic: "lifestyle" },
  { file: "Learn_to_love_exercise", module: 5, topic: "lifestyle" },
  { file: "Trick_yourself_into_drinking_more_water", module: 5, topic: "lifestyle" },
  { file: "Overcome_emotional_eating", module: 5, topic: "lifestyle" },
  { file: "Change_your_relationship_with_food", module: 5, topic: "lifestyle" },
  { file: "Rebuild_your_relationship_with_food", module: 5, topic: "lifestyle" },
  { file: "Get_your_eating_on_track", module: 5, topic: "lifestyle" },
  { file: "Use_the_thirds_method_to_eat_healthy", module: 5, topic: "lifestyle" },
  { file: "Consistent_eating", module: 5, topic: "lifestyle" },
  { file: "Easy_prep_food_list", module: 5, topic: "lifestyle" },
  { file: "The_Thirds_Method", module: 5, topic: "lifestyle" },
  { file: "Shopping_list_of_healthy_snacks", module: 5, topic: "lifestyle" },
  { file: "Avoid_Overeating", module: 5, topic: "lifestyle" },
  { file: "Avoid_caffeine_after_2pm", module: 5, topic: "lifestyle" },
  { file: "Launchpad", module: 5, topic: "daily-routines" },

  // Module 6: Relationships and social life
  { file: "Relationships", module: 6, topic: "relationships" },
  { file: "Impact_on_parents", module: 6, topic: "school-and-family" },
  { file: "Logistics", module: 6, topic: "school-and-family" },

  // Module 7: Self-acceptance and resilience
  { file: "Unpack_your_limiting_beliefs", module: 7, topic: "self-improvement" },
  { file: "Stop_fixing_yourself", module: 7, topic: "self-improvement" },
  { file: "Replace_your_shoulds_with_coulds", module: 7, topic: "self-improvement" },
  { file: "Settle_for_good_enough", module: 7, topic: "self-improvement" },
  { file: "Improve_your_skills_over_time", module: 7, topic: "self-improvement" },
  { file: "Reframe_Your_Struggles", module: 7, topic: "self-improvement" },
  { file: "Dream_Boards", module: 7, topic: "self-improvement" },
  { file: "The_Why_Journal_Unearth_Your_Real_Motivations", module: 7, topic: "self-improvement" },

  // Module 8: Personal ADHD life plan (money and sustainable progress)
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
  { title: string; description: string; amTitle: string; amDescription: string }
> = {
  1: {
    title: "Understanding Attention",
    description: "Learn what ADHD is and how it affects attention, behaviour, and daily life.",
    amTitle: "ADHDን መረዳት",
    amDescription: "ADHD ምን እንደሆነ፣ በአእምሮና በዕለታዊ ሕይወት ላይ እንዴት ሊታይ እንደሚችል፣ እና ሰዎች በተለያየ መንገድ ሊያጋጥሙት እንደሚችሉ መረዳት።",
  },
  2: {
    title: "Building Gentle Routines",
    description: "Practical tools to improve attention, organization, and daily routines.",
    amTitle: "ትኩረትንና የአእምሮ አደረጃጀትን ማሻሻል",
    amDescription: "ትኩረትን በተግባር ማስቀጠል፣ ትኩረት ሲበተን መመለስ፣ ማስታወሻና የአካባቢ አደረጃጀት መጠቀም።",
  },
  3: {
    title: "Planning and Priorities",
    description: "Manage time, tasks, and priorities in an ADHD-friendly way.",
    amTitle: "ጊዜንና ተግባራትን ማስተዳደር",
    amDescription: "ጊዜን በተጨባጭ መገመት፣ ቅድሚያ መስጠት፣ ተግባራትን ወደ ትንንሽ እርምጃዎች መክፈልና ማዘግየትን መቀነስ።",
  },
  4: {
    title: "Managing Distraction",
    description: "Understand emotions and build skills to manage stress and distraction.",
    amTitle: "ስሜትንና ውጥረትን ማስተናገድ",
    amDescription: "ስሜትን መለየት፣ ከስሜት ጋር በደህና መቆየት፣ ጭንቀትን መቀነስና ለራስ ደጋፊ መሆን።",
  },
  5: {
    title: "Habits and Daily Life",
    description: "Build habits and routines for sleep, food, exercise, and daily wellbeing.",
    amTitle: "ልማዶችንና ዕለታዊ ሕይወትን መገንባት",
    amDescription: "ቀላል የጠዋትና የማታ ሥርዓቶችን መገንባት፣ ልማዶችን ከትንሽ እርምጃ መጀመርና የሕይወት መሠረታዊ ፍላጎቶችን መንከባከብ።",
  },
  6: {
    title: "Emotional Awareness",
    description: "Improve relationships, communication, and social life.",
    amTitle: "ግንኙነቶችንና ማህበራዊ ሕይወትን ማሻሻል",
    amDescription: "በግንኙነት ውስጥ ግልጽ መግባባት፣ ማዳመጥ፣ ድንበር ማስቀመጥና ድጋፍ መጠየቅ ማዳበር።",
  },
  7: {
    title: "Relationships and Communication",
    description: "Build self-acceptance, resilience, and confidence.",
    amTitle: "ራስን መቀበልና ጥንካሬን ማዳበር",
    amDescription: "ራስን ያለ ማሸማቀቅ መቀበል፣ ጥንካሬዎችን መለየት፣ የግል እሴቶችን ማወቅና በተግባር የሚቻል እድገት መገንባት።",
  },
  8: {
    title: "Sustainable Progress",
    description: "Create a personal ADHD life plan and make lasting progress.",
    amTitle: "የግል የADHD ሕይወት እቅድ",
    amDescription: "ከተማሩት ስልቶች የግል ዕቅድ ማዘጋጀት፣ የድጋፍ ምንጮችን ማካተትና ዕቅዱን በየጊዜው ማሻሻል።",
  },
};
