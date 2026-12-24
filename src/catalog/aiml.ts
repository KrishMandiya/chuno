import type { Subject } from '../types';

/** Building AI, not only using it. It starts with ideas, then maths, data, models and neural networks. */
export const AIML: Subject = {
  id: 'aiml',
  name: 'AI/ML',
  lessonsOnly: true,
  steps: [
    {
      id: 'ml-idea',
      name: 'What machine learning is',
      main: ['ZftI2fEz0Fw', '1v3_AQ26jZ0', '81ymPYEtFOw', 'iDbhQGz_rEo'],
      only: { english: ['gmvvaobm7eQ', 'Gv9_4yMHFhI', 'IpGxLWOIZy4'] },
      more: ['UZio8TcTMrI', '7uwa9aPbBRU', 't1h5vHJ0mCQ'],
      has: /what is (?:a )?(?:machine learning|artificial intelligence)|introduction to machine learning|types of machine learning|\b(?:ai|ml|dl|machine learning|deep learning) vs\.? (?:ai|ml|dl|machine learning|deep learning)|machine learning (?:explained|for beginners|development life ?cycle|life ?cycle)|(?:gentle|friendly) introduction to machine learning|supervised (?:vs|and) unsupervised|how ai works/i,
      not: /engineer|agent|llm/i,
    },
    {
      id: 'ml-maths',
      name: 'Maths you need',
      note: 'You do not need all of it at once. Come back here when a later lesson uses it.',
      main: ['X48cZ6DGaSw', 'l_YszNIJfFA', 'bcv61eKpYto', 'fNk_zzaMoSs', 'kYB8IZa5AuE'],
      only: { hinglish: ['X48cZ6DGaSw', 'l_YszNIJfFA', 'bcv61eKpYto', 'mQewAJb8oJ8'], english: ['SzZ6GpcfoQY', 'rzFX5NWojp0', 'fNk_zzaMoSs', 'kYB8IZa5AuE', 'sDv4f4s2SB8'] },
      more: ['rIsCKVyh4dI', 'pZ1d32ar_iY', '_IgyaD7vOOA', 'DUT4WEUngt0'],
      has: /linear algebra|\bvectors?\b|\bmatri(?:x|ces)\b|eigen|determinant|dot products?|calculus|derivatives?\b|chain rule|probabilit|bayes'? theorem|\bstatistics?\b|statistical|standard deviation|\bvariance\b|\bmean\b|\bmedian\b|distributions?\b|hypothes[ie]s|p-?values?|confidence intervals?|central limit|covariance|correlation|logarithms?|maximum likelihood|sampling|expected values?|quantiles|percentiles?|t-?tests?|anova|chi.?square/i,
      not: /vector (?:database|store|search|retrieval)|naive bayes|support vector|word ?2 ?vec|bias|\bin r\b|neural|deep learning|attention|transformer|euler|laplace|gaussian \+|physics|quantum|entropy|riemann|\bpi\b|adaptation|regression|squared error|sq\w+ error|decision tree|prop[ao]gation|linear models|outlier|imbalanced|sigmoid|soft ?max/i,
    },
    {
      id: 'ml-data',
      name: 'Data with Python',
      note: 'You need basic Python for this step and the next ones. The Programming subject teaches it.',
      main: ['Rbh1rieb3zc', 'E9WGC0SLPVs', 'mJlRTUuVr04', '4HyTlbHUKSw', 'sluoVhT0ehg'],
      only: { english: ['Gc-dwloxNFE', 'ZyhVh-qRZPA', 'zmdjNSmRXF4', 'pYVScuY-GPk'] },
      more: ['82P5N2m41jE', 'a_XrmKlaGTs', '1Yw9sC0PNwY', 'aUnNWZorGmk', 'VXU4LSAQDSc'],
      has: /\bnumpy\b|\bpandas\b|matplotlib|seaborn|\beda\b|exploratory data|feature (?:engineering|scaling|selection|construction)|data (?:cleaning|preprocessing)|missing (?:data|values?)|outliers?\b|one.?hot|categorical (?:data|variables?)|understanding your data|column ?transformer|imput(?:er|ation)|binning|univariate|bivariate|jupyter|target encoding|(?:function|power|column) transformer/i,
      not: /word embedding|\bnlp\b|faster|rapids|deep learning|random forest|decision tree|catboost|anomaly|isolation|robotics/i,
    },
    {
      id: 'ml-models',
      name: 'Machine learning models',
      main: ['UZPfbG0jNec', '74DU02Fyrhk', 'abnL_GUGub4', 'IZnno-dKgVQ', 'c09drtuCS3c'],
      only: { english: ['7ArmBVF2dCs', 'yIYKR4sgzI8', '_L39rN6gz7Y', 'EuBBz3bI-aA', 'Kdsp6soqA7o'] },
      more: ['XNXzVfItWGY', 'F9uESCHGjhA', '5shTLzwAdEc', 'dr7z7a_8lQw', 'YyFuIubbqpo', '4b5d3muPQmA', 'J4Wdy0Wc_xQ'],
      has: /(?:linear|logistic|polynomial|ridge|lasso|multiple) regression|elastic.?net|decision trees?|(?:regression|classification) trees?|random forests?|k[- ]nearest|\bknn\b|naive bayes|support vector|\bsvm\b|clustering|k-?means|dbscan|\bpca\b|principal component|ensemble|\bbagging\b|\bboosting\b|xgboost|catboost|gradient boost|adaboost|gradient descent|bias (?:and|vs\.?|variance)|over ?fitting|cross.?validation|confusion matrix|precision|\brecall\b|\broc\b|\bauc\b|hyper ?parameter|regulari[sz]ation|imbalanced data|scikit|sklearn|r.?squared|discriminant analysis|anomaly detection|isolation forest|mean (?:squared|absolute) error|\br?mse\b|catboost|unsupervised machine learning/i,
      not: /neural|deep learning|\bin r\b|\bllms?\b|\brag\b|dropout|interview|spark/i,
    },
    {
      id: 'ml-neural',
      name: 'Neural networks',
      main: ['aircAruvnKk', 'IHZwWFHWa-w', 'fHF22Wxuyw4', 'qw7wFGgNCSU', 'QZsguRbcOBM'],
      only: { hinglish: ['fHF22Wxuyw4', 'X7iIKPoZ0Sw', 'qw7wFGgNCSU', '6M1wWQmcUjQ', 'QZsguRbcOBM'], english: ['aircAruvnKk', 'IHZwWFHWa-w', 'Ilg3gGewQ5U', 'CqOfi41LfDw', 'FHdlXe1bSe4'] },
      more: ['hDVFXf74P-U', '4KpRP-YUw6c', 'HGwBXDKFk9I', 'VMj-3S1tku0'],
      has: /neural net|deep learning|perceptron|prop[ao]gation|activation functions?|\bsigmoid\b|\brelu\b|soft ?max|cross.?entropy|loss functions?|\bdropout\b|batch norm|optimi[sz]ers?\b|\bcnns?\b|convolution(?:al)?\b|\brnns?\b|recurrent|\blstms?\b|\bgru\b|pytorch|tensorflow|\bkeras\b|\btensors?\b|transfer learning|vanishing gradient|weight initiali|micrograd|makemore|word embeddings?|word ?2 ?vec/i,
      not: /transformers?\b|attention|\bllms?\b|large language|\bgpt\b|chatgpt|quantum|reinforcement|physics|still relevant|\bbooks?\b|probability|evolution of/i,
    },
    {
      id: 'ml-llm',
      name: 'LLMs and AI apps',
      main: ['CLn76c8ESq4', 'wjZofJX0v4M', 'BjRVS2wTtcA', 'X0btK9X0Xnk', 'SrYXAd4nMvQ'],
      only: { english: ['LPZh9BOjkQs', 'wjZofJX0v4M', 'eMlx5fFNoYc', 'zjkBMFhNj_g', 'kCc8FmEb1nY'] },
      more: ['8fX3rOjTloc', 'WJKsPchji0Q', 'JdDoMi_vqbM', '6SRifO6dmuE', 'cNF_MO82Qew', 'zxQyTK8quyY'],
      has: /\btransformers?\b|\battention\b|large language models?|\bllms?\b|\bgpt(?:-?2)?\b.*(?:build|reproduce|scratch|tokenizer)|(?:build|reproduce).*\bgpt\b|tokeni[sz](?:er|ation)|fine.?tun|\blora\b|\brag\b|vector (?:databases?|stores?|search)|hugging ?face|\bbert\b|\brlhf\b|\bgrpo\b|\bmlops\b|fast ?api (?:for|\+)|(?:deploy|serving).*(?:model|\bml\b)|docker for machine/i,
      not: /agents?\b|agentic|langgraph|claude|leaderboard|interview|course launch|launching|security|jailbreak|ollama vs|news|which llm|best llm|gemini|grok|\bbeats\b|\boracle\b|crusoe|sagemaker|\bstory\b|(?:function|power|column) transformer/i,
    },
  ],
};

export const AIML_LANG = {
  hinglish: [
    'ZftI2fEz0Fw', '1v3_AQ26jZ0', '81ymPYEtFOw', 'iDbhQGz_rEo', 'UZio8TcTMrI', '7uwa9aPbBRU', 't1h5vHJ0mCQ',
    'X48cZ6DGaSw', 'l_YszNIJfFA', 'bcv61eKpYto', 'mQewAJb8oJ8', 'rIsCKVyh4dI', 'pZ1d32ar_iY', 'DUT4WEUngt0',
    'Rbh1rieb3zc', 'E9WGC0SLPVs', 'mJlRTUuVr04', '4HyTlbHUKSw', 'sluoVhT0ehg', '82P5N2m41jE', 'a_XrmKlaGTs', '1Yw9sC0PNwY', 'aUnNWZorGmk',
    'UZPfbG0jNec', '74DU02Fyrhk', 'abnL_GUGub4', 'IZnno-dKgVQ', 'c09drtuCS3c', 'XNXzVfItWGY', 'F9uESCHGjhA', '5shTLzwAdEc', 'dr7z7a_8lQw', 'YyFuIubbqpo',
    'fHF22Wxuyw4', 'X7iIKPoZ0Sw', 'qw7wFGgNCSU', '6M1wWQmcUjQ', 'QZsguRbcOBM', 'hDVFXf74P-U', '4KpRP-YUw6c',
    'CLn76c8ESq4', 'BjRVS2wTtcA', 'X0btK9X0Xnk', 'SrYXAd4nMvQ', '8fX3rOjTloc', 'WJKsPchji0Q', 'JdDoMi_vqbM', '6SRifO6dmuE', 'cNF_MO82Qew',
  ],
  english: [
    'gmvvaobm7eQ', 'Gv9_4yMHFhI', 'IpGxLWOIZy4', 'fNk_zzaMoSs', 'kYB8IZa5AuE', 'SzZ6GpcfoQY', 'rzFX5NWojp0', 'sDv4f4s2SB8', '_IgyaD7vOOA',
    'Gc-dwloxNFE', 'ZyhVh-qRZPA', 'zmdjNSmRXF4', 'pYVScuY-GPk', 'VXU4LSAQDSc', '7ArmBVF2dCs', 'yIYKR4sgzI8', '_L39rN6gz7Y', 'EuBBz3bI-aA', 'Kdsp6soqA7o',
    '4b5d3muPQmA', 'J4Wdy0Wc_xQ', 'aircAruvnKk', 'IHZwWFHWa-w', 'Ilg3gGewQ5U', 'CqOfi41LfDw', 'FHdlXe1bSe4', 'HGwBXDKFk9I', 'VMj-3S1tku0',
    'LPZh9BOjkQs', 'wjZofJX0v4M', 'eMlx5fFNoYc', 'zjkBMFhNj_g', 'kCc8FmEb1nY', 'zxQyTK8quyY',
  ],
};
