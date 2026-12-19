/** English translations of the 32 Amharic curriculum lessons. */
export type CurriculumEnglishLesson = {
  title: string;
  blocks: Array<
    | { type: "objectives"; items: string[] }
    | { type: "text" | "example" | "exercise" | "reflection" | "takeaway"; text: string }
    | { type: "knowledge_check"; questions: Array<{ prompt: string; answer: string }> }
  >;
};

export const curriculumEnglish: Record<string, CurriculumEnglishLesson> = 
{
  "1.1": {
    "title": "What is ADHD?",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Define the term ADHD and its basic meaning.\nUnderstanding that ADHD is not weakness of will or laziness.\nIdentify the impact of attention and self-control problems on life."
        ]
      },
      {
        "type": "text",
        "text": "ADHD (Attention-Deficit/Hyperactivity Disorder) is a condition related to mental development and functioning. It can cause problems with maintaining concentration, organizing tasks, estimating time, controlling impulses, or regulating movement. Just because a person knows his job does not always make him able to start and finish it."
      },
      {
        "type": "text",
        "text": "ADHD is not laziness, a character flaw, or a lack of intelligence. The sufferer is often willing to try, but may find it difficult to stay on task. People's experiences vary; Not everyone shows the same symptoms."
      },
      {
        "type": "example",
        "text": "A student knows that he should prepare for the exam. He opens the book, then looks at his phone, has another idea, then struggles to get started. This alone does not prove that he has ADHD; But it shows how the problem of concentration and initiation of action can appear."
      },
      {
        "type": "exercise",
        "text": "Write down a situation where you had difficulty completing something you recently started. What was there to do? What interrupted you? What could have helped you at that time?"
      },
      {
        "type": "reflection",
        "text": "Instead of saying, \"I'm lazy,\" ask, \"What help do I need to start or continue this task?\" What will change if you ask?"
      },
      {
        "type": "takeaway",
        "text": "Having problems does not diminish your self-worth. Self-understanding is the first step to change."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Is ADHD Laziness or Lack of Willpower?",
            "answer": "is not."
          },
          {
            "prompt": "Can ADHD affect attention and task organization?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "1.2": {
    "title": "How does the ADHD brain work?",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding executive functions of the mind at a basic level.\nIdentify the problem of shifting focus and starting work.\nFind out why external supports are useful."
        ]
      },
      {
        "type": "text",
        "text": "The mind performs many functions; Planning, prioritizing, keeping information in mind, decompressing, switching from one task to another are some of them. We often call these the \"executive functions of the mind.\""
      },
      {
        "type": "text",
        "text": "For someone with ADHD, these processes can be more difficult in some cases. For example, a multi-level task can be difficult to grasp in the mind alone. So using lists, notes, alerts, and to-do notes is not a sign of weakness, but a smart support strategy."
      },
      {
        "type": "example",
        "text": "Even if you think \"don't forget my document when I leave the house\", you might forget it. Placing the document next to your keys or posting a note on the door turns the thought into an external note."
      },
      {
        "type": "exercise",
        "text": "Pick one daily thing that you forget. Set a visible reminder, phone alarm, or permanent save location for it. Try it for three days."
      },
      {
        "type": "reflection",
        "text": "What things are you struggling to keep in mind? Can you export to external memory?"
      },
      {
        "type": "takeaway",
        "text": "You don't need to keep them all in mind. Organize your surroundings to help you remember them."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "What do mental executive functions involve?",
            "answer": "Planning, prioritizing, remembering and self-control."
          },
          {
            "prompt": "Is using an external note a sign of weakness?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "1.3": {
    "title": "The main symptoms of ADHD",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Differentiate between the inattention side and the hyperactivity/impulsivity side.\nUnderstanding that people's experiences vary.\nKnow that one symptom alone does not make a diagnosis."
        ]
      },
      {
        "type": "text",
        "text": "ADHD can manifest in many different ways. Some people have trouble staying focused, following a list, remembering things, and completing tasks. Others may show excessive movement, difficulty waiting, interrupting others, or speaking without thinking. Some show both types of symptoms."
      },
      {
        "type": "text",
        "text": "The three profiles used in professional evaluation are: attention deficit-dominant, hyperactivity/impulsivity-dominant, and mixed profile. Understanding these is for education. You don't have to limit yourself or self-diagnose in this lesson."
      },
      {
        "type": "example",
        "text": "A person may become distracted in a meeting and miss important information. Another person may find it difficult to wait their turn. Both may require special support."
      },
      {
        "type": "exercise",
        "text": "List the problems you face in your life under three headings: concentration, activity/impulsivity, and task organization. This is a self-reflective note, not a diagnostic."
      },
      {
        "type": "reflection",
        "text": "In which area are the problems more apparent—at home, at work, in school, or in relationships?"
      },
      {
        "type": "takeaway",
        "text": "ADHD is not the same for everyone."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does ADHD only manifest as attention problems?",
            "answer": "is not."
          },
          {
            "prompt": "What are the three manifestations?",
            "answer": "Attention deficit predominance, hyperactivity/impulsivity predominance, mixed."
          }
        ]
      }
    ]
  },
  "1.4": {
    "title": "How does ADHD manifest in age and daily life?",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding that the effects of ADHD can continue from childhood into adulthood.\nIdentify problems at work, school, home and relationships.\nJournaling one's own experience."
        ]
      },
      {
        "type": "text",
        "text": "ADHD doesn't just appear in childhood. It can also continue into adulthood. But the profile can change with age, environment and expected responsibilities. A child may have difficulty sitting in a classroom; An adult, however, may have trouble keeping appointments, remembering to pay bills, completing work on time, or organizing chores."
      },
      {
        "type": "text",
        "text": "Some people mask their problems with personal effort for a long time. They may seem like a successful person on the outside, but on the inside, there may be a lot of hard work and effort. It is important to look not only at the visible results, but also at the effort required to achieve them."
      },
      {
        "type": "example",
        "text": "A well-intentioned person at work may delay the initiation of a report. And at home, when so many small tasks pile up, he can lose track of which one to start."
      },
      {
        "type": "exercise",
        "text": "Write down one challenge you face in three areas—work/school, home/daily life, relationships. Think of one support that helps with each."
      },
      {
        "type": "reflection",
        "text": "What area of ​​your life could benefit greatly from a small change?"
      },
      {
        "type": "takeaway",
        "text": "Identifying the challenges you face paves the way for appropriate support."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Can ADHD continue into adulthood?",
            "answer": "Yes."
          },
          {
            "prompt": "Can the effect be seen at work and at home?",
            "answer": "Yes."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "2.1": {
    "title": "What is attention?",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding that focus is choosing one thing and staying on it.\nIdentify internal and external causes of distraction.\nCreating an ideal environment for a task."
        ]
      },
      {
        "type": "text",
        "text": "Focusing means putting mental resources on something. Attention does not always remain at the same level; Fatigue, noise, telephone, hunger, stress and the difficulty of work can affect him. The goal is never to be distracted, but to easily return to the task when distracted."
      },
      {
        "type": "example",
        "text": "A phone notification will appear when you sit down to write a report. A single view may take several minutes. Keeping the phone out of sight reduces the effort of refocusing."
      },
      {
        "type": "exercise",
        "text": "Choose one task that you will do for just 10 minutes today. Put away the phone, put down only one work device, then try 10 minutes."
      },
      {
        "type": "reflection",
        "text": "What distracts you the most?"
      },
      {
        "type": "takeaway",
        "text": "Consent is not enough to improve concentration; It is also necessary to prepare the environment."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does attention always remain at one level?",
            "answer": "is not."
          },
          {
            "prompt": "Does setting up the environment help reduce distraction?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "2.2": {
    "title": "Sustaining attention in the short term",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Breaking a long task into short focused segments.\nChoose a time of work and rest that suits you.\nTaking breaks at appropriate times when attention is exhausted."
        ]
      },
      {
        "type": "text",
        "text": "If it is difficult to stay on one task for a long time, breaking the task into shorter parts can help. For example, you can work for 5, 10, 15 or 25 minutes and then take a short break. There is no one time that works for everyone; Find what works for you by experimenting."
      },
      {
        "type": "text",
        "text": "Before you start, be clear about what you will accomplish during that time. It is easier to say \"I will write the title and three points of the report\" than \"I will finish the report.\""
      },
      {
        "type": "example",
        "text": "Cleaning a house seems like a lot of work. Clearing just one part of the table for 10 minutes takes the stress out of getting started."
      },
      {
        "type": "exercise",
        "text": "Choose a job. Set a timer for 5, 10 or 15 minutes. When the time is up, record what was accomplished. Next time, change the time and compare."
      },
      {
        "type": "reflection",
        "text": "What focus time works best for you?"
      },
      {
        "type": "takeaway",
        "text": "Working a little more frequently can be easier than waiting a long time."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does the same attention span work for everyone?",
            "answer": "is not."
          },
          {
            "prompt": "Does breaking a task into smaller parts help?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "2.3": {
    "title": "Returning to work when distracted",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Acknowledging distraction without self-blame.\nMake a note of distracting thoughts.\nBack to the next small step."
        ]
      },
      {
        "type": "text",
        "text": "When distracted, blaming yourself for \"I couldn't do anything today\" prolongs recovery time. Instead, try three steps: 1) Recognize that you're distracted, 2) Write down the thought or other task that comes up on your \"to-do list,\" 3) Return to the main task in small steps."
      },
      {
        "type": "text",
        "text": "For example, if you get a \"I need to reply to an email\" message, don't open the email right away. Write on the list and continue with the current task."
      },
      {
        "type": "exercise",
        "text": "Place a piece of paper next to your next focus moment. Write on it any other ideas that come up. Then go back to the main task."
      },
      {
        "type": "reflection",
        "text": "What do you tell yourself when you're distracted? How can you change this conversation in a more supportive way?"
      },
      {
        "type": "takeaway",
        "text": "The success of concentration is not in never dissipating, but in returning frequently."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "What can be done when a disturbing thought comes?",
            "answer": "Writing and getting back to work."
          },
          {
            "prompt": "Is distraction evidence of failure?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "2.4": {
    "title": "Organize work environment and digital devices",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Minimize distractions.\nCreate a specific location and initial signal for work.\nPurposeful use of phone and notifications."
        ]
      },
      {
        "type": "text",
        "text": "Environment can help or hinder concentration. Too many things to see, unnecessary phone notifications, a disorganized desk, and jumbled work files can add to the stress of getting started. You don't have to make everything perfect. Prepare only what is needed for the next task."
      },
      {
        "type": "example",
        "text": "When you sit down to write, you can close multiple open browser tabs, turn off unnecessary notifications, and open only the document you're using."
      },
      {
        "type": "exercise",
        "text": "Prepare your workspace for five minutes. Get rid of three unnecessary things, fix notifications, set a reminder of the next task."
      },
      {
        "type": "reflection",
        "text": "Which of the distractions in your environment can you easily reduce?"
      },
      {
        "type": "takeaway",
        "text": "Creating a focus-friendly environment reduces self-regulatory stress."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Can workplace organization support focus?",
            "answer": "Yes."
          },
          {
            "prompt": "Need a perfect environment for concentration?",
            "answer": "is not; Even a little modification helps."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "3.1": {
    "title": "Improve time awareness",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Distinguish between estimated time and real time.\nTime tracking with an external device.\nAllow more time to prepare and move."
        ]
      },
      {
        "type": "text",
        "text": "Some people have a hard time estimating how long a job will take. A seemingly small task can take a long time. Or more work may be expected to be completed in a shorter period of time. To improve this, time can be tracked with a clock, timer and calendar."
      },
      {
        "type": "text",
        "text": "Estimate how long it will take before you start the work you are doing. Record the real time when you are done. After a few days you can see your own timeline."
      },
      {
        "type": "example",
        "text": "You think 10 minutes is enough to answer an email; But it took 25 minutes. Recording this will help you make better time estimates next time."
      },
      {
        "type": "exercise",
        "text": "Write a time estimate for three tasks you will do today. Record the real time when you are done."
      },
      {
        "type": "reflection",
        "text": "Which work time do you miss the most?"
      },
      {
        "type": "takeaway",
        "text": "If time is difficult to estimate, time can be measured."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "What helps improve time estimation?",
            "answer": "Record estimated and actual time."
          },
          {
            "prompt": "Is it worth taking extra time to prepare?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "3.2": {
    "title": "Prioritization and to-do list",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify important and urgent tasks.\nChoosing a few main activities during the day.\nDevelop a to-do list."
        ]
      },
      {
        "type": "text",
        "text": "When too many tasks pile up at once, the mind can lose track of which one to start. Treating everyone as equally important adds pressure. Choose 1–3 tasks that are most needed each day. Keep the others on a separate list."
      },
      {
        "type": "text",
        "text": "You can view tasks in three ways: Needed Now, To Do Next, and To Do Later. Look at your goals and today's potential, not someone else's priority list."
      },
      {
        "type": "example",
        "text": "Today's needs are a job report, a house purchase and a call to a friend. The report may be a top priority with today's deadline."
      },
      {
        "type": "exercise",
        "text": "Write down all the jobs you can think of. Then circle only three that are most needed for today. Write the next step to start one."
      },
      {
        "type": "reflection",
        "text": "Is your to-do list realistic, or is it filled with too much work that can't be done in one day?"
      },
      {
        "type": "takeaway",
        "text": "Choosing three main tasks per day may be more useful than listing twenty tasks."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Do all tasks have equal priority?",
            "answer": "is not."
          },
          {
            "prompt": "Does limiting the main activities of the day help?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "3.3": {
    "title": "Break a big task into small steps",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Simplifying a large, obscure task.\nClearly state the first step.\nDocumenting process success."
        ]
      },
      {
        "type": "text",
        "text": "The command to “complete the project” is big and vague. The mind can lose where to begin. Instead, break it down into smaller steps. For example: 1) Open the file, 2) Write headings, 3) Draft the first chapter, 4) Gather necessary information."
      },
      {
        "type": "text",
        "text": "If the step is small enough, it's easier to start. Take the first step instead of waiting for the task to be fully completed."
      },
      {
        "type": "example",
        "text": "Instead of saying, \"Clean the house,\" you can say, \"Set the coffee table for 5 minutes.\""
      },
      {
        "type": "exercise",
        "text": "Choose a task that you have been putting off for a long time. Pay it in 5 steps. Then try the first step in 5 minutes."
      },
      {
        "type": "reflection",
        "text": "Do you procrastinate because the task seems too big? What is the smallest first step?"
      },
      {
        "type": "takeaway",
        "text": "Big work starts with small steps."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Why does paying big work help?",
            "answer": "It makes it easy to get started and makes the next step clear."
          },
          {
            "prompt": "Does the first step have to be perfect?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "3.4": {
    "title": "Reduce procrastination and start work",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify the reasons behind procrastination.\nUsing the \"five minute start\" strategy.\nCreating a permanent marker to help you get started."
        ]
      },
      {
        "type": "text",
        "text": "Procrastination doesn't always mean lack of interest. The work may be boring, difficult, unclear, or fear-inducing. Say \"I'll just try for five minutes\" to make it easier to get started. You can continue after five minutes or take a short break."
      },
      {
        "type": "text",
        "text": "You can associate a task with a specific symbol; For example, opening the day's list after morning coffee. This makes it easier to start a habit."
      },
      {
        "type": "example",
        "text": "If you are having trouble starting a study, the first goal should be to open the book and read just one paragraph."
      },
      {
        "type": "exercise",
        "text": "Now choose the task you are procrastinating on. Write the first step, set a timer for 5 minutes and start."
      },
      {
        "type": "reflection",
        "text": "What's holding you back from getting started—reluctance, fear, boredom, or exhaustion?"
      },
      {
        "type": "takeaway",
        "text": "It's better to start small than wait to start perfect."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Is procrastination always laziness?",
            "answer": "is not."
          },
          {
            "prompt": "What does the 5 Minute Start Strategy do?",
            "answer": "Reduces startup pressure."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "4.1": {
    "title": "Identifying and understanding emotions",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Naming feelings.\nDissociation of feelings, thoughts and behavior.\nObserving emotions without judgment."
        ]
      },
      {
        "type": "text",
        "text": "Emotion is a natural human response. Happiness, anger, fear, sadness, shame and anxiety all contain information. Identifying an emotion does not mean obeying it. Calling out the feeling helps you have a choice about the next step."
      },
      {
        "type": "text",
        "text": "For example, saying \"I'm embarrassed right now\" instead of \"I'm a bad person\" separates emotion from identity."
      },
      {
        "type": "example",
        "text": "You may feel angry and embarrassed when you miss an appointment. Identifying the feeling can help you set an alarm for the next time instead of blaming yourself."
      },
      {
        "type": "exercise",
        "text": "Pause for a minute twice a day. \"What do I feel now? Where in my body do I feel it? What do I need?\" Ask."
      },
      {
        "type": "reflection",
        "text": "Do you often have trouble identifying your emotions? What conditions trigger it?"
      },
      {
        "type": "takeaway",
        "text": "Identifying an emotion is the first step to help control it."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does recognizing a feeling mean obeying it?",
            "answer": "is not."
          },
          {
            "prompt": "Is \"I'm angry\" identifying an emotion?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "4.2": {
    "title": "Reduce stress and anxiety",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify signs of stress.\nTry simple breathing and grounding exercises.\nMinimize sources of stress through practice."
        ]
      },
      {
        "type": "text",
        "text": "When stress increases, the body can react quickly; There may be palpitations, muscle stiffness, agitation, or sleep disturbances. Simple breathing exercises can help calm some people. Sit comfortably and breathe in slowly, then breathe out slowly. If uncomfortable, stop and return to normal breathing."
      },
      {
        "type": "text",
        "text": "Land acquisition practice also helps. Slowly identify the five things you see around you, the four things you touch, the three sounds you hear."
      },
      {
        "type": "example",
        "text": "When you feel stressed before many tasks, you can pause for a minute to breathe and choose the next step."
      },
      {
        "type": "exercise",
        "text": "Try the breathing exercise for 60 seconds. Then identify 5 things around you. Rate your feelings of stress from 0–10 before and after the workout."
      },
      {
        "type": "reflection",
        "text": "What is the way to calm down that works for you?"
      },
      {
        "type": "takeaway",
        "text": "A minute's pause can make room for a better choice."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Can stress show symptoms on the body?",
            "answer": "Yes."
          },
          {
            "prompt": "Should the breathing exercise be continued if it is not comfortable?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "4.3": {
    "title": "Dealing with anger and quick reaction",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify signs of anger before it escalates.\nTaking a short break before responding.\nExpressing an important message with dignity."
        ]
      },
      {
        "type": "text",
        "text": "Anger itself is not bad. It can indicate a need or a breached boundary. But a quick reaction in a moment of anger can lead to regret later. Use this as a stop sign when your body gets stronger, your voice gets louder, or you need to come back faster."
      },
      {
        "type": "text",
        "text": "\"I'm upset right now; I'll be back in a bit.\" After you have calmed down, speak clearly and respectfully about what you need."
      },
      {
        "type": "example",
        "text": "When someone interrupts you in a meeting, you can pause and say, \"Please give me some time to finish my thoughts,\" instead of immediately responding angrily."
      },
      {
        "type": "exercise",
        "text": "Write down three steps you take when anger arises: identify the symptom, pause, express need with dignity."
      },
      {
        "type": "reflection",
        "text": "What do you usually do when you are angry? What new reaction would you like to try?"
      },
      {
        "type": "takeaway",
        "text": "Taking a short break between emotions creates a choice."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does anger always require an immediate response?",
            "answer": "is not."
          },
          {
            "prompt": "Is it possible to express desire with dignity?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "4.4": {
    "title": "Self support and learning from failure",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Distinguish between self-blame and self-support.\nViewing error as information.\nChoosing the next course of action."
        ]
      },
      {
        "type": "text",
        "text": "It's easy to blame yourself when work is delayed, things are forgotten, or plans fall through. But talk of self-blame often does not lead to practical solutions. Instead, ask, \"What happened? What got in my way? What can I change next time?\" Ask."
      },
      {
        "type": "text",
        "text": "Self-advocacy is not about letting go of mistakes. Instead of humiliating yourself by taking responsibility, find a solution."
      },
      {
        "type": "example",
        "text": "If you miss an appointment, instead of saying, \"I can't do anything,\" say, \"I didn't see the alarm, I'll set two alarms next time.\""
      },
      {
        "type": "exercise",
        "text": "Pick one thing that has failed you recently. Write three points: what happened, what you learned, what you'll try next time."
      },
      {
        "type": "reflection",
        "text": "Can you tell yourself the kindness you show your friend?"
      },
      {
        "type": "takeaway",
        "text": "Error is not a judgment of identity. You can learn from it."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Is self-reliance an abdication of responsibility?",
            "answer": "is not."
          },
          {
            "prompt": "Can you choose the next step after an error?",
            "answer": "Yes."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "5.1": {
    "title": "How is a habit formed?",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding that habit is associated with repeated behavior and the cue that triggers it.\nPicking a small habit.\nConnecting a habit to a routine."
        ]
      },
      {
        "type": "text",
        "text": "A habit is a repeated behavior. You don't have to start a big change all at once to build a new habit. Choose as small, clear, and easily repeatable steps as possible."
      },
      {
        "type": "text",
        "text": "The new habit can be linked to an old habit. An example is \"After I brush my teeth, I will write my three main tasks for the day.\" Set up a place and tool to help you remember the habit."
      },
      {
        "type": "example",
        "text": "If you want to read every day, start reading for just two minutes first."
      },
      {
        "type": "exercise",
        "text": "Pick a small habit. Write down when, where and after what common activity you do it."
      },
      {
        "type": "reflection",
        "text": "Why did you stop the habit you started before? What can you simplify this time?"
      },
      {
        "type": "takeaway",
        "text": "A small, repetitive habit can be more sustainable than a big plan."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Can a new habit be started with a small step?",
            "answer": "Yes."
          },
          {
            "prompt": "Does linking a habit to a routine help?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "5.2": {
    "title": "Morning and evening ritual",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding the benefits of morning and evening routines.\nCreating a structured system in a few steps.\nGetting ready for the next day."
        ]
      },
      {
        "type": "text",
        "text": "A specific morning and night routine reduces the effort required to decide from scratch every day. If the system has multiple levels, it can be difficult to follow. Prepare only three or four steps at first."
      },
      {
        "type": "text",
        "text": "Example of a morning routine: get up, drink water, check on today's main task. Example of a nighttime routine: getting ready for the next day, putting away essentials, reducing screen time, and getting ready for bed."
      },
      {
        "type": "example",
        "text": "If you often struggle to get ready in the morning, arrange your bag, keys and documents in one place at night."
      },
      {
        "type": "exercise",
        "text": "Write down your morning routine in 3 steps. Also, write down your nighttime routine in 3 steps. Try it for a week."
      },
      {
        "type": "reflection",
        "text": "What part of your day do you frequently miss? Where can you customize the system?"
      },
      {
        "type": "takeaway",
        "text": "Getting ready early can reduce morning stress."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Should there be a multi-step morning routine?",
            "answer": "is not."
          },
          {
            "prompt": "Can getting ready at night make the morning easier?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "5.3": {
    "title": "Sleep, exercise and body care",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding the effects of sleep and daytime energy on focus.\nChoose a simple exercise and rest routine.\nCreating a self-care system."
        ]
      },
      {
        "type": "text",
        "text": "Attention, mood, and performance can be affected when sleep is lacking. A fixed bedtime and wake-up time helps some people. Minimize stimulating screens and caffeine before bed as much as possible to create a calm sleep environment."
      },
      {
        "type": "text",
        "text": "Exercise does not necessarily mean vigorous exercise. A short walk, stretching, or moving around during the day can help. Regular intake of food and water also helps to maintain the body's needs."
      },
      {
        "type": "example",
        "text": "If you feel low in the afternoon, try walking for five minutes, drinking water, and taking a break."
      },
      {
        "type": "exercise",
        "text": "For seven days, keep a short diary of your sleep time, activity level, and daily energy. Look at the pattern you see."
      },
      {
        "type": "reflection",
        "text": "Which of the following would you like to improve first in sleep, exercise and diet?"
      },
      {
        "type": "takeaway",
        "text": "To support mental focus, the body's basic needs need to be taken care of."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Can lack of sleep affect concentration?",
            "answer": "Yes."
          },
          {
            "prompt": "Does exercise always have to be a serious sport?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "5.4": {
    "title": "Resuming a habit and returning after a break",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding that breaking a habit is not evidence of failure.\nUse for habit reminders and tracking.\nReturning with a small step after an interruption."
        ]
      },
      {
        "type": "text",
        "text": "When a new habit is started, some days it may be forgotten or broken. Giving up one day doesn't mean all is lost. The main issue is getting back after a break."
      },
      {
        "type": "text",
        "text": "Track the habit with a simple chart or note. If you can't do it every day, try to do it three times a week. Praise the successful action. Look at what's broken without self-blame."
      },
      {
        "type": "example",
        "text": "After reading a book for three days and forgetting it on the fourth day, there is no need to give up a whole week. Come back the next day for just two minutes."
      },
      {
        "type": "exercise",
        "text": "Create a habit tracking chart. Mark when you do the habit in seven days. View date of failure as information."
      },
      {
        "type": "reflection",
        "text": "What do you usually do when you break a habit? What is the easiest way to get you back?"
      },
      {
        "type": "takeaway",
        "text": "Continuity does not mean never stopping, but returning after being interrupted."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Will breaking a habit one day ruin it all?",
            "answer": "is not."
          },
          {
            "prompt": "Can you bounce back after a breakup?",
            "answer": "Yes."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "6.1": {
    "title": "Understanding ADHD in Relationships",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding the impact attention and memory problems can have on relationships.\nSeparating behavior from the value of the person.\nCommunicate the problem openly."
        ]
      },
      {
        "type": "text",
        "text": "In a relationship, forgetting an appointment, interrupting a conversation, delaying an agreed-upon task, or diluting ideas can lead to conflict. These behaviors may upset the other person; At the same time, it does not mean that the man does not care about the relationship."
      },
      {
        "type": "text",
        "text": "Both parties benefit from respectful sharing of experiences to improve relationships. The support needed can be clearly requested and agreed upon."
      },
      {
        "type": "example",
        "text": "Instead of saying, \"You always forget,\" say, \"I worry when the appointment is forgotten. Shall we use a shared reminder calendar?\" Almost."
      },
      {
        "type": "exercise",
        "text": "Pick one recurring problem in the relationship. Write in three short sentences the support you feel, need and ask for."
      },
      {
        "type": "reflection",
        "text": "What makes it difficult for you to speak clearly in a relationship?"
      },
      {
        "type": "takeaway",
        "text": "Relationships are strengthened not by blaming, but by open communication and mutual solutions."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does forgetting mean that you don't care about the other person?",
            "answer": "is not."
          },
          {
            "prompt": "Does it help to openly ask for the support you need?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "6.2": {
    "title": "Listening and monitoring the conversation",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Use strategies that support attention during conversation.\nPractice listening without interrupting the other person.\nBriefly repeat the message heard."
        ]
      },
      {
        "type": "text",
        "text": "Distractions or rushing to answer may occur during a conversation. Use strategies that are easy to listen to. You can look at the face of the person you are listening to, write short key words, pause for a second before answering, and briefly repeat what was heard."
      },
      {
        "type": "text",
        "text": "For example, \"So what do you mean we should move the appointment to tomorrow?\" You can confirm that."
      },
      {
        "type": "example",
        "text": "In a work meeting, jotting down three key words will help you keep track of the main point of the conversation."
      },
      {
        "type": "exercise",
        "text": "In your next conversation with someone, try three things: listen without interrupting, capture key points, and briefly confirm what you heard."
      },
      {
        "type": "reflection",
        "text": "What is the most common challenge you face during a conversation?"
      },
      {
        "type": "takeaway",
        "text": "Good listening is not just being silent, but understanding and validating what is heard."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does short repetition improve communication?",
            "answer": "Yes."
          },
          {
            "prompt": "Is listening just waiting to be answered?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "6.3": {
    "title": "Set boundaries and resolve conflict",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding what personal boundaries are.\nPractice saying \"no\" with dignity.\nTry to solve the conflict through mutual solutions."
        ]
      },
      {
        "type": "text",
        "text": "Boundaries are about being clear about how you need others to respect you. It helps to save your time, energy and personal space. Setting boundaries isn't about controlling the other person, it's about defining what you can and can't do."
      },
      {
        "type": "text",
        "text": "\"I can't take this job now, I can see it tomorrow\" is an example. When there is a conflict, it helps to clearly define the problem, listen to the needs of both parties, and find an agreement that can be reached together."
      },
      {
        "type": "example",
        "text": "If you are frequently asked to introduce your friend, you can say, \"I don't have time today, let's decide another day.\""
      },
      {
        "type": "exercise",
        "text": "Select a condition; Write your boundary in one short, clear and respectful sentence."
      },
      {
        "type": "reflection",
        "text": "Why is it so hard for you to say \"no\"? What does setting boundaries protect you from?"
      },
      {
        "type": "takeaway",
        "text": "Healthy boundaries help maintain a relationship."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Is setting boundaries controlling others?",
            "answer": "is not."
          },
          {
            "prompt": "Is it possible to express desire with dignity?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "6.4": {
    "title": "Ask for support and build a support network",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify sources of support.\nAsk clearly for the help you need.\nUse of a collective memorandum and agreement of practice."
        ]
      },
      {
        "type": "text",
        "text": "Self-help is important. But you don't have to do it all alone. A family, friend, colleague, teacher or qualified health professional can provide support. Be specific when asking for support. Instead of saying, \"Help me,\" say, \"Can you go over the week's appointments with me every Monday?\" Almost."
      },
      {
        "type": "text",
        "text": "Define the boundaries within which you want support providers to respect your personal information."
      },
      {
        "type": "example",
        "text": "If you have trouble getting to an appointment, you can share a calendar with someone you trust or ask them to send you a note in advance."
      },
      {
        "type": "exercise",
        "text": "Choose someone you can ask. Write a message clearly describing the help you need."
      },
      {
        "type": "reflection",
        "text": "Why is it so hard to ask for support? Who is the person you trust?"
      },
      {
        "type": "takeaway",
        "text": "Asking for support is part of strength. You don't have to be alone."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Is asking for support a weakness?",
            "answer": "is not."
          },
          {
            "prompt": "Does it help to be clear about the help you need?",
            "answer": "Yes."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "7.1": {
    "title": "Self-acceptance and breaking the cycle of self-blame",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Understanding what self-acceptance means.\nIdentifying self-blaming thinking.\nPractice supportive and authentic self-talk."
        ]
      },
      {
        "type": "text",
        "text": "Self-acceptance doesn't mean taking everything for granted. It's about looking honestly at what's bothering you, acknowledging your strengths, and taking action to improve."
      },
      {
        "type": "text",
        "text": "When thinking, \"I always fail,\" you can change it to \"I struggle sometimes, but with the right support, I can improve.\" This does not negate the problem; Creates a solution space."
      },
      {
        "type": "example",
        "text": "If a task is not completed, instead of saying, \"I can't do it,\" you can say, \"This task is too big; I will break it into smaller parts.\""
      },
      {
        "type": "exercise",
        "text": "Write down one negative self-talk that you say the most. Then write a new speech that is honest but supportive."
      },
      {
        "type": "reflection",
        "text": "Do the words you say to yourself support you as a friend or embarrass you?"
      },
      {
        "type": "takeaway",
        "text": "Self-acceptance is the foundation for growth. But shaming yourself is not the answer."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does self-acceptance mean giving up for improvement?",
            "answer": "is not."
          },
          {
            "prompt": "Can supportive self-talk help with resolution?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "7.2": {
    "title": "Identify personal strengths",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify your own strengths.\nLooking for fun and energizing activities.\nLinking strength to purpose."
        ]
      },
      {
        "type": "text",
        "text": "When a person focuses only on what is difficult, they can forget what they can do. A strength can be an ability demonstrated in education, work, communication, creativity or problem solving. Not everyone has the same strength."
      },
      {
        "type": "text",
        "text": "Look at the activities that make you happy, the things that people praise you for, and the accomplishments that you are proud of. Strengths do not eliminate problems; But they help build a way that works."
      },
      {
        "type": "example",
        "text": "Even if you find it difficult to read a long document, you can learn quickly with pictures, discussions, or exercises. Knowing your learning style can help you leverage your strengths."
      },
      {
        "type": "exercise",
        "text": "Write down at least five strengths. If you can't, ask someone you trust to tell you three of your strengths."
      },
      {
        "type": "reflection",
        "text": "What do you do when time goes unnoticed? What does this tell you about your passion and strength?"
      },
      {
        "type": "takeaway",
        "text": "You're not the only thing that bothers you; There is something you can do."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Can strength be found in education or creativity?",
            "answer": "Yes."
          },
          {
            "prompt": "Do all people have the same strength?",
            "answer": "is not."
          }
        ]
      }
    ]
  },
  "7.3": {
    "title": "Choosing personal values ​​and meaningful goals",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify personal values.\nLinking goals to values.\nChoose a small, achievable goal."
        ]
      },
      {
        "type": "text",
        "text": "A value is something that is important in your life. For example, family, education, creativity, health, freedom, faith, friendship or professional development. A goal is an action that brings you closer to your value."
      },
      {
        "type": "text",
        "text": "A goal of \"spending 30 uninterrupted minutes with my family twice a week\" is more specific than a general goal of \"becoming a better person.\" When your goal aligns with your values, it makes sense to keep going."
      },
      {
        "type": "example",
        "text": "If education is important, a small goal of reading for 10 minutes each day can be chosen."
      },
      {
        "type": "exercise",
        "text": "Write down three values ​​that are important to you. Choose one small activity this week that connects to each."
      },
      {
        "type": "reflection",
        "text": "Is your goal really important to you or is it just because of the expectations of others?"
      },
      {
        "type": "takeaway",
        "text": "A meaningful goal stems from your own values."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Are values ​​and goals the same thing?",
            "answer": "They are not. A value is a direction, and a goal is an action."
          },
          {
            "prompt": "Can a small goal be associated with value?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "7.4": {
    "title": "Building a personal path to success",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Defining success by self-measures.\nIdentify strategies that work.\nMonitoring progress with small signs."
        ]
      },
      {
        "type": "text",
        "text": "Success does not mean the same thing to everyone. It can be a complete project for one success; For another, it may be continuing with small steps every day. Compare yourself to your past, not to others."
      },
      {
        "type": "text",
        "text": "Document strategies that work. For example, a short attention span, a to-do list, an evening meal, the support of someone you trust. Fix the ones that aren't working."
      },
      {
        "type": "example",
        "text": "They used to expect to work all day. But now they are able to complete two focus units. This is noticeable progress."
      },
      {
        "type": "exercise",
        "text": "Write a paragraph saying \"Success to me means...\" Then choose one action you can take next week."
      },
      {
        "type": "reflection",
        "text": "What's one small development you're most proud of recently?"
      },
      {
        "type": "takeaway",
        "text": "Measure progress by your own standards; A small success is a success."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does success mean the same thing to everyone?",
            "answer": "is not."
          },
          {
            "prompt": "Is it worth recording a little progress?",
            "answer": "Yes."
          },
          {
            "prompt": "---",
            "answer": ""
          }
        ]
      }
    ]
  },
  "8.1": {
    "title": "Summarize personal challenges and needs",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Summarize the main challenges identified in the course.\nIdentify practical supports.\nSelect a priority change area."
        ]
      },
      {
        "type": "text",
        "text": "This module will help you integrate what you have learned so far for yourself. Look at the challenges you face with focus, time management, emotions, habits, and relationships. Don't try to change them all at once. First, choose one area that has a major impact on your life."
      },
      {
        "type": "text",
        "text": "Link each challenge to the support that helps. For example, if starting a task is difficult, use a 5-minute start; Make an external reminder of things that are hard to forget."
      },
      {
        "type": "example",
        "text": "If your main challenge is staying on task, first try using a 10-minute focus time and a list of distractions."
      },
      {
        "type": "exercise",
        "text": "Write down three main challenges and one strategy to help each. Then choose just one for the next 14 days."
      },
      {
        "type": "reflection",
        "text": "What would make a big difference in your life if you made a change right now?"
      },
      {
        "type": "takeaway",
        "text": "Don't change them all at once; Start with one possible step."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Need to change all tests at once?",
            "answer": "is not."
          },
          {
            "prompt": "Does choosing a priority help?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "8.2": {
    "title": "Prepare a personal daily routine",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Coordinating morning, afternoon and evening support.\nAllocating time for focus, rest and practice.\nCreate a realistic daily plan."
        ]
      },
      {
        "type": "text",
        "text": "A personal schedule should not be a copy of someone else's schedule. Look at your work hours, family responsibilities, energy balance and strategies that help you. Include main activities, rest, meals, activities and personal time in the day."
      },
      {
        "type": "text",
        "text": "If a plan is too rigid, it will be difficult to recover when interrupted. So allow extra time and leave room for unforeseen circumstances."
      },
      {
        "type": "example",
        "text": "In the morning, you can write the three main tasks of the day, then do two focus classes, take a break in between, and prepare for tomorrow at night."
      },
      {
        "type": "exercise",
        "text": "Create a plan for the day. Include a morning routine, 1–3 main tasks, rest time, and evening preparation."
      },
      {
        "type": "reflection",
        "text": "Does your plan fit your actual time and energy?"
      },
      {
        "type": "takeaway",
        "text": "A good plan is realistic, flexible and works for you."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Should a personal plan fit into your life?",
            "answer": "Yes."
          },
          {
            "prompt": "Can it be adjusted when there is a change of plan?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "8.3": {
    "title": "Support and emergency planning",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Identify personal sponsors.\nDevelop a simple action to take when a plan goes awry.\nUnderstanding when additional professional help is needed."
        ]
      },
      {
        "type": "text",
        "text": "Life doesn't always go according to plan. Fatigue, family issues, work pressure, or an unexpected situation can interrupt a set routine. Prepare a simple fallback plan for these situations."
      },
      {
        "type": "text",
        "text": "For example, when the day breaks, do just three things: stop and identify what is needed, choose one small task, talk to someone you trust."
      },
      {
        "type": "text",
        "text": "If problems persist, worsen, or have a serious impact on life, it is important to consult a qualified health professional. This program is not a substitute for professional evaluation or treatment."
      },
      {
        "type": "example",
        "text": "If you can't stick to the plan for two days, instead of starting the whole plan over again, start with one simple task for 5 minutes."
      },
      {
        "type": "exercise",
        "text": "Create a support card with: 1) symptoms that are bothering me, 2) three steps to help, 3) who I can ask, 4) situations where I need more help."
      },
      {
        "type": "reflection",
        "text": "What do you need to get back on your plan when it ends?"
      },
      {
        "type": "takeaway",
        "text": "Having a recovery plan helps you better cope with life's changes."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "Does the cancellation of the plan mean that all efforts have been wasted?",
            "answer": "is not."
          },
          {
            "prompt": "If problems persist for a long time, is it worth consulting a qualified professional?",
            "answer": "Yes."
          }
        ]
      }
    ]
  },
  "8.4": {
    "title": "30 day personal plan and weekly review",
    "blocks": [
      {
        "type": "objectives",
        "items": [
          "Choose one major goal for 30 days.\nBreak the goal down into weekly steps.\nReview and adjust weekly performance."
        ]
      },
      {
        "type": "text",
        "text": "Create a 30-day plan to bring what you've learned to life. Choose just one main goal. Make the goal clear, measurable, and within your reach. For example, instead of saying, \"I will improve my concentration,\" you could say, \"I will do one major task for 10 minutes four days a week.\""
      },
      {
        "type": "text",
        "text": "Answer three questions each week: What did he do? What is difficult? What will I change next week? Look not only at results, but also at the effort you put in."
      },
      {
        "type": "example",
        "text": "30-Day Focus Goal: Work on a chosen task for 10 minutes four days a week, write down distractions, and do a brief review after each time."
      },
      {
        "type": "exercise",
        "text": "Complete your 30-day plan:"
      },
      {
        "type": "exercise",
        "text": "My main goal is: ______\nWhy is it important: ______\nWhat I do every week: ______\nA strategy that helps me: ______\nSupporting person/device: ______\nWeekly Review Date: ______"
      },
      {
        "type": "reflection",
        "text": "What is the one most valuable strategy you took away from this program? How do you use it starting today?"
      },
      {
        "type": "takeaway",
        "text": "Change starts with one small step. It will continue to be reviewed and adjusted."
      },
      {
        "type": "knowledge_check",
        "questions": [
          {
            "prompt": "How many major goals should a 30-day plan have?",
            "answer": "First a goal."
          },
          {
            "prompt": "What does a weekly review help?",
            "answer": "Find out what works and adjust the plan."
          },
          {
            "prompt": "---",
            "answer": ""
          },
          {
            "prompt": "# Final evaluation of the program",
            "answer": ""
          },
          {
            "prompt": "## Summary of what I learned",
            "answer": ""
          },
          {
            "prompt": "After the eight modules, the student will:",
            "answer": ""
          },
          {
            "prompt": "It can explain ADHD at a basic level.",
            "answer": ""
          },
          {
            "prompt": "When distracted, a personal strategy can be used to return to work.",
            "answer": ""
          },
          {
            "prompt": "Can organize time and activities realistically.",
            "answer": ""
          },
          {
            "prompt": "He can identify emotions and try simple strategies to deal with stress.",
            "answer": ""
          },
          {
            "prompt": "It can build small lasting habits.",
            "answer": ""
          },
          {
            "prompt": "Can ask for clear understanding and support in relationships.",
            "answer": ""
          },
          {
            "prompt": "He can accept himself without embarrassment and identify his strengths.",
            "answer": ""
          },
          {
            "prompt": "Can develop a 30-day personal development plan.",
            "answer": ""
          },
          {
            "prompt": "## Final self-assessment",
            "answer": ""
          },
          {
            "prompt": "Rate it from 0 to 10:",
            "answer": ""
          },
          {
            "prompt": "- My ability to return to work when distracted: __/10",
            "answer": ""
          },
          {
            "prompt": "- Organizing time and activities: __/10",
            "answer": ""
          },
          {
            "prompt": "- Identifying and dealing with my feelings: __/10",
            "answer": ""
          },
          {
            "prompt": "- Continuation of daily habits: __/10",
            "answer": ""
          },
          {
            "prompt": "- Treating myself kindly: __/10",
            "answer": ""
          },
          {
            "prompt": "These scores are self-reflective measures; They are not a diagnosis or treatment standard for ADHD.",
            "answer": ""
          },
          {
            "prompt": "## Last message",
            "answer": ""
          },
          {
            "prompt": "Focus doesn't always mean perfection. It's about understanding yourself, finding a strategy that works, taking small steps, and coming back after a break.",
            "answer": ""
          },
          {
            "prompt": "---",
            "answer": ""
          },
          {
            "prompt": "# CMS note for content managers",
            "answer": ""
          },
          {
            "prompt": "- Each module has 4 lessons; A total of 32 lessons.",
            "answer": ""
          },
          {
            "prompt": "- Learning content can be divided into topic, objective, explanation, example, exercise, reflection, main message and knowledge proof blocks in CMS.",
            "answer": ""
          },
          {
            "prompt": "- Maintain the same terminology, Amharic writing and practice guidelines for all modules during the next content update.",
            "answer": ""
          },
          {
            "prompt": "- Handle health questions, self-assessment results and user notes in accordance with personal data protection principles.",
            "answer": ""
          },
          {
            "prompt": "- This content is the basis of education. Review by an expert in ADHD and an Amharic language editor is recommended before publication or public presentation.",
            "answer": ""
          }
        ]
      }
    ]
  }
}
;

export const courseEnglish = {
  title: "ADHD Education and Self-Improvement Program",
  description: "8 modules and 32 lessons. An educational and self-awareness program. It does not replace medical advice or an ADHD diagnosis.",
};
