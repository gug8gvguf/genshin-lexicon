import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Plus,
  Sparkles,
  Trash2,
  X,
  Check,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  AIConfig,
  NOTE_TYPE_OPTIONS,
  NoteItem,
  NoteType,
  Notebook,
} from '../types';
import { makeId } from '../utils/storage';
import { callAITranslate } from '../utils/ai';
import { flattenNotebookTree } from '../utils/notebooks';

interface NoteDetailProps {
  note: NoteItem;
  notebooks: Notebook[];
  aiConfig: AIConfig;
  onChange: (updated: NoteItem) => void;
  onDelete: (id: string) => void;
  onBack?: () => void;
  /** 从背诵页跳转而来时的导航控制 */
  studyContext?: {
    currentIndex: number;
    total: number;
    lastResult: 'known' | 'unknown';
    onPrev?: () => void;
    onNext: () => void;
    onExit: () => void;
  };
  onOpenSettings?: () => void;
  onToast: (msg: string) => void;
}

export const NoteDetail: React.FC<NoteDetailProps> = ({
  note,
  notebooks,
  aiConfig,
  onChange,
  onDelete,
  onBack,
  studyContext,
  onOpenSettings,
  onToast,
}) => {
  const [translating, setTranslating] = useState(false);

  const patch = (partial: Partial<NoteItem>) => {
    onChange({
      ...note,
      ...partial,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleNotebook = (nbId: string) => {
    const exists = note.notebookIds.includes(nbId);
    const next = exists
      ? note.notebookIds.filter((id) => id !== nbId)
      : [...note.notebookIds, nbId];
    patch({ notebookIds: next });
  };

  const handleAddExample = () => {
    patch({
      examples: [...note.examples, { id: makeId('ex'), en: '', zh: '' }],
    });
  };

  const handleUpdateExample = (id: string, field: 'en' | 'zh', value: string) => {
    patch({
      examples: note.examples.map((ex) => (ex.id === id ? { ...ex, [field]: value } : ex)),
    });
  };

  const handleRemoveExample = (id: string) => {
    patch({
      examples: note.examples.filter((ex) => ex.id !== id),
    });
  };

  const handleAITranslate = async () => {
    if (!note.english.trim()) {
      onToast('请先输入英文内容');
      return;
    }
    if (!aiConfig.apiKey.trim() || !aiConfig.model.trim()) {
      onToast('请先填入 API Key 和模型 ID，即可一键规则翻译');
      onOpenSettings?.();
      return;
    }
    setTranslating(true);
    try {
      const result = await callAITranslate(
        aiConfig,
        note.english,
        note.type,
        note.manualTranslation
      );
      // 严格规则：绝不覆盖手动翻译，仅写入 AI 翻译字段
      patch({ aiTranslation: result });
      onToast('已完成 AI 翻译（手动翻译已原样保留）');
    } catch (err: any) {
      onToast(err?.message || 'AI 翻译失败');
    } finally {
      setTranslating(false);
    }
  };

  const isSentence = note.type === 'sentence';

  return (
    <div className="flex flex-col h-full bg-[#FFFFFF] md:bg-[#FAF8F3]">
      {/* 顶部栏 */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#EAE5DA] bg-[#FAF8F3]/95 backdrop-blur sticky top-0 z-10">
        <div className="flex items-center gap-2 min-w-0">
          {onBack && (
            <button
              onClick={onBack}
              className="p-1.5 rounded-lg hover:bg-[#F2EDE3] text-[#7A7368] hover:text-[#2E2B26] transition"
              title="返回"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          {studyContext ? (
            <div className="flex items-center gap-2 text-xs">
              <span
                className={`px-2 py-0.5 rounded-full font-medium ${
                  studyContext.lastResult === 'known'
                    ? 'bg-[#EBF3ED] text-[#4E7A5B]'
                    : 'bg-[#F8ECE8] text-[#B35C44]'
                }`}
              >
                {studyContext.lastResult === 'known' ? '已标记：认识' : '已标记：不认识'}
              </span>
              <span className="text-[#7A7368]">
                {studyContext.currentIndex + 1} / {studyContext.total}
              </span>
            </div>
          ) : (
            <span className="text-xs text-[#7A7368] truncate">
              {note.date} · 最后编辑自动保存
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleAITranslate}
            disabled={translating}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[#F5ECD9] text-[#8E672B] hover:bg-[#EDE0C4] transition disabled:opacity-60"
            title="按预设规则一键 AI 翻译（保留手动翻译）"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {translating ? '翻译中…' : 'AI 翻译'}
          </button>
          <button
            onClick={() => {
              if (window.confirm(`确定删除笔记「${note.english || '未命名'}」吗？`)) {
                onDelete(note.id);
              }
            }}
            className="p-1.5 rounded-lg text-[#7A7368] hover:bg-[#F8ECE8] hover:text-[#B35C44] transition"
            title="删除笔记"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 主体内容 */}
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-5 space-y-5">
        {/* 类型 + 日期 */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 bg-[#F2EDE3] p-1 rounded-xl">
            {NOTE_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => patch({ type: opt.value as NoteType })}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                  note.type === opt.value
                    ? 'bg-[#FFFFFF] text-[#2E2B26] shadow-xs'
                    : 'text-[#7A7368] hover:text-[#2E2B26]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <input
            type="date"
            value={note.date}
            onChange={(e) => patch({ date: e.target.value })}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FFFFFF] text-[#7A7368] focus:outline-none focus:border-[#B88A44]"
          />
        </div>

        {/* 英文原文 */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#7A7368]">英文原文</label>
          <textarea
            value={note.english}
            onChange={(e) => patch({ english: e.target.value })}
            rows={note.type === 'sentence' || note.type === 'grammar' ? 3 : 2}
            placeholder="输入单词、短语、语法或原神英文台词..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] text-lg font-semibold text-[#2E2B26] leading-snug focus:outline-none focus:border-[#B88A44] resize-y"
          />
        </div>

        {/* 双轨翻译区（严格保留手动翻译 + 其后跟随 AI 翻译） */}
        <div className="rounded-2xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#2E2B26]">
                我的手动翻译
                <span className="ml-1.5 text-[11px] font-normal text-[#7A7368]">
                  （AI 翻译永不覆盖此栏）
                </span>
              </label>
            </div>
            <textarea
              value={note.manualTranslation}
              onChange={(e) => patch({ manualTranslation: e.target.value })}
              rows={2}
              placeholder="写下你自己对它的理解或临时笔记..."
              className="w-full px-3 py-2 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] text-sm text-[#2E2B26] focus:outline-none focus:border-[#B88A44] resize-y"
            />
          </div>

          <div className="border-t border-dashed border-[#EAE5DA] pt-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#8E672B] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                AI 规则翻译
              </label>
              <span className="text-[11px] text-[#7A7368]">
                专有名词对齐官方 · 单词全面 · 短句准确
              </span>
            </div>
            <textarea
              value={note.aiTranslation}
              onChange={(e) => patch({ aiTranslation: e.target.value })}
              rows={3}
              placeholder="点击右上角「AI 翻译」或通过豆包模板导入后自动显示在这里..."
              className="w-full px-3 py-2 rounded-lg border border-[#EFE6D2] bg-[#FCF9F1] text-sm text-[#2E2B26] leading-relaxed focus:outline-none focus:border-[#B88A44] resize-y"
            />
          </div>
        </div>

        {/* 例句（句子类型自动隐藏） */}
        {!isSentence && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#7A7368]">例句</label>
              <button
                onClick={handleAddExample}
                className="inline-flex items-center gap-1 text-xs text-[#8E672B] hover:text-[#6D4E1E] font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                添加例句
              </button>
            </div>

            {note.examples.length === 0 ? (
              <div className="text-xs text-[#9C9486] rounded-xl border border-dashed border-[#EAE5DA] px-4 py-3 bg-[#FFFFFF]/60">
                暂无例句，点击右上角「添加例句」补充原神剧情例句或豆包给的示例。
              </div>
            ) : (
              <div className="space-y-2.5">
                {note.examples.map((ex, idx) => (
                  <div
                    key={ex.id}
                    className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-3 space-y-2 relative group"
                  >
                    <button
                      onClick={() => handleRemoveExample(ex.id)}
                      className="absolute top-2.5 right-2.5 p-1 rounded text-[#9C9486] hover:text-[#B35C44] hover:bg-[#F8ECE8] opacity-100 md:opacity-0 md:group-hover:opacity-100 transition"
                      title="删除例句"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    <input
                      value={ex.en}
                      onChange={(e) => handleUpdateExample(ex.id, 'en', e.target.value)}
                      placeholder={`例句 ${idx + 1}（英文）`}
                      className="w-full pr-7 text-sm font-medium text-[#2E2B26] bg-transparent focus:outline-none placeholder:text-[#B5AEA1]"
                    />
                    <input
                      value={ex.zh}
                      onChange={(e) => handleUpdateExample(ex.id, 'zh', e.target.value)}
                      placeholder="中文翻译（可选）"
                      className="w-full text-xs text-[#7A7368] bg-transparent focus:outline-none placeholder:text-[#C5BFAF] border-t border-[#F2EDE3] pt-1.5"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 备注 / 语音对话收获 */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-[#7A7368]">备注 / 语境说明</label>
          <textarea
            value={note.note}
            onChange={(e) => patch({ note: e.target.value })}
            rows={2}
            placeholder="记录与豆包讨论时的易混点、语法拆解或角色语气..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] text-sm text-[#2E2B26] focus:outline-none focus:border-[#B88A44] resize-y"
          />
        </div>

        {/* 所属笔记本 */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-[#7A7368] flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" />
            归入笔记本（可多选，与日期目录共享同一条笔记）
          </label>
          <div className="flex flex-wrap gap-2">
            {flattenNotebookTree(notebooks).map(({ notebook: nb, pathLabel }) => {
              const active = note.notebookIds.includes(nb.id);
              return (
                <button
                  key={nb.id}
                  onClick={() => handleToggleNotebook(nb.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs transition border ${
                    active
                      ? 'bg-[#F5ECD9] border-[#DEC9A0] text-[#7A5720] font-medium'
                      : 'bg-[#FFFFFF] border-[#EAE5DA] text-[#7A7368] hover:border-[#CBBFA8]'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {pathLabel}
                </button>
              );
            })}
            {notebooks.length === 0 && (
              <span className="text-xs text-[#9C9486]">还没有自定义笔记本，可在左侧/底部创建一个。</span>
            )}
          </div>
        </div>

        {/* 资源出处 */}
        <div className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-[#7A7368]">出处 / 参考链接</label>
            <a
              href={note.source?.url || 'https://genshin.klusure.com/'}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs text-[#8E672B] hover:underline"
            >
              打开剧情阅读器
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              value={note.source?.label || ''}
              onChange={(e) =>
                patch({ source: { ...note.source, label: e.target.value } })
              }
              placeholder="出处说明（如：璃月主线第一章）"
              className="px-2.5 py-1.5 rounded-lg border border-[#EAE5DA] text-xs bg-[#FAF8F3] focus:outline-none focus:border-[#B88A44]"
            />
            <input
              value={note.source?.url || ''}
              onChange={(e) =>
                patch({ source: { ...note.source, url: e.target.value } })
              }
              placeholder="https://genshin.klusure.com/..."
              className="px-2.5 py-1.5 rounded-lg border border-[#EAE5DA] text-xs bg-[#FAF8F3] focus:outline-none focus:border-[#B88A44]"
            />
          </div>
        </div>

        {/* 学习统计 */}
        <div className="flex items-center gap-4 text-[11px] text-[#9C9486] pt-1 pb-4">
          <span>认识 {note.study?.knownCount || 0} 次</span>
          <span>不认识 {note.study?.unknownCount || 0} 次</span>
          {note.study?.lastReviewedAt && (
            <span>上次复习：{note.study.lastReviewedAt.slice(0, 10)}</span>
          )}
        </div>
      </div>

      {/* 背诵模式下的底部导航栏 */}
      {studyContext && (
        <div className="border-t border-[#EAE5DA] bg-[#FAF8F3] px-4 py-3 flex items-center justify-between gap-2 pb-safe">
          <button
            onClick={studyContext.onExit}
            className="px-3 py-2 rounded-xl text-xs font-medium text-[#7A7368] hover:bg-[#F2EDE3] transition"
          >
            退出背诵
          </button>
          <div className="flex items-center gap-2">
            {studyContext.onPrev && (
              <button
                onClick={studyContext.onPrev}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium border border-[#EAE5DA] bg-[#FFFFFF] text-[#2E2B26] hover:bg-[#F2EDE3] transition"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                上一条
              </button>
            )}
            <button
              onClick={studyContext.onNext}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-medium bg-[#B88A44] text-white hover:bg-[#A17738] transition"
            >
              {studyContext.currentIndex + 1 >= studyContext.total ? '完成今日背诵' : '继续下一条'}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
