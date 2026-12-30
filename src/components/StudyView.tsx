import React, { useMemo, useState } from 'react';
import { BookMarked, CheckCircle2, Play, RotateCcw, Settings2 } from 'lucide-react';
import {
  AIConfig,
  NOTE_TYPE_LABELS,
  NOTE_TYPE_OPTIONS,
  NoteItem,
  NoteType,
  Notebook,
  StudyScopeMode,
  StudySettings,
} from '../types';
import { NoteDetail } from './NoteDetail';
import { flattenNotebookTree, getDescendantNotebookIds } from '../utils/notebooks';

interface StudyViewProps {
  notes: NoteItem[];
  notebooks: Notebook[];
  dates: string[];
  settings: StudySettings;
  aiConfig: AIConfig;
  onUpdateSettings: (s: StudySettings) => void;
  onRecordResult: (noteId: string, result: 'known' | 'unknown') => void;
  onUpdateNote: (updated: NoteItem) => void;
  onDeleteNote: (id: string) => void;
  onToast: (msg: string) => void;
}

type Stage = 'setup' | 'prompt' | 'detail' | 'done';

export const StudyView: React.FC<StudyViewProps> = ({
  notes,
  notebooks,
  dates,
  settings,
  aiConfig,
  onUpdateSettings,
  onRecordResult,
  onUpdateNote,
  onDeleteNote,
  onToast,
}) => {
  const [stage, setStage] = useState<Stage>('setup');
  const [queueIds, setQueueIds] = useState<string[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [results, setResults] = useState<Record<string, 'known' | 'unknown'>>({});

  const activeNotes = useMemo(() => notes.filter((n) => !n.deletedAt), [notes]);

  const candidates = useMemo(() => {
    let list = [...activeNotes];
    if (settings.scopeMode === 'date' && settings.selectedDate) {
      list = list.filter((n) => n.date === settings.selectedDate);
    } else if (settings.scopeMode === 'notebook' && settings.selectedNotebookId) {
      const ids = new Set(getDescendantNotebookIds(notebooks, settings.selectedNotebookId));
      list = list.filter((n) => n.notebookIds.some((id) => ids.has(id)));
    } else if (settings.scopeMode === 'unknown') {
      list = list.filter(
        (n) =>
          n.study?.lastResult === 'unknown' ||
          (n.study?.unknownCount || 0) > (n.study?.knownCount || 0)
      );
    }
    // 始终按所选类型过滤（全取消则返回 0 条，不再意外显示全部）
    const activeTypes = Array.isArray(settings.selectedTypes)
      ? settings.selectedTypes
      : ['word', 'phrase', 'grammar', 'sentence'];
    list = list.filter((n) => activeTypes.includes(n.type));
    return list;
  }, [activeNotes, notebooks, settings]);

  // 计算当前范围下各类型条数（用于类型筛选按钮角标）
  const scopeBaseCountByType = useMemo(() => {
    let list = [...activeNotes];
    if (settings.scopeMode === 'date' && settings.selectedDate) {
      list = list.filter((n) => n.date === settings.selectedDate);
    } else if (settings.scopeMode === 'notebook' && settings.selectedNotebookId) {
      const ids = new Set(getDescendantNotebookIds(notebooks, settings.selectedNotebookId));
      list = list.filter((n) => n.notebookIds.some((id) => ids.has(id)));
    } else if (settings.scopeMode === 'unknown') {
      list = list.filter(
        (n) =>
          n.study?.lastResult === 'unknown' ||
          (n.study?.unknownCount || 0) > (n.study?.knownCount || 0)
      );
    }
    const counts: Record<NoteType, number> = { word: 0, phrase: 0, grammar: 0, sentence: 0 };
    for (const n of list) {
      counts[n.type] = (counts[n.type] || 0) + 1;
    }
    return counts;
  }, [activeNotes, notebooks, settings.scopeMode, settings.selectedDate, settings.selectedNotebookId]);

  const startSession = () => {
    if (candidates.length === 0) {
      onToast('当前学习范围内没有笔记，请调整范围或先记录几条');
      return;
    }
    const pool = [...candidates];
    if (settings.order === 'random') {
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
    } else if (settings.order === 'weakest') {
      pool.sort((a, b) => {
        const scoreA = (a.study?.unknownCount || 0) - (a.study?.knownCount || 0);
        const scoreB = (b.study?.unknownCount || 0) - (b.study?.knownCount || 0);
        return scoreB - scoreA;
      });
    } else {
      pool.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    const goal = Math.max(1, Number(settings.dailyGoal) || 20);
    setQueueIds(pool.slice(0, goal).map((n) => n.id));
    setCurrentIdx(0);
    setResults({});
    setStage('prompt');
  };

  const currentNote = useMemo(() => {
    const id = queueIds[currentIdx];
    return activeNotes.find((n) => n.id === id) || null;
  }, [activeNotes, queueIds, currentIdx]);

  const handleAnswer = (res: 'known' | 'unknown') => {
    if (!currentNote) return;
    onRecordResult(currentNote.id, res);
    setResults((prev) => ({ ...prev, [currentNote.id]: res }));
    // 严格遵循 PRD：无论点击认识还是不认识，都跳转至对应的笔记内容详情页
    setStage('detail');
  };

  const handleNext = () => {
    if (currentIdx + 1 >= queueIds.length) {
      setStage('done');
    } else {
      setCurrentIdx((i) => i + 1);
      setStage('prompt');
    }
  };

  const knownCount = Object.values(results).filter((v) => v === 'known').length;
  const unknownCount = Object.values(results).filter((v) => v === 'unknown').length;

  // 1. 详情页阶段（认识/不认识之后必跳此处）
  if (stage === 'detail' && currentNote) {
    return (
      <NoteDetail
        note={currentNote}
        notebooks={notebooks}
        aiConfig={aiConfig}
        onChange={onUpdateNote}
        onDelete={(id) => {
          onDeleteNote(id);
          handleNext();
        }}
        studyContext={{
          currentIndex: currentIdx,
          total: queueIds.length,
          lastResult: results[currentNote.id] || 'unknown',
          onPrev:
            currentIdx > 0
              ? () => {
                  setCurrentIdx((i) => i - 1);
                  setStage('prompt');
                }
              : undefined,
          onNext: handleNext,
          onExit: () => setStage('setup'),
        }}
        onToast={onToast}
      />
    );
  }

  // 2. 纯英文提示阶段
  if (stage === 'prompt' && currentNote) {
    return (
      <div className="h-full flex flex-col bg-[#FAF8F3] px-4 py-6">
        <div className="max-w-xl w-full mx-auto flex items-center justify-between text-xs text-[#7A7368]">
          <button
            onClick={() => setStage('setup')}
            className="hover:text-[#2E2B26] transition"
          >
            ← 返回设置
          </button>
          <span className="font-medium">
            {currentIdx + 1} / {queueIds.length}
          </span>
        </div>

        {/* 进度条 */}
        <div className="max-w-xl w-full mx-auto h-1.5 bg-[#EDE7DC] rounded-full overflow-hidden mt-3">
          <div
            className="h-full bg-[#B88A44] rounded-full transition-all duration-300"
            style={{ width: `${((currentIdx + 1) / Math.max(1, queueIds.length)) * 100}%` }}
          />
        </div>

        {/* 纯英文居中卡片 */}
        <div className="flex-1 flex flex-col items-center justify-center max-w-xl w-full mx-auto py-6">
          <div className="w-full rounded-3xl border border-[#EAE5DA] bg-[#FFFFFF] px-6 py-12 md:py-16 text-center shadow-[0_6px_28px_rgba(46,43,38,0.04)] space-y-4">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] bg-[#F2EDE3] text-[#7A7368]">
              {NOTE_TYPE_LABELS[currentNote.type]}
            </span>
            <p className="text-2xl md:text-3xl font-semibold text-[#2E2B26] leading-snug break-words">
              {currentNote.english}
            </p>
            <p className="text-xs text-[#9C9486] pt-2">
              先在心里回忆它的中文意思，点击下方按钮后会跳转到笔记详情页核对
            </p>
          </div>
        </div>

        {/* 认识 / 不认识 大按钮 */}
        <div className="max-w-xl w-full mx-auto grid grid-cols-2 gap-3 pb-safe">
          <button
            onClick={() => handleAnswer('unknown')}
            className="py-4 rounded-2xl border border-[#EBCBC1] bg-[#F8ECE8] text-[#B35C44] text-base font-semibold hover:bg-[#F3DDD6] active:scale-[0.98] transition"
          >
            不认识
          </button>
          <button
            onClick={() => handleAnswer('known')}
            className="py-4 rounded-2xl border border-[#C8DBC9] bg-[#EBF3ED] text-[#4E7A5B] text-base font-semibold hover:bg-[#DCEBE0] active:scale-[0.98] transition"
          >
            认识
          </button>
        </div>
      </div>
    );
  }

  // 3. 完成小结
  if (stage === 'done') {
    return (
      <div className="h-full flex items-center justify-center bg-[#FAF8F3] px-4">
        <div className="max-w-md w-full rounded-3xl border border-[#EAE5DA] bg-[#FFFFFF] p-8 text-center space-y-5 shadow-[0_6px_28px_rgba(46,43,38,0.04)]">
          <CheckCircle2 className="w-12 h-12 text-[#4E7A5B] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#2E2B26]">今日背诵完成</h2>
            <p className="text-xs text-[#7A7368]">本轮共复习 {queueIds.length} 条原神英语笔记</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#EBF3ED] p-3">
              <div className="text-2xl font-bold text-[#4E7A5B]">{knownCount}</div>
              <div className="text-xs text-[#4E7A5B]/80">认识</div>
            </div>
            <div className="rounded-xl bg-[#F8ECE8] p-3">
              <div className="text-2xl font-bold text-[#B35C44]">{unknownCount}</div>
              <div className="text-xs text-[#B35C44]/80">不认识</div>
            </div>
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <button
              onClick={startSession}
              className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#B88A44] text-white text-sm font-medium hover:bg-[#A17738] transition"
            >
              <RotateCcw className="w-4 h-4" />
              再来一轮
            </button>
            <button
              onClick={() => setStage('setup')}
              className="py-2 rounded-xl text-xs text-[#7A7368] hover:bg-[#F2EDE3] transition"
            >
              调整学习设置
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. 设置页
  const selectedTypes: NoteType[] = Array.isArray(settings.selectedTypes)
    ? settings.selectedTypes
    : ['word', 'phrase', 'grammar', 'sentence'];

  const toggleType = (t: NoteType) => {
    const exists = selectedTypes.includes(t);
    const next = exists
      ? selectedTypes.filter((x) => x !== t)
      : [...selectedTypes, t];
    onUpdateSettings({ ...settings, selectedTypes: next });
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FAF8F3] px-4 md:px-8 py-6">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-[#2E2B26] flex items-center gap-2">
            <BookMarked className="w-5 h-5 text-[#B88A44]" />
            每日记忆背诵
          </h1>
          <p className="text-xs text-[#7A7368]">
            先看英文提示，点击「认识」或「不认识」后，都会跳转至对应笔记详情页核对与巩固。
          </p>
        </div>

        <div className="rounded-2xl border border-[#EAE5DA] bg-[#FFFFFF] p-5 space-y-5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2E2B26]">
            <Settings2 className="w-4 h-4 text-[#B88A44]" />
            学习计划设置
          </div>

          {/* 每日学习量 */}
          <div className="space-y-2">
            <label className="text-xs text-[#7A7368]">每日学习数量</label>
            <div className="flex flex-wrap items-center gap-2">
              {[10, 20, 30, 50].map((num) => (
                <button
                  key={num}
                  onClick={() => onUpdateSettings({ ...settings, dailyGoal: num })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                    settings.dailyGoal === num
                      ? 'bg-[#F5ECD9] border-[#DEC9A0] text-[#7A5720]'
                      : 'bg-[#FAF8F3] border-[#EAE5DA] text-[#7A7368]'
                  }`}
                >
                  {num} 条
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={999}
                value={settings.dailyGoal}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    dailyGoal: Math.max(1, parseInt(e.target.value || '1', 10)),
                  })
                }
                className="w-20 px-2.5 py-1.5 rounded-lg border border-[#EAE5DA] text-xs text-center bg-[#FFFFFF] focus:outline-none focus:border-[#B88A44]"
              />
            </div>
          </div>

          {/* 学习范围 */}
          <div className="space-y-2">
            <label className="text-xs text-[#7A7368]">学习内容范围（默认全部）</label>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'all', label: '全部笔记' },
                  { id: 'unknown', label: '不认识 / 薄弱项' },
                  { id: 'date', label: '按日期' },
                  { id: 'notebook', label: '按笔记本' },
                ] as { id: StudyScopeMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => onUpdateSettings({ ...settings, scopeMode: item.id })}
                  className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                    settings.scopeMode === item.id
                      ? 'bg-[#2E2B26] border-[#2E2B26] text-white'
                      : 'bg-[#FAF8F3] border-[#EAE5DA] text-[#7A7368] hover:border-[#CBBFA8]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {settings.scopeMode === 'date' && (
              <select
                value={settings.selectedDate}
                onChange={(e) => onUpdateSettings({ ...settings, selectedDate: e.target.value })}
                className="mt-2 w-full sm:w-auto px-3 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] text-xs focus:outline-none focus:border-[#B88A44]"
              >
                {dates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            {settings.scopeMode === 'notebook' && (
              <select
                value={settings.selectedNotebookId}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, selectedNotebookId: e.target.value })
                }
                className="mt-2 w-full sm:w-auto px-3 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] text-xs focus:outline-none focus:border-[#B88A44]"
              >
                <option value="">请选择笔记本</option>
                {flattenNotebookTree(notebooks).map(({ notebook: nb, depth }) => (
                  <option key={nb.id} value={nb.id}>
                    {'　'.repeat(depth)}{depth > 0 ? '└ ' : ''}{nb.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 包含的内容类型（常驻可多选，与上方范围叠加） */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs text-[#7A7368]">包含类型（可多选组合）</label>
              <button
                onClick={() =>
                  onUpdateSettings({
                    ...settings,
                    selectedTypes:
                      selectedTypes.length === NOTE_TYPE_OPTIONS.length
                        ? []
                        : ['word', 'phrase', 'grammar', 'sentence'],
                  })
                }
                className="text-[11px] text-[#8E672B] hover:underline"
              >
                {selectedTypes.length === NOTE_TYPE_OPTIONS.length ? '清空选择' : '全选'}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {NOTE_TYPE_OPTIONS.map((opt) => {
                const active = selectedTypes.includes(opt.value);
                const count = scopeBaseCountByType[opt.value] || 0;
                return (
                  <button
                    key={opt.value}
                    onClick={() => toggleType(opt.value)}
                    className={`px-3 py-1.5 rounded-full text-xs border transition ${
                      active
                        ? 'bg-[#F5ECD9] border-[#DEC9A0] text-[#7A5720] font-medium'
                        : 'bg-[#FFFFFF] border-[#EAE5DA] text-[#9C9486] hover:border-[#CBBFA8]'
                    }`}
                  >
                    {opt.label}
                    <span className="ml-1 opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
            {selectedTypes.length === 0 && (
              <p className="text-[11px] text-[#B35C44]">请至少勾选一种内容类型后再开始学习</p>
            )}
          </div>

          {/* 出题顺序 */}
          <div className="space-y-2">
            <label className="text-xs text-[#7A7368]">出题顺序</label>
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'weakest', label: '优先薄弱项' },
                { id: 'newest', label: '最新录入优先' },
                { id: 'random', label: '随机打乱' },
              ].map((o) => (
                <button
                  key={o.id}
                  onClick={() =>
                    onUpdateSettings({ ...settings, order: o.id as StudySettings['order'] })
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs border transition ${
                    settings.order === o.id
                      ? 'bg-[#F5ECD9] border-[#DEC9A0] text-[#7A5720] font-medium'
                      : 'bg-[#FAF8F3] border-[#EAE5DA] text-[#7A7368]'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>

          {/* 统计与开始按钮 */}
          <div className="pt-2 border-t border-[#F2EDE3] flex items-center justify-between gap-3">
            <span className="text-xs text-[#7A7368]">
              当前范围共 <strong className="text-[#2E2B26]">{candidates.length}</strong> 条可背诵
            </span>
            <button
              onClick={startSession}
              disabled={candidates.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#B88A44] text-white text-sm font-medium hover:bg-[#A17738] disabled:opacity-40 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              开始学习
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
