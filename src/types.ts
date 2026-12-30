export type NoteType = 'word' | 'phrase' | 'grammar' | 'sentence';

export interface ExampleItem {
  id: string;
  en: string;
  zh: string;
}

export interface NoteSource {
  label: string;
  url?: string;
}

export interface StudyRecord {
  knownCount: number;
  unknownCount: number;
  lastReviewedAt?: string;
  lastResult?: 'known' | 'unknown';
}

export interface NoteItem {
  id: string;
  english: string;
  type: NoteType;
  manualTranslation: string;
  aiTranslation: string;
  examples: ExampleItem[];
  note: string;
  date: string; // YYYY-MM-DD
  notebookIds: string[];
  source: NoteSource;
  study: StudyRecord;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
}

export interface Notebook {
  id: string;
  name: string;
  parentId?: string | null; // 支持多级嵌套子笔记本
  createdAt: string;
  color?: string;
}

export type StudyScopeMode = 'all' | 'date' | 'notebook' | 'type' | 'unknown';

export interface StudySettings {
  dailyGoal: number;
  scopeMode: StudyScopeMode;
  selectedDate: string;
  selectedNotebookId: string;
  selectedTypes: NoteType[];
  order: 'newest' | 'random' | 'weakest';
}

export interface AIConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
}

export interface StudyProgressToday {
  date: string; // YYYY-MM-DD
  reviewedNoteIds: string[];
  knownNoteIds: string[];
  unknownNoteIds: string[];
}

export interface AppData {
  schemaVersion: number;
  updatedAt: string;
  notebooks: Notebook[];
  notes: NoteItem[];
  studySettings: StudySettings;
  todayProgress: StudyProgressToday;
}

export const NOTE_TYPE_LABELS: Record<NoteType, string> = {
  word: '单词',
  phrase: '短语',
  grammar: '语法',
  sentence: '句子',
};

export const NOTE_TYPE_OPTIONS: { value: NoteType; label: string }[] = [
  { value: 'word', label: '单词' },
  { value: 'phrase', label: '短语' },
  { value: 'grammar', label: '语法' },
  { value: 'sentence', label: '句子' },
];

export const OFFICIAL_RESOURCES = [
  {
    name: '原神剧情阅读器 (klusure)',
    desc: '多语言对照、分支对话逐句查阅',
    url: 'https://genshin.klusure.com/',
  },
  {
    name: '原神官方网站',
    desc: '官方中文公告、角色与世界观译名',
    url: 'https://ys.mihoyo.com/',
  },
  {
    name: 'Genshin Impact Official',
    desc: '官方英文站点与术语对照',
    url: 'https://genshin.hoyoverse.com/en/',
  },
];
