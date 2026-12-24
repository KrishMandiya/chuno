import type { Subject } from '../types';

/** Starting and running a small business: from the basics to finding customers and leading a team. */
export const BUSINESS: Subject = {
  id: 'business',
  name: 'Business',
  lessonsOnly: true,
  steps: [
    {
      id: 'biz-basics',
      name: 'How a business works',
      main: ['uSmb2PzzlOk', 'ZeEc8YCpocY', 'wnRsZEpZll0', 'C-uyakNlSlU'],
      only: { hinglish: ['uSmb2PzzlOk', 'wnRsZEpZll0', 'crYQZdJBJ2M'], english: ['ZeEc8YCpocY', 'C-uyakNlSlU', 'wH3TKpALlw4'] },
      more: ['k26DOtwPN7s', 'ZGmu-hizM1E', 'Rf4rU1hwQXc'],
      has: /business models?\b|\brevenue\b|profit margins?|unit economics|cash ?flow|business (?:basics|concepts|101|plan|structure)|startup costs?|\bkey terms\b|\bswot\b|(?:startup|small business) vs|break.?even|how (?:companies|businesses) make money/i,
      not: /\bipo\b|stock|breakdown|collapse|\bfail|war\b|\bai\b|sales training/i,
    },
    {
      id: 'biz-idea',
      name: 'Find and test an idea',
      main: ['Th8JoIan4dg', 'nWMrYjk3Cxk', 'z1iF1c8w5Lg', 'Ob1Psz_unrg'],
      only: { hinglish: ['nWMrYjk3Cxk', 'Ob1Psz_unrg', 'uv87Sa8JP20'], english: ['Th8JoIan4dg', 'z1iF1c8w5Lg', 'R56RJFZBasQ'] },
      more: [],
      has: /(?:startup|business) ideas?\b|validat(?:e|ing|ion)|\bmvp\b|minimum viable|talk to (?:your )?(?:users|customers)|product.?market fit|\bniche\b|pick one idea|idea maze|market (?:gaps?|research)|start (?:a|your) (?:business|startup|company)\b|start your own business|problem worth solving/i,
      not: /personal brand|\bipo\b|village|₹|part.?time|side hustle/i,
    },
    {
      id: 'biz-offer',
      name: 'Offer and price',
      main: ['LdPHurNaIec', 'dBbzZkBUWU0', 'qfA0RkYube8', 'bAykQ6DMqGw'],
      only: { hinglish: ['dBbzZkBUWU0', 'bAykQ6DMqGw', 'wN28laJT-iU'], english: ['LdPHurNaIec', 'qfA0RkYube8', 'EYXgfHNq6mo', 'oWZbWzAyHAE'] },
      more: ['b0drEg4TqC0', '4hjiRmgmHiU'],
      has: /\bpric(?:e|es|ing)\b|\boffers?\b|package your|perceived value|value.based|charge (?:what|more)|discount your|premium pricing|more (?:expensive|value)/i,
      not: /\bipo\b|share price|stock|\bgold\b|petrol|fuel|oil|real estate|house|\bcar\b|free offer|job offer|healthcare|patients|wall street|transfer pricing|marketing/i,
    },
    {
      id: 'biz-sell',
      name: 'Selling',
      main: ['DH7REvnQ1y4', 'aM61r0NzHlM', '1bHmBdbCN1c', 'dmGJd8EwGbo', 'BB_KzNykPas'],
      only: { hinglish: ['aM61r0NzHlM', '--mRFNBzJx0', '1bHmBdbCN1c'], english: ['hyYCn_kAngI', 'DH7REvnQ1y4', 'dmGJd8EwGbo', 'BB_KzNykPas'] },
      more: ['EGI4RjqbL3Q', '7Kh_fpxP1yY', 'y_prY1mFP54', 'FcmiWS7Rs-8', 'iDnEfgAAkBE'],
      has: /\bsales\b|\bsell(?:ing)?\b|\bobjections?\b|cold (?:call|email|dm)|clos(?:e|ing) (?:more )?(?:deals?|clients?)|negotiat|(?:first|get|win|land|find) (?:your )?(?:first )?(?:\d+ )?(?:more |better |new |high.paying )?(?:customers?|clients?)|convert customers|client'?s? (?:revisions?|budget)|pitch\b/i,
      not: /pitch deck|investors?|\bipo\b|real estate|garage sale|sell (?:his|her|the plot|gold)|selling out|war\b|amazon fba|valuation|funding/i,
    },
    {
      id: 'biz-market',
      name: 'Marketing and brand',
      main: ['7Fkm_xB_e5A', 'XS1ekfr4Q4w', '_2H7OlHkv1w', 'CwKtbxptBA4', 'd7bgouAH3ns'],
      only: { english: ['_2H7OlHkv1w', '3w3QSrq4Rho', '_FBivfgOvuE', 'd7bgouAH3ns'] },
      more: ['HT7jn7GhiKQ', 'ibobvqpVkgE', 'xMDG9_E925k', 'za6EFuoz2K4', 'kPSsCNOt4IY', '5rOIS7GHD5Y'],
      has: /\bmarketing\b|personal brand|\bbrand(?:s|ing)?\b|\bfunnels?\b|lead generation|\bleads\b|target audience|content strategy|influencer|copywriting|first users|positioning|stand out|\bseo\b|word of mouth|\bviral(?:ity)?\b|storytelling|convert(?:ing)?\b|launch your|to launch|growth for startups|for growth\b|get users/i,
      not: /\bipo\b|affiliate|death of|crash|collapse|\bdead\b|kill|fraud|\bjobs?\b|agenc(?:y|ies) in 20|zara|zudio|celebrity|book launch|algorithm|insecurity|matrix|hobbies|meaning of life|reluctant|never grow|will fail|so crazy|genius|controversy|agents?\b|hype creation|just changed|race 3/i,
    },
    {
      id: 'biz-founder',
      name: 'Being a founder',
      main: ['BUE-icVYRFU', 'wGWtB9SjQBU', 'j2BRX2NXQ5o', 'lBeYidHd6JU', 'zBUhQPPS9AY'],
      only: { english: ['BUE-icVYRFU', 'Fk9BCr5pLTU', 'YEMtbQMqjFI', 'zBUhQPPS9AY'] },
      more: ['RvXd3pslIpk', 'vZFz9ai52Cg', 'V33SJ9W2DNo', 'K_tp-4yZ_XI'],
      has: /co-?founders?\b|\bhir(?:e|ing)\b|team (?:management|building|productivity)|manag(?:e|ing) (?:your |a )?team|high.performance team|fundrais|startup funding|\bvaluation|\binvestors?\b|pitch deck|\bequity\b|time management|delegat|leadership|(?:startup|founder|business|entrepreneur)s?'? mistakes|mistakes .*(?:startup|founder|business)|should you start|project management|\bkpis?\b|\bmetrics\b|micromanag|spend money at your startup|\bpivot|succeed with a startup|how to work together|engineering team|what actually makes a startup/i,
      not: /\bipo\b|stock|mutual fund|\bjobs?\b|engineers? and aes|physicist|\bwar\b|cost leadership|debenture|financial market|\bai\b/i,
    },
  ],
};

export const BUSINESS_LANG = {
  hinglish: [
    'uSmb2PzzlOk', 'wnRsZEpZll0', 'crYQZdJBJ2M', 'ZGmu-hizM1E', 'Rf4rU1hwQXc', 'nWMrYjk3Cxk', 'Ob1Psz_unrg', 'uv87Sa8JP20',
    'dBbzZkBUWU0', 'bAykQ6DMqGw', 'wN28laJT-iU', 'aM61r0NzHlM', '1bHmBdbCN1c', '--mRFNBzJx0', 'EGI4RjqbL3Q', 'FcmiWS7Rs-8',
    '7Fkm_xB_e5A', 'XS1ekfr4Q4w', 'CwKtbxptBA4', 'HT7jn7GhiKQ', 'ibobvqpVkgE', 'xMDG9_E925k', 'za6EFuoz2K4', 'kPSsCNOt4IY',
    'wGWtB9SjQBU', 'j2BRX2NXQ5o', 'lBeYidHd6JU', 'RvXd3pslIpk', 'vZFz9ai52Cg', 'V33SJ9W2DNo', 'K_tp-4yZ_XI',
  ],
  english: [
    'ZeEc8YCpocY', 'C-uyakNlSlU', 'wH3TKpALlw4', 'k26DOtwPN7s', 'Th8JoIan4dg', 'z1iF1c8w5Lg', 'R56RJFZBasQ', 'LdPHurNaIec', 'qfA0RkYube8',
    'EYXgfHNq6mo', 'oWZbWzAyHAE', 'b0drEg4TqC0', '4hjiRmgmHiU', 'DH7REvnQ1y4', 'dmGJd8EwGbo', 'BB_KzNykPas', 'hyYCn_kAngI', '7Kh_fpxP1yY',
    'y_prY1mFP54', 'iDnEfgAAkBE', '_2H7OlHkv1w', '3w3QSrq4Rho', '_FBivfgOvuE', 'd7bgouAH3ns', '5rOIS7GHD5Y',
    'BUE-icVYRFU', 'zBUhQPPS9AY', 'Fk9BCr5pLTU', 'YEMtbQMqjFI',
  ],
};
