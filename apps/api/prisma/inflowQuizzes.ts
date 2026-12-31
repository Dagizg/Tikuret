/** Bilingual quiz questions from the Tikuret OCR quiz files in services/ocr/output. */
export type InflowQuizQuestionSeed = {
  en: { questionText: string; options: string[]; correctIndex: number; explanation: string };
  am: { questionText: string; options: string[]; correctIndex: number; explanation: string };
};

export const inflowQuizSeeds: Record<string, InflowQuizQuestionSeed[]> = 
{
  "Maintain_routines_with_ADHD": [
    {
      "en": {
        "questionText": "How can you tell when it's time to step back from your work and take a break to heal from overwhelm?",
        "options": [
          "Listen to your body's cues to pump the brakes",
          "You can always push through if you're determined enough",
          "When your work is done; the only cure for overwhelm is a completed to-do list"
        ],
        "correctIndex": 0,
        "explanation": "A racing heart, sweaty palms, feeling paralyzed by anxiety and inability to concentrate could all be signs that your body and mind need a reset. The more familiar you are with your own limits, the better you'll be at interpreting your body's signals."
      },
      "am": {
        "questionText": "ከስራዎ ለመውጣት እና ከጭንቀት ለመዳን እረፍት ለመውሰድ ጊዜው እንደደረሰ እንዴት ማወቅ ይችላሉ?",
        "options": [
          "ብሬክን ለማንሳት የሰውነትዎን ምልክቶች ያዳምጡ",
          "በበቂ ሁኔታ ከወሰኑ ሁል ጊዜ መግፋት ይችላሉ።",
          "ስራዎ ሲጠናቀቅ; ለጭንቀት ብቸኛው ፈውስ የተጠናቀቀ የተግባር ዝርዝር ነው።"
        ],
        "correctIndex": 0,
        "explanation": "እሽቅድምድም የሆነ ልብ፣ ላብ የበዛ መዳፎች፣ በጭንቀት ሽባነት ስሜት እና ትኩረት ማድረግ አለመቻል ሁሉም ሰውነትዎ እና አእምሮዎ ዳግም ማስጀመር እንደሚያስፈልጋቸው ምልክቶች ሊሆኑ ይችላሉ። ከራስህ ገደብ ጋር ባወቅህ መጠን፣ የሰውነትህን ምልክቶች በመተርጎም ረገድ የተሻለ ትሆናለህ።"
      }
    }
  ],
  "Choose_the_right_budget_system": [
    {
      "en": {
        "questionText": "If you are ready to start planning for your long-term financial future but you're not sure where to begin, how could you externalize your motivation to create a plan and stick with it?",
        "options": [
          "Randomly buy stocks and hope for the best",
          "Hire a Certified Financial Planner to advise you",
          "Withdraw savings in cash to physically see how much you have"
        ],
        "correctIndex": 1,
        "explanation": "With ADHD, it's important to externalize our motivation. Hiring a financial planner provides external motivation by holding us accountable and can help us make better decisions."
      },
      "am": {
        "questionText": "የረጅም ጊዜ የፋይናንሺያል የወደፊት ዕጣህን ለማቀድ ዝግጁ ከሆንክ ግን የት መጀመር እንዳለብህ እርግጠኛ ካልሆንክ፣ እቅድ ለማውጣት እና ከእሱ ጋር ለመጣበቅ ያለህን ተነሳሽነት እንዴት ውጫዊ ማድረግ ትችላለህ?",
        "options": [
          "በዘፈቀደ አክሲዮኖችን ይግዙ እና ጥሩውን ተስፋ ያድርጉ",
          "እርስዎን ለማማከር የተረጋገጠ የፋይናንስ እቅድ አውጪ ይቅጠሩ",
          "ምን ያህል እንዳለህ በአካል ለማየት ቁጠባን በጥሬ ገንዘብ አውጣ"
        ],
        "correctIndex": 1,
        "explanation": "ከ ADHD ጋር፣ ተነሳሽነታችንን ውጫዊ ማድረግ አስፈላጊ ነው። የፋይናንስ እቅድ አውጪ መቅጠር እኛን ተጠያቂ በማድረግ ውጫዊ ተነሳሽነትን ያቀርባል እና የተሻሉ ውሳኔዎችን ለማድረግ ይረዳናል."
      }
    }
  ],
  "Save_money_with_mindfulness": [
    {
      "en": {
        "questionText": "If you're ready to change the way you manage your money, which of the following steps could help you reframe your relationship with your finances?",
        "options": [
          "Let go of shame around money problems",
          "Identify invisible scripts holding you back",
          "Discover your BIG WHY for wanting to manage money better",
          "All of the above"
        ],
        "correctIndex": 3,
        "explanation": "Many of the roadblocks that keep us from managing our finances well are related to limiting beliefs about ourselves and money. Addressing those beliefs and rewriting invisible scripts is key to changing your mindset."
      },
      "am": {
        "questionText": "ገንዘብዎን የሚያስተዳድሩበትን መንገድ ለመለወጥ ዝግጁ ከሆኑ ከሚከተሉት እርምጃዎች ውስጥ የትኛው ከገንዘብዎ ጋር ያለዎትን ግንኙነት ለማሻሻል ሊረዳዎ ይችላል?",
        "options": [
          "በገንዘብ ችግር ዙሪያ ውርደትን ይተዉ",
          "እርስዎን ወደ ኋላ የሚይዙ የማይታዩ ስክሪፕቶችን ይለዩ",
          "ገንዘብን በተሻለ ሁኔታ ለማስተዳደር ስለፈለጉ የእርስዎን ትልቅ ለምን ይወቁ",
          "ከላይ ያሉት ሁሉም"
        ],
        "correctIndex": 3,
        "explanation": "ገንዘባችንን በአግባቡ እንዳንይዝ የሚያደርጉን አብዛኞቹ መንገዶች ስለ ራሳችን እና ስለ ገንዘብ ያለንን እምነት ከመገደብ ጋር የተያያዙ ናቸው። እነዚያን እምነቶች መፍታት እና የማይታዩ ስክሪፕቶችን እንደገና መፃፍ የአስተሳሰብ ለውጥ ለማድረግ ቁልፍ ነው።"
      }
    },
    {
      "en": {
        "questionText": "Why is managing money often a challenge for people with ADHD?",
        "options": [
          "Struggles with executive function make it hard to plan for the future",
          "People with ADHD are not interested in money",
          "Financial skills cannot be learned"
        ],
        "correctIndex": 0,
        "explanation": "Struggles with executive function are at the root of many ADHD-related challenges, including money problems. With practice, it is possible to take back control of your finances."
      },
      "am": {
        "questionText": "ለምንድነው ገንዘብን ማስተዳደር ብዙውን ጊዜ ADHD ላለባቸው ሰዎች ፈታኝ የሆነው?",
        "options": [
          "ከአስፈፃሚ ተግባር ጋር ያሉ ትግሎች ለወደፊት እቅድ ለማውጣት አስቸጋሪ ያደርጉታል",
          "ADHD ያለባቸው ሰዎች ገንዘብ አይፈልጉም።",
          "የፋይናንስ ችሎታዎችን መማር አይቻልም"
        ],
        "correctIndex": 0,
        "explanation": "ከአስፈፃሚ ተግባር ጋር የሚደረጉ ትግሎች የገንዘብ ችግሮችን ጨምሮ የብዙ ከ ADHD ጋር የተገናኙ ተግዳሮቶች መነሻ ናቸው። ከተለማመዱ በኋላ የእርስዎን ፋይናንስ መቆጣጠር ይቻላል."
      }
    }
  ],
  "Face_your_anxiety": [
    {
      "en": {
        "questionText": "Imagine a scenario that makes you feel really anxious. Which strategy could you apply in the moment to ease your anxiety before it escalates out of control?",
        "options": [
          "Hold your breath for 20 seconds, following up with a deep inhale",
          "Drink a cup of coffee to get your blood pumping",
          "Try to imagine all of the things that could go wrong",
          "Find a way to get out of the situation as fast as possible"
        ],
        "correctIndex": 0,
        "explanation": "This simple exercise recreates the effect of meditation and other deep breathing exercises, and it is easier to execute in the middle of a high-anxiety situation."
      },
      "am": {
        "questionText": "የምር ጭንቀት እንዲሰማህ የሚያደርግ ሁኔታ አስብ። ጭንቀትዎ ከቁጥጥር ውጭ ከመሆኑ በፊት ለማቃለል በዚህ ጊዜ የትኛውን ስልት ማመልከት ይችላሉ?",
        "options": [
          "በጥልቀት እስትንፋስ በመከተል እስትንፋስዎን ለ20 ሰከንድ ያዙ",
          "ደምዎ እንዲፈስ አንድ ኩባያ ቡና ይጠጡ",
          "ሊሳሳቱ የሚችሉትን ሁሉንም ነገሮች ለመገመት ይሞክሩ",
          "በተቻለ ፍጥነት ከሁኔታው ለመውጣት መንገድ ይፈልጉ"
        ],
        "correctIndex": 0,
        "explanation": "ይህ ቀላል የአካል ብቃት እንቅስቃሴ የማሰላሰል እና ሌሎች ጥልቅ የአተነፋፈስ ልምምዶችን ውጤት እንደገና ይፈጥራል ፣ እና በከፍተኛ ጭንቀት መሃል መፈፀም ቀላል ነው።"
      }
    },
    {
      "en": {
        "questionText": "What's the purpose of an anxiety appointment as discussed in the module?",
        "options": [
          "To expose yourself to something you're afraid of for 10 minutes each day",
          "To spend a few minutes each day writing out a list of things you're worried about",
          "To spend time doing something that makes you forget about your worries"
        ],
        "correctIndex": 1,
        "explanation": "You can write about anything, no matter how big or small. At the end of your appointment, consider crumpling up the paper and throwing it away to symbolize overcoming your worries."
      },
      "am": {
        "questionText": "በሞጁሉ ውስጥ እንደተገለፀው የጭንቀት ቀጠሮ ዓላማ ምንድን ነው?",
        "options": [
          "በየቀኑ ለ10 ደቂቃ ለሚፈሩት ነገር እራስዎን ለማጋለጥ",
          "የሚያሳስቧቸውን ነገሮች ዝርዝር በመጻፍ በየቀኑ ጥቂት ደቂቃዎችን ለማሳለፍ",
          "ስለ ጭንቀትዎ የሚያስረሳዎትን ነገር ለማድረግ ጊዜ ለማሳለፍ"
        ],
        "correctIndex": 1,
        "explanation": "ምንም ያህል ትልቅም ይሁን ትንሽ ስለማንኛውም ነገር መጻፍ ይችላሉ። በቀጠሮዎ መጨረሻ ላይ ጭንቀትዎን ለማሸነፍ ወረቀቱን መጨፍለቅ እና መጣል ያስቡበት።"
      }
    },
    {
      "en": {
        "questionText": "Suppose you experience severe social anxiety. What's a tiny step you could take to begin to face your anxiety?",
        "options": [
          "Attend a karaoke night by yourself and perform onstage for the crowd",
          "Text an old friend and tell them you want to catch up",
          "Go up to a random group of people at the bar and introduce yourself"
        ],
        "correctIndex": 1,
        "explanation": "For someone with social anxiety, a drastic leap into social interaction could backfire. By texting someone you know, you can dip your toe in the water without totally shocking your system."
      },
      "am": {
        "questionText": "ከባድ ማህበራዊ ጭንቀት ያጋጥምዎታል እንበል። ጭንቀትዎን ለመቋቋም ምን ትንሽ እርምጃ መውሰድ ይችላሉ?",
        "options": [
          "ለብቻዎ የካራኦኬ ምሽት ተገኝ እና መድረክ ላይ ለህዝቡ አሳይ",
          "ለቀድሞ ጓደኛዎ ይላኩ እና ማግኘት እንደሚፈልጉ ይንገሯቸው",
          "በቡና ቤቱ ውስጥ ወደተሰበሰቡ የሰዎች ቡድን ይሂዱ እና እራስዎን ያስተዋውቁ"
        ],
        "correctIndex": 1,
        "explanation": "ማህበራዊ ጭንቀት ላለበት ሰው፣ ወደ ማህበራዊ መስተጋብር ውስጥ ዘልቆ መግባት ወደ ኋላ መመለስ ይችላል። ለሚያውቁት ሰው የጽሑፍ መልእክት በመላክ ሲስተምዎን ሙሉ በሙሉ ሳያስደነግጡ ጣትዎን በውሃ ውስጥ መንከር ይችላሉ።"
      }
    }
  ],
  "Stop_mind_reading": [
    {
      "en": {
        "questionText": "Imagine you get a note from your roommate saying they've decided to move out, but the note gives no reason. Which thought reflects curiosity about the facts instead of an impulsive unhelpful thought?",
        "options": [
          "I never liked living with them anyway. They always left their dirty dishes in the sink.",
          "I wonder why they've decided to move. I'll ask them without jumping to conclusions.",
          "My roommate probably wants revenge for the time I was late with my half of the rent.",
          "They must think I'm a terrible roommate and they're sick of living with me."
        ],
        "correctIndex": 1,
        "explanation": "This thought acknowledges that you don't know why your roommate is moving out. Instead of making an assumption based on how you feel, check the facts and get more information."
      },
      "am": {
        "questionText": "ከክፍል ጓደኛዎ ለመልቀቅ እንደወሰኑ የሚገልጽ ማስታወሻ እንደደረሰዎት አስቡት ነገር ግን ማስታወሻው ምንም ምክንያት አይሰጥም። ከማይጠቅም ሐሳብ ይልቅ ስለእውነታው ያለውን ጉጉት የሚያንፀባርቀው የትኛው ሐሳብ ነው?",
        "options": [
          "ለማንኛውም አብሬያቸው መኖር አልወድም ነበር። ሁልጊዜ የቆሸሹ ሳህኖቻቸውን በመታጠቢያ ገንዳ ውስጥ ይተዉታል.",
          "ለምን ለመንቀሳቀስ እንደወሰኑ ይገርመኛል። ወደ መደምደሚያው ሳልዘልል እጠይቃቸዋለሁ።",
          "አብሮኝ የሚኖረው ከኪራይ ግማሽ ያረፍኩበትን ጊዜ ለመበቀል ይፈልጋል።",
          "እነሱ እኔ በጣም አስፈሪ የሆነ የክፍል ጓደኛ እንደሆንኩ አድርገው ያስቡ እና ከእኔ ጋር ለመኖር ታምመዋል።"
        ],
        "correctIndex": 1,
        "explanation": "ይህ ሀሳብ አብሮህ የሚኖረው ለምን እንደሆነ እንደማታውቅ እውቅና ይሰጣል። በተሰማዎት ስሜት ላይ ተመርኩዞ ግምትን ከማድረግ ይልቅ እውነታውን ያረጋግጡ እና ተጨማሪ መረጃ ያግኙ።"
      }
    }
  ],
  "Avoid_Mind_Reading": [
    {
      "en": {
        "questionText": "Suppose you call your partner and they don't answer. Instead of assuming they're busy, you jump to the conclusion that something terrible happened. Which cognitive roadblock is this?",
        "options": [
          "All-or-nothing thinking",
          "Catastrophizing",
          "Mind reading",
          "Emotional reasoning"
        ],
        "correctIndex": 1,
        "explanation": "We may catastrophize when something happens differently than we expected or we don't have the full picture. Our minds fill the gap with the most extreme version of the story."
      },
      "am": {
        "questionText": "ለባልደረባዎ ደውለው አይመልሱም እንበል። ስራ እንደበዛባቸው ከመገመት ይልቅ አንድ አሰቃቂ ነገር ተፈጠረ ወደሚል መደምደሚያ ደርሰሃል። ይህ የትኛው የግንዛቤ መንገድ ነው?",
        "options": [
          "ሁሉም-ወይም-ምንም ማሰብ",
          "መቅሰፍት",
          "አእምሮ ማንበብ",
          "ስሜታዊ አስተሳሰብ"
        ],
        "correctIndex": 1,
        "explanation": "ከጠበቅነው በተለየ ሁኔታ አንድ ነገር ሲከሰት ወይም ሙሉ ምስል ከሌለን ጥፋት ልንደርስ እንችላለን። አእምሯችን ክፍተቱን እጅግ በጣም ጽንፍ በሆነው የታሪኩ ስሪት ይሞላል።"
      }
    }
  ],
  "Manage_angry_outbursts": [
    {
      "en": {
        "questionText": "Imagine you're in an argument with your partner and they say something that really strikes a nerve. Which is the best way to deal with your anger in the heat of the moment?",
        "options": [
          "Tell your partner you need space to calm down before you can engage respectfully",
          "Continue the conversation and silently bottle up your emotions",
          "Insult your partner to make them feel your pain",
          "Release your anger by throwing something at the wall"
        ],
        "correctIndex": 0,
        "explanation": "If you can safely walk away, take a few minutes alone to let your anger pass, then return with a clear mind. Let them know you will be back."
      },
      "am": {
        "questionText": "ከትዳር ጓደኛህ ጋር ጠብ ውስጥ እንዳለህ አስብ እና ነርቭን የሚነካ ነገር ተናገሩ። በጊዜው ሙቀት ውስጥ ቁጣዎን ለመቋቋም ከሁሉ የተሻለው መንገድ የትኛው ነው?",
        "options": [
          "በአክብሮት ከመሳተፍዎ በፊት ለመረጋጋት ቦታ እንደሚፈልጉ ለባልደረባዎ ይንገሩ",
          "ውይይቱን ይቀጥሉ እና ስሜትዎን በጸጥታ ያሽጉ",
          "ህመምህ እንዲሰማቸው ባልደረባህን ስድብ",
          "ግድግዳው ላይ የሆነ ነገር በመጣል ቁጣዎን ይልቀቁ"
        ],
        "correctIndex": 0,
        "explanation": "በደህና መሄድ ከቻሉ፣ ቁጣዎ እንዲያልፍ ለማድረግ ጥቂት ደቂቃዎችን ብቻ ይውሰዱ፣ ከዚያ በንጹህ አእምሮ ይመለሱ። እንደሚመለሱ ያሳውቋቸው።"
      }
    },
    {
      "en": {
        "questionText": "A coworker blames you in a meeting for a project that went wrong. Your instinct is to get angry and defend yourself. How could you apply the Opposite Urge strategy to control your reaction?",
        "options": [
          "Stand up and abruptly walk out of the meeting with no explanation",
          "Slow your breathing with deep breaths through your nose",
          "Point out something your coworker did wrong to deflect attention"
        ],
        "correctIndex": 1,
        "explanation": "Slowing your breathing with deep breaths through your nose is the best approach to anger if you can't leave the room. Handle the situation after you have had time to process your emotions."
      },
      "am": {
        "questionText": "አንድ የስራ ባልደረባህ በስብሰባ ላይ ለተሳሳተ ፕሮጀክት ተጠያቂ ያደርጋል። ስሜትህ ተናደድክ እና እራስህን መከላከል ነው። ምላሽዎን ለመቆጣጠር ተቃራኒውን የግፊት ስልት እንዴት ተግባራዊ ማድረግ ይችላሉ?",
        "options": [
          "ተነሱ እና ያለምንም ማብራሪያ በድንገት ከስብሰባው ውጡ",
          "በአፍንጫዎ በጥልቅ እስትንፋስ እስትንፋስዎን ይቀንሱ",
          "ትኩረትን ለማንሳት የስራ ባልደረባዎ የሆነ ስህተት እንዳደረገ ይጠቁሙ"
        ],
        "correctIndex": 1,
        "explanation": "በአፍንጫዎ በጥልቅ እስትንፋስ እስትንፋስዎን ማቀዝቀዝ ከክፍሉ መውጣት ካልቻሉ ለቁጣ ምርጡ መንገድ ነው። ስሜትዎን ለማስኬድ ጊዜ ካገኙ በኋላ ሁኔታውን ይያዙ."
      }
    }
  ],
  "Have_an_end_cue": [
    {
      "en": {
        "questionText": "You've just logged off from work, but your mind is still racing with thoughts about a project. What should you do to start winding down?",
        "options": [
          "Do a brain dump to help you transition out of work mode",
          "Keep thinking about the project until you fall asleep",
          "Start a new work task to stay productive"
        ],
        "correctIndex": 0,
        "explanation": "Take a few minutes to write down all the thoughts running through your head. Then put the paper away and don't look at it again until the next day."
      },
      "am": {
        "questionText": "አሁን ከስራ ወጥተሃል፣ ነገር ግን አእምሮህ አሁንም ስለ አንድ ፕሮጀክት በማሰብ እየሮጠ ነው። ማሽቆልቆል ለመጀመር ምን ማድረግ አለብዎት?",
        "options": [
          "ከስራ ሁኔታ ለመውጣት እንዲረዳዎ የጭንቅላት ቆሻሻን ያድርጉ",
          "እንቅልፍ እስኪወስዱ ድረስ ስለ ፕሮጀክቱ ማሰብዎን ይቀጥሉ",
          "ውጤታማ ለመሆን አዲስ ስራ ይጀምሩ"
        ],
        "correctIndex": 0,
        "explanation": "በጭንቅላታችሁ ውስጥ የሚሄዱትን ሁሉንም ሀሳቦች ለመጻፍ ጥቂት ደቂቃዎችን ይውሰዱ። ከዚያም ወረቀቱን ያስቀምጡ እና እስከሚቀጥለው ቀን ድረስ እንደገና አይዩት."
      }
    }
  ],
  "Pay_off_debt_with_a_snowball_method": [
    {
      "en": {
        "questionText": "Suppose you owe $3,000 on a credit card, $7,500 on an auto loan, and $300 on an overdue medical bill. How could you apply the snowball method?",
        "options": [
          "Pay off the medical bill first because it's the lowest",
          "Pay off the auto loan first because it is the largest debt",
          "Pay off the credit card first because it has the highest interest"
        ],
        "correctIndex": 0,
        "explanation": "The main principle of the snowball method is to pay off your smallest debts first. The sense of accomplishment builds momentum to tackle larger debts."
      },
      "am": {
        "questionText": "በክሬዲት ካርድ 3,000 ዶላር፣ በአውቶ ብድር 7,500 ዶላር፣ እና 300 ዶላር ዘግይቶ ላለው የህክምና ክፍያ ዕዳ አለብህ እንበል። የበረዶ ኳስ ዘዴን እንዴት መተግበር ይችላሉ?",
        "options": [
          "ዝቅተኛው ስለሆነ መጀመሪያ የሕክምና ሂሳቡን ይክፈሉ።",
          "ትልቁ ዕዳ ስለሆነ በመጀመሪያ የመኪናውን ብድር ይክፈሉ።",
          "የክሬዲት ካርዱን መጀመሪያ ከፍለው ይክፈሉት ምክንያቱም ከፍተኛ ፍላጎት ስላለው"
        ],
        "correctIndex": 0,
        "explanation": "የበረዶ ኳስ ዘዴ ዋናው መርህ በመጀመሪያ ትንሹን እዳዎን መክፈል ነው. ትልቅ እዳዎችን ለመቅረፍ የስኬት ስሜት ይገነባል።"
      }
    }
  ],
  "Settle_for_good_enough": [
    {
      "en": {
        "questionText": "Suppose you're feeling overwhelmed by a project and your perfectionism is getting the best of you. Which strategy could get you out of the perfectionistic rut?",
        "options": [
          "Aim for C+ work, then go back and make revisions later",
          "Think really hard until you have the perfect plan",
          "Give up on the project until you feel motivated"
        ],
        "correctIndex": 0,
        "explanation": "Perfect is often the enemy of good. Not everything you do has to be worthy of an A+, so make imperfection your goal to ease your anxiety around a task."
      },
      "am": {
        "questionText": "በፕሮጀክት መጨናነቅ እየተሰማህ ነው እና ፍጽምናዊነትህ ምርጡን እያገኘህ ነው እንበል። የትኛው ስልት ነው ከፍጽምና ከሚታይበት ጥፋት ሊያወጣዎት የሚችለው?",
        "options": [
          "የC+ ስራን አላማው፣ ከዚያ ወደ ኋላ ተመለስ እና በኋላ ላይ ክለሳዎችን አድርግ",
          "ትክክለኛውን እቅድ እስክታገኝ ድረስ በደንብ አስብ",
          "ተነሳሽነት እስኪሰማዎት ድረስ በፕሮጀክቱ ላይ ይተዉት።"
        ],
        "correctIndex": 0,
        "explanation": "ፍፁም ብዙውን ጊዜ የመልካም ጠላት ነው። የምታደርጉት ነገር ሁሉ ለA+ ብቁ መሆን የለበትም፣ ስለዚህ በአንድ ተግባር ዙሪያ ያለዎትን ጭንቀት ለማቃለል አለፍጽምናን ግባችሁ ያድርጉ።"
      }
    }
  ],
  "Take_control_of_your_morning": [
    {
      "en": {
        "questionText": "When it comes to our mornings, which of the following is a common roadblock for people with ADHD?",
        "options": [
          "All of the above",
          "Having no set routine to follow",
          "Losing track of essential items like our keys and wallet",
          "Falling into the trap of one-more-thing-itis"
        ],
        "correctIndex": 0,
        "explanation": "Any of these things can trip us up and make us run late. Creating a well-planned morning routine can help us avoid these common pitfalls."
      },
      "am": {
        "questionText": "ወደ ማለዳችን ስንመጣ፣ ከሚከተሉት ውስጥ ADHD ላለባቸው ሰዎች የተለመደ መንገድ የትኛው ነው?",
        "options": [
          "ከላይ ያሉት ሁሉም",
          "ለመከተል ምንም የተወሰነ የዕለት ተዕለት እንቅስቃሴ የለዎትም።",
          "እንደ ቁልፎቻችን እና ቦርሳዎቻችን ያሉ አስፈላጊ ነገሮችን ዱካ ማጣት",
          "አንድ-ተጨማሪ-ነገር-itis ወጥመድ ውስጥ መውደቅ"
        ],
        "correctIndex": 0,
        "explanation": "ከእነዚህ ነገሮች ውስጥ ማንኛቸውም ሊያደናቅፉን እና ዘግይተው እንድንሮጥ ያደርገናል። በደንብ የታቀደ የጠዋት አሠራር መፍጠር እነዚህን የተለመዱ ወጥመዶች ለማስወገድ ይረዳናል."
      }
    },
    {
      "en": {
        "questionText": "You've never been a morning person. Is it possible to stick to a morning routine when you can barely get out of bed without hitting the snooze button?",
        "options": [
          "With the right tools and support, anything is possible",
          "It's a nice idea, but you could never be that organized",
          "Not possible—you've tried and failed a dozen times already"
        ],
        "correctIndex": 0,
        "explanation": "Even if you've tried unsuccessfully to stick to a morning routine, don't let that stop you from trying again. Once you find a routine that works, you'll reap the benefits all day."
      },
      "am": {
        "questionText": "የጠዋት ሰው ሆነህ አታውቅም። የማሸለቢያ ቁልፍን ሳትነካ ከአልጋህ መውጣት በማይቻልበት ጊዜ የጠዋትን አሠራር መከተል ይቻላል?",
        "options": [
          "በትክክለኛ መሳሪያዎች እና ድጋፍ, ሁሉም ነገር ይቻላል",
          "ጥሩ ሀሳብ ነው፣ ግን በፍፁም እንደዚህ የተደራጁ መሆን አይችሉም",
          "አይቻልም—ከዚህ በፊት ደርዘን ጊዜ ሞክረህ ወድቀሃል"
        ],
        "correctIndex": 0,
        "explanation": "በማለዳው የዕለት ተዕለት እንቅስቃሴዎ ላይ ለመቆየት ሞክረው ባይሳካም እንኳን፣ ያ እንደገና ከመሞከር እንዲያግድዎት አይፍቀዱ። አንዴ የሚሰራ መደበኛ ስራ ካገኙ ቀኑን ሙሉ ጥቅሞቹን ያገኛሉ።"
      }
    }
  ],
  "Relationships": [
    {
      "en": {
        "questionText": "When we feel rejected by someone, which of the following is a healthy way to cope with those feelings?",
        "options": [
          "Cut the other person out of your life",
          "Seek support from friends and family",
          "Blame yourself for the rejection"
        ],
        "correctIndex": 1,
        "explanation": "When we bring shame into the light, it loses its hold on us. Being vulnerable with friends and family can also strengthen your connection with them."
      },
      "am": {
        "questionText": "አንድ ሰው እንደተቀበልን ሲሰማን ከሚከተሉት ውስጥ እነዚያን ስሜቶች ለመቋቋም ጤናማ መንገድ የትኛው ነው?",
        "options": [
          "ሌላውን ሰው ከህይወትዎ ውስጥ ያስወግዱት",
          "ከጓደኞች እና ከቤተሰብ ድጋፍ ይጠይቁ",
          "ላለመቀበል እራስህን ተጠያቂ አድርግ"
        ],
        "correctIndex": 1,
        "explanation": "ውርደትን ወደ ብርሃን ስናመጣው በኛ ላይ የሚይዘውን ያጣል። ከጓደኞች እና ቤተሰብ ጋር ተጋላጭ መሆን ከነሱ ጋር ያለዎትን ግንኙነት ያጠናክራል።"
      }
    }
  ],
  "ADHD_falling_asleep": [
    {
      "en": {
        "questionText": "Which of the following activities is recommended before bed for someone who has trouble falling asleep?",
        "options": [
          "Listen to a podcast",
          "Do a breathing exercise",
          "Play a mind game to relax",
          "All of the above"
        ],
        "correctIndex": 3,
        "explanation": "Keeping your mind occupied with a non-overstimulating activity can help. If you can't fall asleep, try any of these activities to calm down."
      },
      "am": {
        "questionText": "እንቅልፍ የመተኛት ችግር ላለበት ሰው ከመተኛቱ በፊት ከሚከተሉት ተግባራት ውስጥ የትኛው ይመከራል?",
        "options": [
          "ፖድካስት ያዳምጡ",
          "የመተንፈስ ልምምድ ያድርጉ",
          "ለመዝናናት የአእምሮ ጨዋታ ይጫወቱ",
          "ከላይ ያሉት ሁሉም"
        ],
        "correctIndex": 3,
        "explanation": "አእምሮዎን ከመጠን በላይ በሚያነቃቁ እንቅስቃሴዎች እንዲጠመድ ማድረግ ይረዳል። እንቅልፍ መተኛት ካልቻሉ፣ ለማረጋጋት ከእነዚህ እንቅስቃሴዎች ውስጥ አንዱን ይሞክሩ።"
      }
    }
  ],
  "10_3_2_1_0_Routine": [
    {
      "en": {
        "questionText": "Which of the following is not part of the 10-3-2-1-0 formula?",
        "options": [
          "No caffeine 10 hours before bed",
          "No water three hours before bed",
          "No work two hours before bed",
          "No screens one hour before bed"
        ],
        "correctIndex": 1,
        "explanation": "The three in the 10-3-2-1-0 formula is for food, alcohol, and other beverages, not water. Water is fine unless you wake up several times at night to use the bathroom."
      },
      "am": {
        "questionText": "ከሚከተሉት ውስጥ የ10-3-2-1-0 ቀመር አካል ያልሆነው የትኛው ነው?",
        "options": [
          "ከመተኛት በፊት 10 ሰዓታት በፊት ካፌይን የለም",
          "ከመተኛቱ በፊት ከሶስት ሰዓታት በፊት ውሃ አይጠጡ",
          "ከመተኛቱ ሁለት ሰዓት በፊት ምንም ሥራ የለም",
          "ከመተኛቱ አንድ ሰዓት በፊት ማያ ገጽ አይታይም"
        ],
        "correctIndex": 1,
        "explanation": "በ10-3-2-1-0 ቀመር ውስጥ ያሉት ሶስቱ ለምግብ፣ ለአልኮል እና ለሌሎች መጠጦች እንጂ ውሃ አይደሉም። መጸዳጃ ቤቱን ለመጠቀም በምሽት ብዙ ጊዜ ካልተነሱ በስተቀር ውሃ ጥሩ ነው።"
      }
    }
  ],
  "Focus_on_what_matters": [
    {
      "en": {
        "questionText": "Which of the following is not part of the SMASH acronym for getting started?",
        "options": [
          "Stop worrying",
          "Make a list",
          "Acceptance",
          "Hurry"
        ],
        "correctIndex": 0,
        "explanation": "SMASH stands for Shake it out, Make a list, Acceptance, Set a timer, and Hurry. Use these steps to get started when you feel stuck on an overwhelming task."
      },
      "am": {
        "questionText": "ከሚከተሉት ውስጥ ለመጀመር የ SMASH ምህፃረ ቃል አካል ያልሆነው የትኛው ነው?",
        "options": [
          "መጨነቅ አቁም።",
          "ዝርዝር ያዘጋጁ",
          "መቀበል",
          "ፍጠን"
        ],
        "correctIndex": 0,
        "explanation": "SMASH ማለት Shake it out፣ ዝርዝር ፍጠር፣ ተቀበል፣ ሰዓት ቆጣሪ አዘጋጅ እና ፍጠን ማለት ነው። ከአቅም በላይ በሆነ ሥራ ላይ እንደተቀረቀረ ሲሰማህ ለመጀመር እነዚህን ደረጃዎች ተጠቀም።"
      }
    },
    {
      "en": {
        "questionText": "You've created an Eisenhower matrix to organize your to-do list. Now what?",
        "options": [
          "That's enough work for one day—time to relax",
          "Dive right into the first task under the \"do it now\" category",
          "Break down the tasks under the \"do it now\" category into manageable steps"
        ],
        "correctIndex": 2,
        "explanation": "Breaking tasks into manageable steps makes them seem less intimidating and more achievable. For example, \"writing a report\" becomes \"open document, outline report, write introduction.\""
      },
      "am": {
        "questionText": "የተግባር ዝርዝርዎን ለማደራጀት የአይዘንሃወር ማትሪክስ ፈጥረዋል። አሁን ምን?",
        "options": [
          "ያ ለአንድ ቀን በቂ ስራ ነው - ለመዝናናት ጊዜ",
          "በ\"አሁኑኑ አድርግ\" ምድብ ስር ወደ መጀመሪያው ተግባር ይዝለሉ",
          "በ\"አሁን አድርግ\" በሚለው ምድብ ስር ያሉትን ተግባራት ወደ ማስተዳደር ደረጃዎች ከፋፍል።"
        ],
        "correctIndex": 2,
        "explanation": "ተግባራትን ወደ ማስተዳደር ደረጃዎች መስበር ብዙም የሚያስፈሩ እና የበለጠ ሊደረስባቸው የሚችሉ እንዲመስሉ ያደርጋቸዋል። ለምሳሌ፣ “ሪፖርት መፃፍ” “ክፍት ሰነድ፣ ዝርዝር ዘገባ፣ መግቢያ ጻፍ” ይሆናል።"
      }
    },
    {
      "en": {
        "questionText": "Which of the following tasks would best fit under the \"delegate\" category of the Eisenhower matrix?",
        "options": [
          "Prepare for a presentation you have to give",
          "Pick up dinner for you and your partner",
          "Design the company strategy"
        ],
        "correctIndex": 1,
        "explanation": "Delegate tasks that can easily be done by someone else. You could ask your partner to pick up dinner or order food for delivery."
      },
      "am": {
        "questionText": "ከሚከተሉት ተግባራት ውስጥ በአይዘንሃወር ማትሪክስ \"ውክልና\" ምድብ ስር የሚስማማው የትኛው ነው?",
        "options": [
          "መስጠት ያለብዎትን የዝግጅት አቀራረብ ያዘጋጁ",
          "ለእርስዎ እና ለባልደረባዎ እራት ይውሰዱ",
          "የኩባንያውን ስትራቴጂ ይንደፉ"
        ],
        "correctIndex": 1,
        "explanation": "በሌላ ሰው በቀላሉ ሊከናወኑ የሚችሉ ተግባራትን ውክልና መስጠት። እራት እንዲወስድ ወይም ለማድረስ ምግብ እንዲያዝልዎ አጋርዎን መጠየቅ ይችላሉ።"
      }
    }
  ],
  "Unpack_your_limiting_beliefs": [
    {
      "en": {
        "questionText": "Which of the following is the best example of all-or-nothing thinking?",
        "options": [
          "Telling yourself you'll never succeed in life after a recruiter turns down your job application",
          "Assuming someone is annoyed with you because they send you a one-word text message",
          "Convincing yourself that a rash on your arm is a sign of a deadly illness",
          "Believing that the barista messed up your coffee on purpose to sabotage you"
        ],
        "correctIndex": 0,
        "explanation": "When we use a single event as evidence to construct a broader narrative, we engage in all-or-nothing thinking. Instead, zoom out and look at the overall trends before making an assessment."
      },
      "am": {
        "questionText": "ከሚከተሉት ውስጥ ከሁሉ የተሻለው የሁሉም ወይም ምንም የማሰብ ምሳሌ የሆነው የትኛው ነው?",
        "options": [
          "መልማይ የስራ ማመልከቻዎን ውድቅ ካደረገ በኋላ በህይወትዎ መቼም እንደማይሳካ ለራስ መንገር",
          "አንድ ሰው የአንድ ቃል የጽሑፍ መልእክት ስለላከልዎት ያናደዳቸው እንደሆነ መገመት",
          "በክንድዎ ላይ ያለው ሽፍታ ገዳይ በሽታ ምልክት እንደሆነ እራስዎን ማሳመን",
          "ባሬስታው አንተን ለማበላሸት ሆን ብሎ ቡናህን እንዳበላሸው በማመን"
        ],
        "correctIndex": 0,
        "explanation": "ሰፋ ያለ ትረካ ለመገንባት አንድን ክስተት እንደማስረጃ ስንጠቀም፣ ሁሉንም ወይም ምንም በማሰብ ውስጥ እንገባለን። ይልቁንስ ግምገማ ከማድረግዎ በፊት አሳዩን እና አጠቃላይ አዝማሚያዎችን ይመልከቱ።"
      }
    }
  ],
  "Journal_about_shame": [
    {
      "en": {
        "questionText": "Which of the following is the best example of toxic shame?",
        "options": [
          "Feeling sick to your stomach after eating fast food",
          "Making fun of your friend after they get catfished on a dating app",
          "Feeling like a worthless human being for a week when you didn't get invited to a coworker's wedding"
        ],
        "correctIndex": 2,
        "explanation": "It can be disappointing not to be invited to something, but chances are it has nothing to do with you. Assigning too much significance to what we perceive as rejection causes toxic shame."
      },
      "am": {
        "questionText": "ከሚከተሉት ውስጥ በጣም ጥሩው የመርዛማ ውርደት ምሳሌ የትኛው ነው?",
        "options": [
          "ፈጣን ምግብ ከተመገቡ በኋላ በሆድዎ ላይ ህመም ይሰማዎታል",
          "በጓደኛዎ የፍቅር ጓደኝነት መተግበሪያ ላይ ካትፊሽ ከተደረጉ በኋላ ማሾፍ",
          "ለሳምንት ያህል ለስራ ባልደረባህ ሰርግ ሳትጠራህ ዋጋ እንደሌለው ሰው እየተሰማህ ነው።"
        ],
        "correctIndex": 2,
        "explanation": "ወደ አንድ ነገር አለመጋበዝ ሊያሳዝን ይችላል፣ ግን እድሉ ከእርስዎ ጋር ምንም ግንኙነት የለውም። እንደ ውድቅ ለምናውቀው ነገር በጣም ብዙ ጠቀሜታ መመደብ መርዛማ ውርደትን ያስከትላል።"
      }
    }
  ]
}
;
