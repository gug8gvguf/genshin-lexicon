import { AppData } from '../types';

export function getTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createSeedData(): AppData {
  const today = getTodayStr();
  const nowIso = new Date().toISOString();

  return {
    schemaVersion: 1,
    updatedAt: nowIso,
    notebooks: [
      { id: 'nb_world', name: '世界观与专有名词', parentId: null, createdAt: today },
      { id: 'nb_story', name: '主线剧情高频表达', parentId: null, createdAt: today },
      { id: 'nb_liyue', name: '璃月篇', parentId: 'nb_story', createdAt: today },
      { id: 'nb_grammar', name: '语法句型积累', parentId: null, createdAt: today },
    ],
    notes: [
      {
        id: 'note_seed_1',
        english: 'Vision',
        type: 'word',
        manualTranslation: '神之眼',
        aiTranslation:
          '【官方译名】神之眼。\n通用词义：n. 视力；视野；远见；愿景；幻象。\n原神语境：神灵授予拥有强烈愿望之人的外置魔力器官，与元素力直接相关。',
        examples: [
          {
            id: 'ex_1',
            en: 'A Vision is a gift bestowed by the gods upon those whose ambitions shine bright.',
            zh: '神之眼是神明赐予那些拥有璀璨愿望之人的礼物。',
          },
        ],
        note: '豆包提醒：注意和 "ambition"（野心/愿望）、"bestow"（赐予）经常成套出现。',
        date: today,
        notebookIds: ['nb_world'],
        source: {
          label: 'genshin.klusure.com',
          url: 'https://genshin.klusure.com/',
        },
        study: { knownCount: 1, unknownCount: 0, lastResult: 'known' },
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_2',
        english: 'bestow ... upon ...',
        type: 'phrase',
        manualTranslation: '把……赐予……',
        aiTranslation:
          '将（荣誉、礼物、力量等）郑重地赐予/授予某人，属于偏正式或史诗感的书面表达，原神剧情中常用来描述神明降下祝福或神之眼。',
        examples: [
          {
            id: 'ex_2',
            en: 'The Geo Archon bestowed his blessings upon Liyue Harbor.',
            zh: '岩之魔神将他的庇佑赐予了璃月港。',
          },
        ],
        note: '介词常用 upon 或 on，比 give 更庄重。',
        date: today,
        notebookIds: ['nb_liyue'],
        source: {
          label: '官方剧情文本',
          url: 'https://genshin.klusure.com/',
        },
        study: { knownCount: 0, unknownCount: 1, lastResult: 'unknown' },
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_3',
        english: 'Not only did they protect the city, but they also forged a new pact.',
        type: 'grammar',
        manualTranslation: '他们不仅守护了这座城，还缔结了新的契约',
        aiTranslation:
          '【语法结构】Not only + 部分倒装（did + 主语 + 动词原形）, but (also) + 正常语序。\n当 "not only" 置于句首强调时，前半句需要像一般疑问句一样把助动词 did 提到主语前；后半句不倒装。',
        examples: [
          {
            id: 'ex_3',
            en: 'Not only does this quest explain the past, but it also hints at the future.',
            zh: '这个任务不仅解释了过去，还暗示了未来。',
          },
        ],
        note: '重点记住：首句倒装，后句正常。',
        date: today,
        notebookIds: ['nb_grammar'],
        source: {
          label: 'genshin.klusure.com',
          url: 'https://genshin.klusure.com/',
        },
        study: { knownCount: 0, unknownCount: 0 },
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_4',
        english: 'Every journey has its final day. Don\'t rush.',
        type: 'sentence',
        manualTranslation: '每一段旅程都有终点，不必匆忙。',
        aiTranslation:
          '每段旅程都有它的终点，别急着赶路。（钟离经典台词，语气温和从容，体现岩王帝君历经千年的沉稳。）',
        examples: [],
        note: '句子类型自动隐藏例句栏，可直接在备注里写角色语气与使用场景。',
        date: today,
        notebookIds: ['nb_liyue'],
        source: {
          label: '钟离语音 · 官方译文',
          url: 'https://genshin.klusure.com/',
        },
        study: { knownCount: 0, unknownCount: 0 },
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    studySettings: {
      dailyGoal: 20,
      scopeMode: 'all',
      selectedDate: today,
      selectedNotebookId: '',
      selectedTypes: ['word', 'phrase', 'grammar', 'sentence'],
      order: 'weakest',
    },
    todayProgress: {
      date: today,
      reviewedNoteIds: [],
      knownNoteIds: [],
      unknownNoteIds: [],
    },
  };
}
