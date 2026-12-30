import React, { useState } from 'react';
import { Check, ClipboardPaste, Copy, Sparkles, X } from 'lucide-react';
import { NOTE_TYPE_LABELS, NoteItem, Notebook } from '../types';
import {
  DOUBAO_TEMPLATE_PROMPT,
  ParsedImportNote,
  buildNoteFromImport,
  parseDoubaoClipboard,
} from '../utils/ai';
import { flattenNotebookTree } from '../utils/notebooks';

interface ImportModalProps {
  notebooks: Notebook[];
  onClose: () => void;
  onImport: (notes: NoteItem[]) => void;
  onToast: (msg: string) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({
  notebooks,
  onClose,
  onImport,
  onToast,
}) => {
  const [rawText, setRawText] = useState('');
  const [parsed, setParsed] = useState<ParsedImportNote[] | null>(null);
  const [error, setError] = useState('');
  const [selectedNotebookIds, setSelectedNotebookIds] = useState<string[]>([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(DOUBAO_TEMPLATE_PROMPT);
      setCopiedPrompt(true);
      onToast('已复制「豆包整理指令模板」');
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      onToast('复制失败，请手动选中复制');
    }
  };

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setRawText(text);
      const res = parseDoubaoClipboard(text);
      if (res.error) {
        setError(res.error);
        setParsed(null);
      } else {
        setError('');
        setParsed(res.items);
      }
    } catch {
      onToast('无法读取剪贴板，请直接在下方文本框 Ctrl+V 粘贴');
    }
  };

  const handleParse = () => {
    const res = parseDoubaoClipboard(rawText);
    if (res.error) {
      setError(res.error);
      setParsed(null);
    } else {
      setError('');
      setParsed(res.items);
    }
  };

  const handleConfirm = () => {
    if (!parsed || parsed.length === 0) return;
    const notes = parsed.map((item) => buildNoteFromImport(item, selectedNotebookIds));
    onImport(notes);
    onToast(`成功导入 ${notes.length} 条笔记到今日目录`);
    onClose();
  };

  const toggleNb = (id: string) => {
    setSelectedNotebookIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#FAF8F3] border border-[#EAE5DA] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE5DA]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#B88A44]" />
            <h2 className="text-sm font-semibold text-[#2E2B26]">豆包 AI 协作模板 & 批量导入</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[#F2EDE3] text-[#7A7368]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* 第 1 步：复制模板给豆包 */}
          <div className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2E2B26]">
                第 1 步：把这段指令发给豆包，让它整理今天的知识点
              </span>
              <button
                onClick={handleCopyPrompt}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#F5ECD9] text-[#8E672B] hover:bg-[#EDE0C4] transition shrink-0"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPrompt ? '已复制' : '复制指令'}
              </button>
            </div>
            <pre className="text-[11px] leading-relaxed text-[#7A7368] bg-[#FAF8F3] rounded-lg p-3 overflow-x-auto whitespace-pre-wrap border border-[#F2EDE3]">
              {DOUBAO_TEMPLATE_PROMPT}
            </pre>
          </div>

          {/* 第 2 步：粘贴导入 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#2E2B26]">
                第 2 步：粘贴豆包返回的 JSON 内容
              </span>
              <button
                onClick={handlePasteFromClipboard}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-[#EAE5DA] bg-[#FFFFFF] text-[#2E2B26] hover:bg-[#F2EDE3] transition"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
                从剪贴板读取并解析
              </button>
            </div>
            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setError('');
              }}
              rows={5}
              placeholder='粘贴形如 [ { "english": "Vision", "type": "word", ... } ] 的内容'
              className="w-full px-3 py-2.5 rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] text-xs font-mono text-[#2E2B26] focus:outline-none focus:border-[#B88A44]"
            />
            <div className="flex items-center justify-between gap-2">
              {error ? (
                <span className="text-xs text-[#B35C44]">{error}</span>
              ) : (
                <span className="text-[11px] text-[#7A7368]">
                  支持自动识别 Markdown 的 ```json 代码块
                </span>
              )}
              <button
                onClick={handleParse}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-[#F2EDE3] text-[#2E2B26] hover:bg-[#E7E0D2] transition shrink-0"
              >
                解析预览
              </button>
            </div>
          </div>

          {/* 解析预览 */}
          {parsed && parsed.length > 0 && (
            <div className="space-y-3 pt-1">
              <div className="text-xs font-semibold text-[#4E7A5B]">
                已识别 {parsed.length} 条知识点（导入后自动归入今日日期目录）
              </div>
              {notebooks.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#7A7368]">同时归入笔记本：</span>
                  {flattenNotebookTree(notebooks).map(({ notebook: nb, pathLabel }) => {
                    const active = selectedNotebookIds.includes(nb.id);
                    return (
                      <button
                        key={nb.id}
                        onClick={() => toggleNb(nb.id)}
                        className={`px-2 py-0.5 rounded-full text-[11px] border transition ${
                          active
                            ? 'bg-[#F5ECD9] border-[#DEC9A0] text-[#7A5720]'
                            : 'bg-[#FFFFFF] border-[#EAE5DA] text-[#7A7368]'
                        }`}
                      >
                        {pathLabel}
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {parsed.map((item, i) => (
                  <div
                    key={i}
                    className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] px-3 py-2 text-xs space-y-0.5"
                  >
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-[#F2EDE3] text-[10px] text-[#7A7368]">
                        {NOTE_TYPE_LABELS[item.type]}
                      </span>
                      <span className="font-semibold text-[#2E2B26]">{item.english}</span>
                    </div>
                    {item.aiTranslation && (
                      <p className="text-[#7A7368] line-clamp-2">{item.aiTranslation}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-[#EAE5DA] bg-[#FFFFFF]">
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs text-[#7A7368] hover:bg-[#F2EDE3] transition"
          >
            取消
          </button>
          <button
            onClick={handleConfirm}
            disabled={!parsed || parsed.length === 0}
            className="px-4 py-1.5 rounded-lg text-xs font-medium bg-[#B88A44] text-white hover:bg-[#A17738] disabled:opacity-40 transition"
          >
            确认导入{parsed?.length ? ` (${parsed.length})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};
