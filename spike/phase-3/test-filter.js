const { judge, seconds, pureHindi } = require('./filter.js');
const v = (title, o = {}) => ({ snippet: { title, tags: o.tags, liveBroadcastContent: o.live || 'none' }, status: { privacyStatus: 'public', embeddable: o.embed !== false }, contentDetails: { duration: o.d || 'PT12M' } });
const T = [
  ['agent, trusted', judge(v('Build your first AI agent'), 'AI').ok, true],
  ['"said" is not AI', judge(v('What he said about cricket'), 'AI').ok, false],
  ['tags rescue a trusted video', judge(v('Lecture 12: memory', { tags: ['langchain'] }), 'AI').ok, true],
  ['tags do not rescue a find', judge(v('Lecture 12: memory', { tags: ['langchain'] }), 'AI', true).ok, false],
  ['real estate agent', judge(v('How to be a real estate agent'), 'AI').ok, false],
  ['Hinglish title', judge(v('AI agent kya hai? पूरी जानकारी'), 'AI', true).ok, true],
  ['pure Hindi find', judge(v('एआई क्या है पूरी जानकारी'), 'AI', true).why, 'probably pure Hindi'],
  ['pure Hindi title, trusted channel', judge(v('एआई क्या है'), 'AI').ok, true],
  ['video hooks', judge(v('5 hooks that work'), 'Content').ok, true],
  ['React hooks', judge(v('React hooks explained'), 'Content').ok, false],
  ['script', judge(v('Script kaise likhe'), 'Content').ok, true],
  ['Python script', judge(v('Write a python script'), 'Content').ok, false],
  ['clickbait money', judge(v('Earn $500 per day with AI'), 'AI').why, 'clickbait words'],
  ['rupees a day', judge(v('AI se ₹5000 per day'), 'AI').why, 'clickbait words'],
  ['not embeddable', judge(v('AI agents', { embed: false }), 'AI').why, 'cannot play in our app'],
  ['live', judge(v('AI agents', { live: 'live' }), 'AI').why, 'live or not started'],
  ['short', judge(v('AI in a minute', { d: 'PT3M' }), 'AI').short, true],
  ['not short', judge(v('AI in a minute', { d: 'PT3M1S' }), 'AI').short, false],
  ['course advert', judge(v('Launching 6 New AI Courses! + Diwali Discounts'), 'AI').why, 'course advert'],
  ['hype', judge(v('HOLY SH*T.. Claude just built me a game'), 'AI').why, 'clickbait words'],
  ['gadget', judge(v('Best DJI Action Camera? Action 6 vs Nano'), 'Content').why, 'gadgets'],
  ['camera movement is craft', judge(v('Camera movements that tell a story'), 'Content').ok, true],
  ['whole channel', judge(v('Offline Evals Vs Online'), 'AI', false, true).ok, true],
  ['whole channel, no word', judge(v('Tutorial 10: word vectors'), 'AI', false, true).why, 'channel'],
  ['hashtag spam find', judge(v('AI #ai #n8n #shorts #agents'), 'AI', true).why, 'too many hashtags'],
  ['ten hours', seconds('PT10H20M'), 37200], ['a day long', seconds('P1DT2H'), 93600], ['zero', seconds('P0D'), 0],
  ['mixed title is not pure', pureHindi('Python क्या है'), false],
];
let bad = 0;
for (const [n, got, want] of T) if (got !== want) { bad++; console.log('FAIL', n, 'got', got, 'want', want); }
console.log(`${T.length - bad} of ${T.length} passed`); process.exit(bad ? 1 : 0);
