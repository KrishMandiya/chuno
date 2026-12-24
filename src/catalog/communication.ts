import type { Subject } from '../types';

/** English and soft skills: first speaking English, then a good voice, good conversations, an audience, and people. */
export const COMMUNICATION: Subject = {
  id: 'communication',
  name: 'Communication',
  lessonsOnly: true,
  steps: [
    {
      id: 'en-start',
      name: 'Start speaking English',
      note: 'Say every sentence out loud. That matters more than watching a lot.',
      main: ['Y07dnUKwqyw', 'LgWEM0iqWw0', '4KBxfsVrVf4', 'f020SCebPLE'],
      only: { hinglish: ['Y07dnUKwqyw', 'LgWEM0iqWw0', 'HeI_PHoH498', '4KBxfsVrVf4'], english: ['cyEF5_BKW5k', 'f020SCebPLE', 'vkyUojDJmWM', 'B7WW8V-xg4w'] },
      more: ['pMNRDL_8eug', 'aTMw0umcPtg', 'wQ64bZdKZrg', 'zJEcprt9kCE', '951xktt7s6Q', '9DugJOF9g3w'],
      has: /\benglish\b|अंग्रे(?:ज़?|\u095b)ी|इंग्लिश|daily use (?:sentences|phrases|words)|introduce yourself|self introduction/iu,
      not: /fluen|pronounc|pronunciation|accent|think in|shadowing|translat|mistakes?\b|\bwrong\b|incorrect|गलत|ग़लत|native speakers?|fast english|listening|idioms?|phrasal|collocation|contractions|formal|grammar|ग्रामर|tenses?\b|\bverbs?\b|\bnouns?\b|preposition|articles?\b|conditional|narration|passive|clauses?\b|vocabulary|advanced|public speaking|presentation/iu,
    },
    {
      id: 'en-fluent',
      name: 'Fluent, correct English',
      main: ['KQXNvmOEk0Q', 'c5vlIZje5Fk', 'z7rIZJyp4cs', 'hKjQAWtOu4M', 'D70TCzQV4zM'],
      only: { english: ['llPX7JMY_zw', 'TP7dCLK3YUY', 'hKjQAWtOu4M', 'CzdVJ7gXmsw'] },
      more: ['QT9TUgsuzLc', 'VpmaPqUUe3Y', '67TgyZQaig4', 'DcWSa4uB42k', '9PmA2bHLkBk', 'm0Ho6H1BClI', 'hlHM3HRFrTA'],
      has: /\benglish\b|अंग्रे(?:ज़?|\u095b)ी|इंग्लिश|pronunciation|mispronounc|vocabulary|\bgrammar\b|\btenses?\b|\b(?:pro)?nouns?\b|\badjectives?\b|\b(?:ad)?verbs?\b|prepositions?|conjunctions?|infinitives?|\bclauses?\b|conditional sentences?|passive voice|narration|(?:indirect|reported) speech|\bidioms?\b|collocations?|\bfluen(?:t|cy|tly)\b|native speakers?|practi[cs]e speaking|speaking partner|(?:can[’']?t|cannot) speak\b|(?:use|know) (?:these|the) words/iu,
      not: /public speaking|presentation/i,
    },
    {
      id: 'voice',
      name: 'Voice and confidence',
      main: ['J-P3UilVgmQ', '92RjhDDrURo', 'QLqTYtka2Vg', 'PiNN-HmHu7A', 'zL2vTAvdP3E'],
      only: { english: ['YyWZmdkPfDM', 'PiNN-HmHu7A', 'Vbfg1N2Jirw', 'tt6kECewfIU'] },
      more: ['qrAg1gG6x8Q', 'ImBcrDr8UsY', '3gqQevdM7xM', 'I0iSpVJqiGg', 'hIFCxzdSGfU', '3v0q70uCXQM', 'VlWNDo0LQPg', 'Rj5W40LjspA'],
      has: /\bvoice\b|\bvocal\b|\btonality\b|speaking (?:problems?|habits?)|how to sound|speak like a|tone of|articulat|speech clarity|speak(?:ing)? (?:more |so |better |very )?(?:clear|slow|loud|confident|with (?:confidence|conviction|authority|clarity))|clear(?:er|ly)\b|filler words?|\bfillers\b|rambl|stutter|stammer|mumbl|body language|posture|\bgestures?\b|eye contact|\bconfiden(?:t|ce)\b|\bshy(?:ness)?\b|charisma|executive presence|\bintrovert/i,
      not: /\benglish\b|public speaking|\bstage\b|audience|\bspeech(?:es)?\b(?! clarity)|camera|interview|conversation|presentation|storytell|leader|conflict|argument|negotiat|difficult|reacts?\b|respect|makeup|weight|teeth|braces/i,
    },
    {
      id: 'talk',
      name: 'Good conversations',
      main: ['VczVqHJW0gg', 'vULoIGxBYA4', '3mHEnidEC-c', 'DHAI_gR0HgA'],
      only: { hinglish: ['-ci6sEE7xdg', 'VczVqHJW0gg', 'vULoIGxBYA4'], english: ['6JN0nWi_KCU', '3mHEnidEC-c', 'DHAI_gR0HgA', 'nomDXFOCSdg'] },
      more: ['hE6I9apUvrk', 'I3LcSMYPGsA', 'yNQf5YFL2Ns', 'HlY0Awdpf9U', 'Loh8nYQdOCQ', 'elFdkfSNlpE', 'LQaEv6P4ooM', 'IKUoAPwevnY', 'pmXwCU4sSkA'],
      has: /conversation|small talk|talk to (?:any(?:one|body)|people|strangers)|communicat|\blisten(?:ing|er)?\b|\brapport\b|(?:ask(?:ing)?|better|good|great) questions|interpersonal|emotional intelligence|empath|first impression|likea?ble|soft skills?|make friends|remembering names|etiquette|good manners/i,
      not: /\benglish\b|difficult|\bhard\b|argument|conflict|boundar|assertive|criticism|public speaking|\bstage\b|presentation|\bspeech\b|camera|storytell|leader|manager|\bboss\b|negotiat|persua|\bsales\b|theor(?:y|ies)|\bmodels?\b|degree|mckinsey|reacts?\b|toxic/i,
    },
    {
      id: 'stage',
      name: 'Speak to an audience',
      main: ['t29mOZuLZec', 'JdkD7qFPUT8', '1vDkqCHFyhg', 'hN7vsXAUCgk', 'tW3WDNjT6gk'],
      only: { hinglish: ['t29mOZuLZec', 'JdkD7qFPUT8', '1vDkqCHFyhg', '7GTSg8a76lg'], english: ['ZlGIvVQkbgQ', '6GsszlTcwMY', 'hN7vsXAUCgk', '5HfeNDleTS4', 'tW3WDNjT6gk'] },
      more: ['fYDVaiizzuA', 't2qMFq4h_uQ', 'Ss1XWRfdM-0', 'HYNXzKU92Qs', 'DcrWVdEABq8', 'ylBJpgYrKMU', '4LZu4KQ4vZU', 'ejQKCcOL3Jc', 'Qun62mlegJE', '35SPFdc1eXY', 'ZM3elcBE48I'],
      has: /public speak|(?:on|off) stage|stage (?:fear|fright|confidence)|\bspeech(?:es)?\b|presentations?\b|audience|storytell|tell (?:a |any |better |more )?(?:\w+ )?stor(?:y|ies)|end a story|(?:to|on|for) (?:a |the |your )?camera\b|keynote|powerpoint|slides\b|(?:speaking|speech) anxiety|great speaker|impromptu/i,
      not: /reacts?\b|breaks down|corporate speaker|career|thesis|cameras\b/i,
    },
    {
      id: 'people',
      name: 'Deal with people',
      main: ['BHmNerUQU5w', '1REMKR646bk', '9gRzFtikV98', 'lqdBbTDf1r8', 'OmbPaWXLedc'],
      only: { hinglish: ['SHiWe0u8TJ0', '9gRzFtikV98', '8X0gNEbFWKw', 'OmbPaWXLedc'], english: ['YizKFNWPIOU', 'BHmNerUQU5w', '1REMKR646bk', 'DjS0zCfJSZ0', 'lqdBbTDf1r8'] },
      more: ['wBAn1wE89zg', '5LpahyI3XRI', 'W_XPEMW2NDw', 'odcJ1g82jUc', 'EY8FeyXE2kk', 'jMG6Q0MGdMc', '58NFbRTb6sk', 'Q5gxE9Q4hEk', 'EC1ut0gmspk', 'MjhDkNmtjy0'],
      has: /negotiat|persua|\binfluence\b|convinc|(?:difficult|hard|negative) (?:conversations?|people|personalit)|toxi(?:c|city)\b|give advice|\bmentor|\barguments?\b|\bconflicts?\b|disagree|criticism|feedback|say(?:ing)? ['"“]?no\b|boundar|assertive|apologi[sz]e|leadership|\bleaders?\b|\bboss\b|teamwork|interrupt|\bnetwork like|build(?:ing)? trust|relationships? at work|\banger\b|speak up|handle people/i,
      not: /reacts?\b|theor(?:y|ies)|power\b|\bvs\b|philosophy|vision|mission|statement|\benglish\b|love|marriage|couples?\b|girlfriend|network marketing/i,
    },
  ],
};

export const COMMUNICATION_LANG = {
  hinglish: [
    'Y07dnUKwqyw', 'LgWEM0iqWw0', '4KBxfsVrVf4', 'HeI_PHoH498', 'pMNRDL_8eug', 'aTMw0umcPtg', 'wQ64bZdKZrg', 'zJEcprt9kCE',
    'KQXNvmOEk0Q', 'c5vlIZje5Fk', 'z7rIZJyp4cs', 'D70TCzQV4zM', 'QT9TUgsuzLc', 'VpmaPqUUe3Y', '67TgyZQaig4', 'DcWSa4uB42k',
    'J-P3UilVgmQ', '92RjhDDrURo', 'QLqTYtka2Vg', 'zL2vTAvdP3E', 'qrAg1gG6x8Q', 'ImBcrDr8UsY', '3gqQevdM7xM', 'I0iSpVJqiGg',
    'VczVqHJW0gg', 'vULoIGxBYA4', '-ci6sEE7xdg', 'hE6I9apUvrk', 'I3LcSMYPGsA', 'yNQf5YFL2Ns',
    't29mOZuLZec', 'JdkD7qFPUT8', '1vDkqCHFyhg', '7GTSg8a76lg', 'fYDVaiizzuA', 't2qMFq4h_uQ', 'Ss1XWRfdM-0', 'ejQKCcOL3Jc',
    '9gRzFtikV98', 'OmbPaWXLedc', 'SHiWe0u8TJ0', '8X0gNEbFWKw', 'wBAn1wE89zg', '5LpahyI3XRI', 'W_XPEMW2NDw',
  ],
  english: [
    'f020SCebPLE', 'cyEF5_BKW5k', 'vkyUojDJmWM', 'B7WW8V-xg4w', '951xktt7s6Q', '9DugJOF9g3w',
    'hKjQAWtOu4M', 'llPX7JMY_zw', 'TP7dCLK3YUY', 'CzdVJ7gXmsw', '9PmA2bHLkBk', 'm0Ho6H1BClI', 'hlHM3HRFrTA',
    'PiNN-HmHu7A', 'YyWZmdkPfDM', 'Vbfg1N2Jirw', 'tt6kECewfIU', 'hIFCxzdSGfU', '3v0q70uCXQM', 'VlWNDo0LQPg', 'Rj5W40LjspA',
    '3mHEnidEC-c', 'DHAI_gR0HgA', '6JN0nWi_KCU', 'nomDXFOCSdg', 'HlY0Awdpf9U', 'Loh8nYQdOCQ', 'elFdkfSNlpE', 'LQaEv6P4ooM', 'IKUoAPwevnY', 'pmXwCU4sSkA',
    'hN7vsXAUCgk', 'tW3WDNjT6gk', 'ZlGIvVQkbgQ', '6GsszlTcwMY', '5HfeNDleTS4', 'HYNXzKU92Qs', 'DcrWVdEABq8', 'ylBJpgYrKMU', '4LZu4KQ4vZU', 'Qun62mlegJE', '35SPFdc1eXY', 'ZM3elcBE48I',
    'BHmNerUQU5w', '1REMKR646bk', 'lqdBbTDf1r8', 'YizKFNWPIOU', 'DjS0zCfJSZ0', 'odcJ1g82jUc', 'EY8FeyXE2kk', 'jMG6Q0MGdMc', '58NFbRTb6sk', 'Q5gxE9Q4hEk', 'EC1ut0gmspk', 'MjhDkNmtjy0',
  ],
};
