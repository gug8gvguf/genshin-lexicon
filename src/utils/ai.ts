import { AIConfig, ExampleItem, NoteItem, NoteType } from '../types';
import { getTodayStr } from '../data/seed';
import { makeId } from './storage';

export const DOUBAO_TEMPLATE_PROMPT = `请把我刚刚和你讨论过、值得记录的原神英语知识点，严格按以下 JSON 数组格式输出（不要附加多余解释文字，方便我直接导入笔记软件）：

[
  {
    "english": "英文单词、短语、语法或句子",
    "type": "word / phrase / grammar / sentence 四选一",
    "manualTranslation": "",
    "aiTranslation": "规则：1.涉及原神专有名词（角色/国家/元素/武器/圣遗物/任务/神明等）必须与官方简体中文译名完全一致；2.word 单词意思要求全面，并标出原神剧情语境义；3.phrase/sentence 短语和句子意思要求准确自然；4.grammar 简要说明句型结构与用法",
    "examples": [
      { "en": "英文例句（sentence 类型请留空数组 []）", "zh": "中文翻译" }
    ],
    "note": "对话中提到的易混点、词源、搭配或角色语气说明"
  }
]`;

export interface ParsedImportNote {
  english: string;
  type: NoteType;
  manualTranslation?: string;
  aiTranslation?: string;
  examples?: { en: string; zh?: string }[];
  note?: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

/**
 * 解析豆包返回的 JSON 数组（容错 Markdown 代码块包裹）
 */
export function parseDoubaoClipboard(raw: string): { items: ParsedImportNote[]; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { items: [], error: '内容为空，请先粘贴豆包输出的 JSON 模板' };

  let jsonText = trimmed;
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) {
    jsonText = fenced[1].trim();
  } else {
    const startArr = trimmed.indexOf('[');
    const endArr = trimmed.lastIndexOf(']');
    if (startArr !== -1 && endArr > startArr) {
      jsonText = trimmed.slice(startArr, endArr + 1);
    } else {
      const startObj = trimmed.indexOf('{');
      const endObj = trimmed.lastIndexOf('}');
      if (startObj !== -1 && endObj > startObj) {
        jsonText = `[${trimmed.slice(startObj, endObj + 1)}]`;
      }
    }
  }

  try {
    const parsed = JSON.parse(jsonText);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const items: ParsedImportNote[] = [];

    for (const row of arr) {
      if (!row || typeof row.english !== 'string' || !row.english.trim()) continue;
      const rawType = String(row.type || 'word').toLowerCase().trim();
      const type: NoteType =
        rawType === 'phrase' || rawType === '短语'
          ? 'phrase'
          : rawType === 'grammar' || rawType === '语法'
          ? 'grammar'
          : rawType === 'sentence' || rawType === '句子'
          ? 'sentence'
          : 'word';

      const examples =
        type === 'sentence' || !Array.isArray(row.examples)
          ? []
          : row.examples
              .filter((e: any) => e && typeof e.en === 'string' && e.en.trim())
              .map((e: any) => ({ en: e.en.trim(), zh: typeof e.zh === 'string' ? e.zh.trim() : '' }));

      items.push({
        english: row.english.trim(),
        type,
        manualTranslation: typeof row.manualTranslation === 'string' ? row.manualTranslation.trim() : '',
        aiTranslation: typeof row.aiTranslation === 'string' ? row.aiTranslation.trim() : '',
        examples,
        note: typeof row.note === 'string' ? row.note.trim() : '',
        sourceLabel: typeof row.sourceLabel === 'string' ? row.sourceLabel.trim() : '豆包整理导入',
        sourceUrl: typeof row.sourceUrl === 'string' ? row.sourceUrl.trim() : 'https://genshin.klusure.com/',
      });
    }

    if (items.length === 0) {
      return { items: [], error: '未识别到有效的笔记条目（至少需要包含 english 字段）' };
    }
    return { items };
  } catch (err) {
    return {
      items: [],
      error: 'JSON 解析失败：请确保粘贴的内容是按模板生成的 JSON 数组格式',
    };
  }
}

export function buildNoteFromImport(item: ParsedImportNote, notebookIds: string[]): NoteItem {
  const now = new Date().toISOString();
  const examples: ExampleItem[] =
    item.type === 'sentence'
      ? []
      : (item.examples || []).map((ex) => ({ id: makeId('ex'), en: ex.en, zh: ex.zh || '' }));

  return {
    id: makeId('note'),
    english: item.english,
    type: item.type,
    manualTranslation: item.manualTranslation || '',
    aiTranslation: item.aiTranslation || '',
    examples,
    note: item.note || '',
    date: getTodayStr(),
    notebookIds,
    source: {
      label: item.sourceLabel || '豆包整理导入',
      url: item.sourceUrl || 'https://genshin.klusure.com/',
    },
    study: { knownCount: 0, unknownCount: 0 },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * 按 PRD 内置翻译规则调用 OpenAI 兼容接口（如豆包/火山方舟）
 */
export async function callAITranslate(
  config: AIConfig,
  english: string,
  type: NoteType,
  manualTranslation: string
): Promise<string> {
  if (!config.apiKey.trim() || !config.model.trim() || !config.baseUrl.trim()) {
    throw new Error('请先在「设置 / 同步」中填写 AI 接口地址、模型 ID 和 API Key');
  }

  const endpoint = config.baseUrl.replace(/\/+$/, '') + '/chat/completions';

  const systemPrompt = [
    '你是专精《原神》（Genshin Impact）中英文剧情文本的英语学习助手。',
    '请严格遵守以下翻译规则：',
    '1. 若用户已有手动翻译，你只需输出你补充的 AI 翻译正文，不要重复或否定用户的手动翻译。',
    '2. 涉及《原神》角色、国家、地区、元素、武器、圣遗物、神明、组织、任务名等专有名词，必须与《原神》官方简体中文译名完全一致。',
    '3. 按类型输出：',
    '   - 单词（word）：词义尽量全面（列出常见词性/词义），并单独标出在原神语境中的常用义。',
    '   - 短语（phrase）：意思准确、自然、贴合剧情语境。',
    '   - 句子（sentence）：准确流畅地译成符合角色口吻的中文。',
    '   - 语法（grammar）：先给出准确中文意思，再简要拆解语法结构与用法。',
    '4. 输出简洁清晰，适合放进学习笔记卡片。',
  ].join('\n');

  const userPrompt = [
    `类型：${type}`,
    `英文：${english}`,
    manualTranslation.trim() ? `用户已有手动翻译（供参考，请勿覆盖）：${manualTranslation.trim()}` : '用户暂无手动翻译。',
    '请直接给出 AI 翻译结果：',
  ].join('\n');

  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model.trim(),
      temperature: 0.3,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`AI 请求失败（${resp.status}）：${errText.slice(0, 140) || resp.statusText}`);
  }

  const json = await resp.json();
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('AI 未返回有效文本内容');
  }
  return content.trim();
}
