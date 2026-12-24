import { expect, test } from 'vitest';
import { subject } from '../src/catalog/subjects';
import { isLesson, level, placeVideo } from '../src/feed/place';
import type { SubjectId } from '../src/types';
import { video } from './helpers';

const ai = (title: string) => placeVideo(video({ title }));
const content = (title: string) => placeVideo(video({ title, subject: 'content' }));

test.each([
  ['What is generative AI?', 0], ['How LLMs work', 0], ['5 prompting rules', 1], ['The best AI tools this year', 2], ['NotebookLM in 20 minutes', 2],
  ['n8n for beginners', 3], ['Claude Code from zero', 4], ['LangGraph memory', 5], ['Building AI agents with memory', 5],
  ['How to evaluate LLM apps', 6], ['Guardrails with LangChain', 6], ['Observability in LangGraph', 6], ['What is harness engineering?', 6], ['Security risks in AI agents', 6],
])('AI: "%s" goes to step index %i', (t, k) => expect(ai(t)).toBe(k));
test.each([
  ['How to start video editing', 0], ['Premiere Pro timeline explained', 1], ['Sound design for videos', 2], ['A hook in the first 3 seconds', 3], ['How I write a script', 4], ['Storytelling for short videos', 5],
  ['Write better YouTube titles', 6], ['The science behind thumbnails', 6], ['How to find video ideas', 6], ['The YouTube algorithm explained', 6], ['How to grow a YouTube channel', 6], ['How to choose your niche', 6],
])('Content: "%s" goes to step index %i', (t, k) => expect(content(t)).toBe(k));

test('AI code review is not "What is AI"', () => expect(ai('What is AI code review?')).toBe(-1));
test('prompt injection is about safe apps, not prompting', () => expect(ai('Prompt injection explained: protect your AI app')).toBe(6));
test('other editing apps and phone editing stay out', () => {
  expect(content('DaVinci Resolve colour grading')).toBe(-1);
  expect(content('CapCut storytelling')).toBe(-1);
  expect(content('Sound design on mobile')).toBe(-1);
});
test('other languages stay out', () => expect(content('Premiere Pro full course Telugu')).toBe(-1));
test('money titles stay out', () => expect(ai('Sell n8n agents for $10k')).toBe(-1));
test('old AI videos stay out, but old editing videos may stay', () => {
  expect(placeVideo(video({ title: 'Prompt engineering basics', published: '2024-12-31' }))).toBe(-1);
  expect(placeVideo(video({ title: 'Prompt engineering basics', published: '2025-01-01' }))).toBe(1);
  expect(placeVideo(video({ title: 'Sound design basics', subject: 'content', published: '2021-01-01' }))).toBe(2);
});
test('a chosen lesson goes to its own step whatever its title or age', () => {
  const id = subject('content').steps[5]!.more[0]!;
  expect(placeVideo(video({ id, subject: 'content', title: 'Anything', published: '2016-01-01', picked: true }))).toBe(5);
});
test('level: easy, normal, hard', () => {
  expect(level(video({ title: 'Prompting for beginners', seconds: 1500 }))).toBe(0);
  expect(level(video({ title: 'Prompting', seconds: 719 }))).toBe(0);
  expect(level(video({ title: 'Prompting', seconds: 1500 }))).toBe(1);
  expect(level(video({ title: 'Advanced prompting', seconds: 600 }))).toBe(2);
  expect(level(video({ title: 'Prompting', seconds: 5401 }))).toBe(2);
});
test('one chosen roadmap is enough: other "how to learn AI" videos stay out', () => {
  expect(ai('The complete AI roadmap for this year')).toBe(-1);
  expect(ai('The right way to learn AI')).toBe(-1);
  expect(placeVideo(video({ id: 'mn0agTT8lG8', title: 'An AI roadmap', picked: true }))).toBe(0);
});

const at = (subjectId: SubjectId) => (title: string) => placeVideo(video({ title, subject: subjectId }));
test.each([
  ['Python tutorial 4: variables and data types', 0], ['Taking user input in Python', 0], ['If else in Python with examples', 1], ['Python functions for beginners', 1],
  ['Python string methods', 2], ['Python dictionaries in 10 minutes', 2], ['Reading files with Python', 3], ['Python classes and objects', 3],
  ['Build a quiz game with Python', 4], ['Git and GitHub tutorial for beginners', 4], ['Binary search explained', 5], ['Learn DSA in Python', 5],
])('Programming: "%s" goes to step index %i', (t, k) => expect(at('programming')(t)).toBe(k));
test.each([
  ['What is machine learning?', 0], ['Vectors in linear algebra', 1], ['Standard deviation explained', 1], ['Pandas for beginners', 2], ['What is feature engineering?', 2],
  ['Logistic regression explained', 3], ['Random forest from scratch', 3], ['How neural networks learn', 4], ['PyTorch for beginners', 4], ['Attention in transformers', 5], ['Fine-tuning with LoRA', 5],
])('AI/ML: "%s" goes to step index %i', (t, k) => expect(at('aiml')(t)).toBe(k));
test.each([
  ['What is a business model?', 0], ['How to find startup ideas', 1], ['How to price your work', 2], ['Handling objections in sales', 3], ['How to build a marketing funnel', 4], ['How to hire your first employee', 5],
])('Business: "%s" goes to step index %i', (t, k) => expect(at('business')(t)).toBe(k));
test.each<[SubjectId, string]>([
  ['programming', 'Variables in C'], ['programming', 'The truth about coding jobs'], ['programming', 'Design a video site: system design'], ['programming', 'Python developer salary in India'],
  ['aiml', 'Is data science still a good career?'], ['aiml', 'Machine learning engineer roadmap: get hired'], ['aiml', 'Why this new model beats GPT'],
  ['business', 'How I became a millionaire at 22'], ['business', '₹50 lakh in 30 days with selling'], ['business', 'Dark sales psychology tricks'], ['business', 'IPO analysis: should you buy?'], ['business', 'How he built a $100M brand'], ['business', 'Marketing secrets nobody tells you'],
])('%s: "%s" stays out', (s, t) => expect(at(s)(t)).toBe(-1));
test('selling is a lesson in Business, and still a money title in AI', () => {
  expect(at('business')('How to sell your service')).toBe(3);
  expect(at('ai')('How to sell AI agents without code')).toBe(-1);
});
test('the new subjects show nothing that is not a lesson', () => {
  const say = (subjectId: SubjectId, title: string) => isLesson(video({ title, subject: subjectId }));
  expect(say('programming', 'My coffee and my new keyboard')).toBe(false);
  expect(say('programming', 'Python loops')).toBe(true);
  expect(say('ai', 'AI news of this week')).toBe(true); // AI and Content stay as they were
});
test.each<[SubjectId, string, number]>([
  ['programming', 'Reverse a string - Leetcode 344 - Python', -1], ['programming', 'Python threading for beginners: the threading module', -1], ['programming', 'Python iterators and iterables', 3], ['programming', 'Creating zip files in Python', 3],
  ['aiml', 'A 7 day study plan to learn statistics', -1], ['aiml', 'Mean squared error in linear regression', 3], ['aiml', 'Chain rule in backward propagation', 4], ['aiml', 'CatBoost part 1: target encoding', 3], ['aiml', 'Detailed notes for deep learning', -1], ['aiml', 'Free deep learning courses', -1], ['aiml', 'Will this replace transformers?', -1],
  ['business', 'I burnt 300Cr to teach you branding', -1], ['business', 'Why healthcare prices are broken', -1], ['business', 'Building a brand: podcast ep. 352', -1], ['business', 'A brutal warning before you start a business', -1],
])('%s: "%s" goes to %i', (s, t, k) => expect(at(s)(t)).toBe(k));
// Titles like these were in the wrong step when the rules met real videos.
test.each<[SubjectId, string, number]>([
  ['programming', 'Python tip: secrets in environment variables', -1], ['programming', 'Machine learning tutorial in Python: linear regression with one variable', -1], ['programming', 'Operator overloading in Python', 3],
  ['programming', 'How to set the path for Python on Windows', -1], ['programming', 'Python names from a CSV to an HTML list', 3], ['programming', 'Virtual environments in Python: the venv module', 4], ['programming', 'Python requests: download images and read JSON', 4],
  ['programming', 'Announcing a new DSA series', -1], ['programming', 'Python itertools for efficient looping', -1],
  ['aiml', 'Outlier removal with standard deviation', 2], ['aiml', 'Imbalanced data: undersampling and oversampling', 3], ['aiml', 'Decision trees part 2: missing data', 3], ['aiml', 'Power transformer: Box-Cox transform', 2], ['aiml', 'Derivative of the sigmoid function', 4],
  ['business', 'Transfer pricing: how big companies pay less tax', -1], ['business', 'The valuation mistake founders make in negotiation', 5], ['business', 'Network marketing: why your money depends on friends', -1], ['business', 'Push and pull marketing: why price decides', 4],
  ['business', 'Cost leadership and other generic strategies', -1], ['business', 'Sales training 10: a customer for life, with a business model', 3], ['business', 'Pricing questions, AMA', -1],
  ['business', 'How to succeed with a startup', 5], ['business', 'Growth for startups', 4], ['business', 'How to apply and succeed at our program', -1],
])('%s: "%s" goes to %i (from real videos)', (s, t, k) => expect(at(s)(t)).toBe(k));
test.each([
  ['Spoken English class for beginners', 0], ['100 daily use English sentences', 0], ['How to introduce yourself in English', 0], ['अंग्रेजी बोलना सीखें', 0], ['अंग्रे\u091c\u093cी बोलना सीखें', 0], ['अंग्रे\u095bी बोलना सीखें', 0],
  ['How to think in English', 1], ['Common mistakes in English', 1], ['English pronunciation practice', 1], ['Learn English with the shadowing technique', 1], ['English tenses in one hour', 1], ['How to speak English fluently', 1],
  ['Voice modulation techniques', 2], ['Confident body language tips', 2], ['How to stop using filler words', 2], ['How to speak with confidence', 2], ['9 habits for clearer speaking', 2],
  ['How to keep a conversation going', 3], ['Active listening skills', 3], ['How to improve communication skills', 3], ['Small talk made easy', 3], ['What is emotional intelligence?', 3],
  ['How to overcome stage fear', 4], ['Public speaking with confidence', 4], ['How to start a speech', 4], ['Talk to the camera without fear', 4], ['How to prepare a presentation', 4],
  ['How to say no politely', 5], ['Negotiation skills', 5], ['How to have difficult conversations', 5], ['How to communicate during arguments', 5], ['How to accept criticism', 5], ['How to be assertive', 5],
])('Communication: "%s" goes to step index %i', (t, k) => expect(at('communication')(t)).toBe(k));
test.each<[SubjectId, string]>([
  ['communication', 'English for kids: fruit names'], ['communication', 'IELTS speaking test: band 9 answers'], ['communication', 'Dark psychology tricks to control anyone'], ['communication', 'How to make money as a public speaker'], ['communication', 'My new book about speaking is out'],
  ['communication', 'Public speaking in network marketing'], ['communication', 'Speak English like a rich person'], ['communication', 'Fluent English in 7 days'], ['communication', 'A communication podcast (EP#45)'], ['communication', 'Class 10 English: all poems'], ['communication', 'Conversation between a mother and her son: funny English'],
  ['ai', 'AI news: a data breach and a new security law'], ['ai', 'The AI engineer job market'], ['ai', 'Cybersecurity trends of the year'], ['ai', 'LLM evaluation: interview questions'], ['ai', 'AI security course announcement'],
  ['content', '10 faceless channel ideas'], ['content', 'Complete 4000 watch hours in 7 days'], ['content', 'Top 25 viral niche ideas'], ['content', 'Copy paste videos and grow your channel'], ['content', 'Make a thumbnail in Photoshop'], ['content', 'How to grow a gaming channel'], ['content', 'This trick makes your channel grow fast'],
])('%s: "%s" is not a lesson for a step', (s, t) => expect(at(s)(t)).toBe(-1));
// Titles like these were in the wrong step when the new rules met real videos.
test.each<[SubjectId, string, number]>([
  ['communication', 'Narration rules: direct and indirect speech', 1], ['communication', 'What is a noun? All types', 1], ['communication', 'You know the words but cannot speak? Practise speaking alone', 1], ['communication', 'Why you do not understand native speakers', 1],
  ['communication', 'A confident smile: straight teeth without braces', -1], ['communication', 'Test your personality: how do you walk?', -1], ['communication', 'How to sound friendly', 2], ['communication', 'One habit for most speaking problems', 2],
  ['communication', 'How to listen like a CEO', 3], ['communication', 'Good manners and etiquette', 3], ['communication', 'How to give advice without being pushy', 5], ['communication', 'Passive voice: the best trick', 1],
  ['content', 'Turn your bedroom into a YouTube studio', -1], ['content', 'How to use YouTube Studio', 6], ['content', 'Thumbnail challenge: 1 minute or 1 hour', -1], ['content', 'He hacked the Shorts algorithm', -1], ['content', 'YouTube algorithm update of July', -1],
  ['content', 'How to grow on social media', 6], ['content', 'Social media from scratch: what I would do', 6], ['content', 'How to rank first in YouTube search', 6], ['content', 'Editing techniques for more views', 2], ['content', 'How to become a master storyteller', 5],
  ['ai', 'Input guardrails with the OpenAI SDK in TypeScript', -1], ['ai', 'Multi-agent RAG with Node.js', -1], ['ai', 'AI debates: prompt injection and other questions', -1], ['ai', 'Building AI agents with guardrails', 6], ['content', '30 दिन में YouTube channel grow', -1], ['content', 'YouTube growth motivation', -1],
])('%s: "%s" goes to %i (from real videos of the new steps)', (s, t, k) => expect(at(s)(t)).toBe(k));
