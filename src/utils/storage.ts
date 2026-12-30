import { AIConfig, AppData, NoteItem, Notebook } from '../types';
import { createSeedData, getTodayStr } from '../data/seed';

const DATA_KEY = 'genshin_lexicon_data_v1';
const AI_KEY_STORAGE = 'genshin_lexicon_ai_config_v1';

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return createSeedData();
    const parsed = JSON.parse(raw) as AppData;
    const today = getTodayStr();
    const progress =
      parsed.todayProgress && parsed.todayProgress.date === today
        ? parsed.todayProgress
        : {
            date: today,
            reviewedNoteIds: [],
            knownNoteIds: [],
            unknownNoteIds: [],
          };
    return {
      schemaVersion: parsed.schemaVersion || 1,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
      notebooks: Array.isArray(parsed.notebooks) ? parsed.notebooks : [],
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      studySettings: parsed.studySettings || createSeedData().studySettings,
      todayProgress: progress,
    };
  } catch {
    return createSeedData();
  }
}

export function saveAppData(data: AppData): void {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
}

export function loadAIConfig(): AIConfig {
  try {
    const raw = localStorage.getItem(AI_KEY_STORAGE);
    if (!raw) return { baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: '', apiKey: '' };
    return JSON.parse(raw) as AIConfig;
  } catch {
    return { baseUrl: 'https://ark.cn-beijing.volces.com/api/v3', model: '', apiKey: '' };
  }
}

export function saveAIConfig(cfg: AIConfig): void {
  localStorage.setItem(AI_KEY_STORAGE, JSON.stringify(cfg));
}

/**
 * 导出 JSON（默认剥离本地 API Key，避免微信/网盘同步泄露密钥）
 */
export function exportDataAsJson(data: AppData): void {
  const payload = JSON.stringify(data, null, 2);
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `提瓦特英语手账_${getTodayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 导出易读的 Markdown 备份
 */
export function exportDataAsMarkdown(data: AppData): void {
  const activeNotes = data.notes.filter((n) => !n.deletedAt);
  const grouped = new Map<string, NoteItem[]>();
  activeNotes
    .sort((a, b) => b.date.localeCompare(a.date))
    .forEach((n) => {
      const list = grouped.get(n.date) || [];
      list.push(n);
      grouped.set(n.date, list);
    });

  const nbMap = new Map<string, string>(data.notebooks.map((b) => [b.id, b.name]));
  const lines: string[] = [`# 提瓦特英语手账备份（${getTodayStr()}）`, ''];

  grouped.forEach((notes, date) => {
    lines.push(`## ${date}`, '');
    notes.forEach((n) => {
      const typeLabel =
        n.type === 'word' ? '单词' : n.type === 'phrase' ? '短语' : n.type === 'grammar' ? '语法' : '句子';
      lines.push(`### [${typeLabel}] ${n.english}`);
      if (n.manualTranslation) lines.push(`- **手动翻译**：${n.manualTranslation}`);
      if (n.aiTranslation) lines.push(`- **AI 翻译**：${n.aiTranslation.replace(/\n/g, ' ')}`);
      if (n.type !== 'sentence' && n.examples.length > 0) {
        lines.push('- **例句**：');
        n.examples.forEach((ex) => {
          lines.push(`  - ${ex.en}${ex.zh ? ` — ${ex.zh}` : ''}`);
        });
      }
      if (n.note) lines.push(`- **备注**：${n.note}`);
      if (n.notebookIds.length > 0) {
        const names = n.notebookIds.map((id) => nbMap.get(id)).filter(Boolean).join(' / ');
        if (names) lines.push(`- **笔记本**：${names}`);
      }
      if (n.source?.url || n.source?.label) {
        lines.push(`- **出处**：${n.source.label || ''} ${n.source.url || ''}`.trim());
      }
      lines.push('');
    });
  });

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `提瓦特英语手账_${getTodayStr()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * 合并导入的数据，按 id + updatedAt 保留较新版本，并保护非空手动翻译
 */
export function mergeAppData(current: AppData, incoming: Partial<AppData>): {
  merged: AppData;
  addedNotes: number;
  updatedNotes: number;
  addedNotebooks: number;
} {
  const nbMap = new Map<string, Notebook>(current.notebooks.map((nb) => [nb.id, nb]));
  let addedNotebooks = 0;
  for (const nb of incoming.notebooks || []) {
    if (!nb?.id || !nb?.name) continue;
    if (!nbMap.has(nb.id)) {
      nbMap.set(nb.id, nb);
      addedNotebooks++;
    }
  }

  const noteMap = new Map<string, NoteItem>(current.notes.map((n) => [n.id, n]));
  let addedNotes = 0;
  let updatedNotes = 0;

  for (const n of incoming.notes || []) {
    if (!n?.id || !n?.english) continue;
    const existing = noteMap.get(n.id);
    if (!existing) {
      noteMap.set(n.id, {
        ...n,
        manualTranslation: n.manualTranslation || '',
        aiTranslation: n.aiTranslation || '',
        examples: Array.isArray(n.examples) ? n.examples : [],
        notebookIds: Array.isArray(n.notebookIds) ? n.notebookIds : [],
        source: n.source || { label: '' },
        study: n.study || { knownCount: 0, unknownCount: 0 },
      });
      addedNotes++;
    } else if (new Date(n.updatedAt || 0).getTime() > new Date(existing.updatedAt || 0).getTime()) {
      // 保护非空手动翻译不被空值覆盖
      noteMap.set(n.id, {
        ...n,
        manualTranslation: n.manualTranslation?.trim() ? n.manualTranslation : existing.manualTranslation,
      });
      updatedNotes++;
    }
  }

  return {
    merged: {
      ...current,
      updatedAt: new Date().toISOString(),
      notebooks: Array.from(nbMap.values()),
      notes: Array.from(noteMap.values()),
    },
    addedNotes,
    updatedNotes,
    addedNotebooks,
  };
}
