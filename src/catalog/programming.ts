import type { Subject } from '../types';

/**
 * Programming for a complete beginner, with Python. `main` follows one Hinglish teacher through the
 * same series; `only.english` is an English series about the same topics.
 */
export const PROGRAMMING: Subject = {
  id: 'programming',
  name: 'Programming',
  lessonsOnly: true,
  steps: [
    {
      id: 'py-start',
      name: 'Start with Python',
      note: 'You need no experience. Use a laptop for this subject, so you can type along.',
      main: ['7wnove7K-ZQ', '7IWOYhfAcVg', 'ORCuz7s5cCY', 'WvG-R-xXouA'],
      only: { english: ['Sg4GMVMdOPo', '7IoQ5BGkTJo', 'nMCOB8KElwo', 'jc7TBgMS_kw'] },
      more: ['qxPMmW93eDs', 'dohaSBCKCr0', 'Pu5bqySSSS0', 'UrsmFxEIp5k', 'ERCMXc8x7mc', 'K5KVEU3aaeQ'],
      has: /^(?=.*\bpython\b).*(?:introduction to (?:programming|python)|install|set ?up\b|first (?:python )?(?:program|code)|start coding|getting started|hello world|variables?\b|data types?|type ?cast|type conversion|\binput\b|comments?\b|print\b|operators?\b|integers|\bmath\b|literals|calculator)/i,
      not: /tkinter|numpy|pandas|matplotlib|pyqt|\bgui\b|\bapi\b|django|flask|fastapi|venv|virtual|type hint|class variable|instance variable|global|scope|membership|logical|environment variable|machine learning|overload|walrus|conda/i,
    },
    {
      id: 'py-flow',
      name: 'Loops and functions',
      main: ['ceiuLR2ysas', 'fIYVzKp0q5w', '-tCFyIyKVx0', 'dyvxxJSGUsE'],
      only: { english: ['FvMPfrgGeKs', 'KWgYha0clzw', 'rRTjPnVooxE', '89cGQjB5R4M'] },
      more: ['RkwJnjdrm70', '0d6b6fFuCkE', 'Nx-43wgs_Bo', 'AuRbiiB6x4I'],
      has: /^(?=.*\bpython\b).*(?:\bif\b|\belse\b|\belif\b|conditional|match.?case|logical operators?|\bloops?\b|\bwhile\b|\bbreak\b|functions?\b|arguments?\b|\*args|\breturn\b|\bscope\b|global|\blambda\b)/i,
      not: /strings?\b|\blists?\b|dict|tuple|\bsets?\b|numpy|pandas|matplotlib|class|decorator|pyqt|tkinter|excel|useful|built.?in|async|sort|__name__|caching|wrapper|machine learning|itertools|\bseek\b/i,
    },
    {
      id: 'py-data',
      name: 'Lists and dictionaries',
      main: ['kMNFQYArrLg', 'eF6nK5bSlmg', 'PipsOUDKrVk', 'j2G68uQtOwM'],
      only: { english: ['tb6EYiHtcXU', 'gOMW_n2-2Mw', 'MZZSMaEAC2g', 'YlY2g2xrl6Q'] },
      more: ['8jW7lpT8HW8', 'scWc3F8LbOo', 'l3kCO8cVA6o', 'LmbFwaLjT9k'],
      has: /^(?=.*\bpython\b).*(?:\bstrings?\b|\blists?\b|tuples?\b|\bsets?\b(?! (?:the|up|your|a)\b)|dictionar|\bdicts?\b|slicing|indexing|comprehension|2d collections|mutab|f-?strings?|format specifiers?|\bsort(?:ing|ed)?\b.*(?:lists?|tuples?|dict)|\bzip\(\)|enumerate|membership)/i,
      not: /numpy|pandas|matplotlib|linked|data structures|algorithm|docstring|checklist|playlist|\bjson\b|\bcsv\b|\bhtml\b|iterator|mutable default|machine learning/i,
    },
    {
      id: 'py-bigger',
      name: 'Files, errors and classes',
      main: ['4LKo6dlku7M', 'eDBPlcWYses', 'HQnoYzxOHMw', 'a7baAGCBA9U', '12HRkYld22c'],
      only: { english: ['V_NXT2-QIlE', 'GWBWQnWNWBI', '1IYrmTTKOoI', '1XE-_s4ZBT8'] },
      more: ['l1FsnQxET9U', '-KsfUaQEY9Y', '6soT3DMBJGQ', 'ZDa-Z5JzLYM'],
      has: /^(?=.*\bpython\b).*(?:\bfiles?\b|zip (?:files?|archives?)|exception|\berrors?\b|try.?except|\bclass(?:es)?\b|\bobjects?\b|\boops?\b|object.oriented|inherit|constructor|polymorph|overload|abstract|dunder|magic methods|decorators?\b|generators?\b|iterators?\b|\bmodules?\b|\bimport\b|\bcsv\b|\bjson\b|datetime|dates? (?:&|and) times?|pathlib|@property|super\(|static methods?|context managers?|instance variables?)/i,
      not: /numpy|pandas|pyqt|tkinter|django|flask|fastapi|multi.?process|thread|subprocess|excel|password generator|portfolio|language model|environment variables?|virtual env|\bvenv\b|\brequests\b|\bapis?\b|machine learning/i,
    },
    {
      id: 'py-projects',
      name: 'Projects and tools',
      note: 'Build something small, use code that others wrote, and keep your work safe with Git.',
      main: ['xwKO_y2gHxQ', 'nqE4HOtZt1Y', 'g33-tYIs7zU', 'Ez8F0nW6S-w'],
      only: { english: ['XcfxkHrHTVE', 'yVl_G-F7m8c', 'JVQNywo4AbU', 'HVsySz-h9r4'] },
      more: ['nt6LlFTWOkg', 'Nsb3bLIlO4w', 'bnAz7Kb2efE', 'fqF9M92jzUo', 'AB3J8ufDYHQ'],
      has: /^(?=.*\bpython\b).*(?:projects?\b|\bbuild\b|let'?s code|\bcode an?\b|\bcreate\b|\bapp\b|\bgame\b|\bapi\b|requests\b|\bgui\b|tkinter|pyqt|pygame|automat|scrap(?:e|ing)|sqlite|selenium|clock|quiz|hangman|qr codes?|password|excel|\bpip\b|\buv\b|virtual env|\bvenv\b|dotenv|simulat|music player|web ?app)|\bgit(?: ?hub)?\b.*(?:tutorial|course|beginner|explained|crash)|\b(?:numpy|pandas|matplotlib)\b/i,
      not: /fastapi|django|copilot|\bactions\b|trading|machine learning|deep learning|agents?\b|agentic|langchain|\bllms?\b|\brag\b|\bai\b|gpt|multi.?process|youtube api|patreon|robotics|engineers|sublime|\bmern\b|javascript|static website|\bfrom scratch with python/i,
    },
    {
      id: 'dsa',
      name: 'Problem solving (DSA)',
      note: 'Data structures and algorithms: how to solve problems with fewer steps.',
      main: ['_t2GVaQasRY', 'QUX18Ba9cd8', 'eOSk6WDYqr0', 'hRqsb5rfCUM'],
      only: { english: ['_t2GVaQasRY', 'IR_S8BC8KI0', 'gDqQf4Ekr2A', '9bsK03SlmNM', 'GnZ9ppr_zaI'] },
      more: ['uqA0VLqs4lg', 'kLmYU32r7uY', 'CIwv6647W_E'],
      has: /data structures?|\bdsa\b|\balgorithms?\b|big.?o\b|time complexity|binary search|linear search|linked lists?|\bstacks?\b(?! overflow)|\bqueues?\b|hash (?:tables?|maps?)|recursion|(?:bubble|merge|quick|insertion|selection) ?sort|two pointers|sliding window|dynamic programming|binary trees?|graph traversal|\bbfs\b|\bdfs\b/i,
      not: /\bjava\b|c\+\+|javascript|\bgate\b|machine learning|deep learning|trading|genetic|(?:youtube|instagram|twitter\W*s?|the) algorithm|masterpiece|compression|system design|mock|full.?stack|tech stack|\bai\b|quantum|encryption|reinforcement|grover|simplex/i,
    },
  ],
};

export const PROGRAMMING_LANG = {
  hinglish: [
    '7wnove7K-ZQ', '7IWOYhfAcVg', 'ORCuz7s5cCY', 'WvG-R-xXouA', 'qxPMmW93eDs', 'dohaSBCKCr0', 'Pu5bqySSSS0', 'UrsmFxEIp5k', 'ERCMXc8x7mc',
    'ceiuLR2ysas', 'fIYVzKp0q5w', '-tCFyIyKVx0', 'dyvxxJSGUsE', 'RkwJnjdrm70', '0d6b6fFuCkE', 'Nx-43wgs_Bo', 'AuRbiiB6x4I',
    'kMNFQYArrLg', 'eF6nK5bSlmg', 'PipsOUDKrVk', 'j2G68uQtOwM', '8jW7lpT8HW8', 'scWc3F8LbOo', 'l3kCO8cVA6o', 'LmbFwaLjT9k',
    '4LKo6dlku7M', 'eDBPlcWYses', 'HQnoYzxOHMw', 'a7baAGCBA9U', '12HRkYld22c', 'l1FsnQxET9U', '-KsfUaQEY9Y', '6soT3DMBJGQ',
    'xwKO_y2gHxQ', 'nqE4HOtZt1Y', 'g33-tYIs7zU', 'Ez8F0nW6S-w', 'nt6LlFTWOkg', 'Nsb3bLIlO4w', 'bnAz7Kb2efE', 'fqF9M92jzUo', 'AB3J8ufDYHQ',
    'QUX18Ba9cd8', 'eOSk6WDYqr0', 'hRqsb5rfCUM', 'uqA0VLqs4lg', 'kLmYU32r7uY', 'CIwv6647W_E',
  ],
  english: [
    'Sg4GMVMdOPo', '7IoQ5BGkTJo', 'nMCOB8KElwo', 'jc7TBgMS_kw', 'K5KVEU3aaeQ', 'FvMPfrgGeKs', 'KWgYha0clzw', 'rRTjPnVooxE', '89cGQjB5R4M',
    'tb6EYiHtcXU', 'gOMW_n2-2Mw', 'MZZSMaEAC2g', 'YlY2g2xrl6Q', 'V_NXT2-QIlE', 'GWBWQnWNWBI', '1IYrmTTKOoI', '1XE-_s4ZBT8', 'ZDa-Z5JzLYM',
    'XcfxkHrHTVE', 'yVl_G-F7m8c', 'JVQNywo4AbU', 'HVsySz-h9r4', '_t2GVaQasRY', 'IR_S8BC8KI0', 'gDqQf4Ekr2A', '9bsK03SlmNM', 'GnZ9ppr_zaI',
  ],
};
