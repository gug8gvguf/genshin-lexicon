import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FolderPlus,
  Layers,
  Pin,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  AIConfig,
  AppData,
  NOTE_TYPE_LABELS,
  NOTE_TYPE_OPTIONS,
  NoteItem,
  NoteType,
  OFFICIAL_RESOURCES,
} from './types';
import { getTodayStr } from './data/seed';
import {
  loadAIConfig,
  loadAppData,
  makeId,
  mergeAppData,
  saveAIConfig,
  saveAppData,
} from './utils/storage';
import { NoteDetail } from './components/NoteDetail';
import { ImportModal } from './components/ImportModal';
import { StudyView } from './components/StudyView';
import { SettingsModal } from './components/SettingsModal';
import {
  flattenNotebookTree,
  getChildNotebooks,
  getDescendantNotebookIds,
} from './utils/notebooks';

type NavFilter =
  | { kind: 'all' }
  | { kind: 'date'; value: string }
  | { kind: 'notebook'; value: string };

type MobileTab = 'dates' | 'notebooks' | 'study' | 'me';

export default function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [aiConfig, setAIConfig] = useState<AIConfig>(() => loadAIConfig());

  // PC 主视图状态
  const [pcMode, setPcMode] = useState<'notes' | 'study'>('notes');
  const [navFilter, setNavFilter] = useState<NavFilter>({ kind: 'all' });
  const [typeFilter, setTypeFilter] = useState<NoteType | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(
    () => loadAppData().notes.find((n) => !n.deletedAt)?.id || null
  );

  // 手机端状态
  const [mobileTab, setMobileTab] = useState<MobileTab>('dates');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);

  // 弹窗与提示
  const [showImport, setShowImport] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [newNbName, setNewNbName] = useState('');
  const [addingNb, setAddingNb] = useState(false);
  const [addingParentId, setAddingParentId] = useState<string | null>(null);
  const [expandedNbIds, setExpandedNbIds] = useState<Record<string, boolean>>({
    nb_story: true,
  });

  // 置顶小窗与透明度
  const [opacity, setOpacity] = useState(1);
  const [pipOpen, setPipOpen] = useState(false);
  const pipRef = useRef<Window | null>(null);
  const createNoteRef = useRef<((preset?: Partial<NoteItem>) => NoteItem) | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  // 自动持久化
  useEffect(() => {
    saveAppData(data);
  }, [data]);

  const activeNotes = useMemo(() => data.notes.filter((n) => !n.deletedAt), [data.notes]);

  const allDates = useMemo(() => {
    const set = new Set<string>([getTodayStr()]);
    activeNotes.forEach((n) => set.add(n.date));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activeNotes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nbIdSet =
      navFilter.kind === 'notebook'
        ? new Set(getDescendantNotebookIds(data.notebooks, navFilter.value))
        : null;
    return activeNotes
      .filter((n) => {
        if (navFilter.kind === 'date' && n.date !== navFilter.value) return false;
        if (nbIdSet && !n.notebookIds.some((id) => nbIdSet.has(id))) return false;
        if (typeFilter !== 'all' && n.type !== typeFilter) return false;
        if (q) {
          const hay = `${n.english} ${n.manualTranslation} ${n.aiTranslation} ${n.note}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [activeNotes, data.notebooks, navFilter, typeFilter, searchQuery]);

  const selectedNote = useMemo(
    () => activeNotes.find((n) => n.id === selectedNoteId) || null,
    [activeNotes, selectedNoteId]
  );

  // 创建一条新笔记
  const handleCreateNote = (preset?: Partial<NoteItem>) => {
    const now = new Date().toISOString();
    const today = getTodayStr();
    const defaultNbIds =
      navFilter.kind === 'notebook' ? [navFilter.value] : [];
    const note: NoteItem = {
      id: makeId('note'),
      english: preset?.english || '',
      type: preset?.type || 'word',
      manualTranslation: preset?.manualTranslation || '',
      aiTranslation: preset?.aiTranslation || '',
      examples: [],
      note: preset?.note || '',
      date: navFilter.kind === 'date' ? navFilter.value : today,
      notebookIds: preset?.notebookIds || defaultNbIds,
      source: { label: 'genshin.klusure.com', url: 'https://genshin.klusure.com/' },
      study: { knownCount: 0, unknownCount: 0 },
      createdAt: now,
      updatedAt: now,
    };
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      notes: [note, ...prev.notes],
    }));
    setSelectedNoteId(note.id);
    setPcMode('notes');
    setMobileShowDetail(true);
    return note;
  };
  createNoteRef.current = handleCreateNote;

  const handleUpdateNote = (updated: NoteItem) => {
    setData((prev) => ({
      ...prev,
      updatedAt: updated.updatedAt,
      notes: prev.notes.map((n) => (n.id === updated.id ? updated : n)),
    }));
  };

  const handleDeleteNote = (id: string) => {
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, deletedAt: now, updatedAt: now } : n
      ),
    }));
    if (selectedNoteId === id) {
      const next = activeNotes.find((n) => n.id !== id);
      setSelectedNoteId(next?.id || null);
      setMobileShowDetail(false);
    }
    showToast('已删除该条笔记');
  };

  const handleCreateNotebook = () => {
    const name = newNbName.trim();
    if (!name) return;
    const now = new Date().toISOString();
    const nb = { id: makeId('nb'), name, parentId: addingParentId, createdAt: getTodayStr() };
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      notebooks: [...prev.notebooks, nb],
    }));
    if (addingParentId) {
      setExpandedNbIds((prev) => ({ ...prev, [addingParentId]: true }));
    }
    setNewNbName('');
    setAddingNb(false);
    setAddingParentId(null);
    setNavFilter({ kind: 'notebook', value: nb.id });
    showToast(`已创建${nb.parentId ? '子笔记本' : '笔记本'}「${name}」`);
  };

  const handleDeleteNotebook = (id: string, name: string) => {
    const removeIds = getDescendantNotebookIds(data.notebooks, id);
    const hasChildren = removeIds.length > 1;
    const tip = hasChildren
      ? `确定删除笔记本「${name}」及其 ${removeIds.length - 1} 个子笔记本吗？（里面的笔记不会丢失，仍保留在日期目录中）`
      : `确定删除笔记本「${name}」吗？（里面的笔记不会丢失，仍保留在日期目录中）`;
    if (!window.confirm(tip)) {
      return;
    }
    const removeSet = new Set(removeIds);
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      notebooks: prev.notebooks.filter((b) => !removeSet.has(b.id)),
      notes: prev.notes.map((n) => ({
        ...n,
        notebookIds: n.notebookIds.filter((x) => !removeSet.has(x)),
      })),
    }));
    if (navFilter.kind === 'notebook' && removeSet.has(navFilter.value)) {
      setNavFilter({ kind: 'all' });
    }
    showToast(`已删除笔记本「${name}」`);
  };

  const toggleExpandNb = (id: string) => {
    setExpandedNbIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRecordStudy = (noteId: string, result: 'known' | 'unknown') => {
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      notes: prev.notes.map((n) => {
        if (n.id !== noteId) return n;
        const study = n.study || { knownCount: 0, unknownCount: 0 };
        return {
          ...n,
          study: {
            knownCount: study.knownCount + (result === 'known' ? 1 : 0),
            unknownCount: study.unknownCount + (result === 'unknown' ? 1 : 0),
            lastReviewedAt: now,
            lastResult: result,
          },
          updatedAt: now,
        };
      }),
    }));
  };

  const handleImportBatch = (notes: NoteItem[]) => {
    const now = new Date().toISOString();
    setData((prev) => ({
      ...prev,
      updatedAt: now,
      notes: [...notes, ...prev.notes],
    }));
    if (notes[0]) setSelectedNoteId(notes[0].id);
    setPcMode('notes');
    setNavFilter({ kind: 'date', value: getTodayStr() });
  };

  const handleImportJsonFile = (incoming: Partial<AppData>) => {
    const res = mergeAppData(data, incoming);
    setData(res.merged);
    showToast(
      `合并完成：新增 ${res.addedNotes} 条笔记，更新 ${res.updatedNotes} 条，新增 ${res.addedNotebooks} 个笔记本`
    );
  };

  const handleSaveAI = (cfg: AIConfig) => {
    setAIConfig(cfg);
    saveAIConfig(cfg);
  };

  // 打开真正置顶的画中画速记悬浮小窗（Edge / Chrome 桌面版支持 Document PiP）
  const handleToggleAlwaysOnTopPip = async () => {
    if (pipRef.current && !pipRef.current.closed) {
      pipRef.current.close();
      pipRef.current = null;
      setPipOpen(false);
      return;
    }

    const dpip = (window as any).documentPictureInPicture;
    if (!dpip || typeof dpip.requestWindow !== 'function') {
      showToast('当前浏览器不支持悬浮小窗，建议使用 Edge/Chrome 或按 Win+Ctrl+T 置顶窗口');
      return;
    }

    try {
      const pipWin: Window = await dpip.requestWindow({ width: 340, height: 445 });
      pipRef.current = pipWin;
      setPipOpen(true);

      const flatNbs = flattenNotebookTree(data.notebooks);
      const defaultNbId = navFilter.kind === 'notebook' ? navFilter.value : '';
      const escapeHtml = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const nbOptionsHtml = [
        `<option value="">仅今日日期目录（不归入笔记本）</option>`,
        ...flatNbs.map(
          ({ notebook: nb, pathLabel }) =>
            `<option value="${escapeHtml(nb.id)}"${nb.id === defaultNbId ? ' selected' : ''}>${escapeHtml(pathLabel)}</option>`
        ),
      ].join('');

      pipWin.document.head.innerHTML = `
        <meta charset="UTF-8" />
        <title>提瓦特速记 · 置顶小窗</title>
        <style>
          body {
            margin: 0; padding: 14px;
            background: #FAF8F3; color: #2E2B26;
            font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
            display: flex; flex-direction: column; gap: 9px;
          }
          h3 { margin: 0; font-size: 13px; color: #7A5720; display: flex; justify-content: space-between; align-items: center; }
          label { font-size: 11px; color: #7A7368; margin-bottom: -5px; }
          select, input, textarea {
            width: 100%; box-sizing: border-box;
            border: 1px solid #EAE5DA; border-radius: 8px;
            padding: 8px 10px; font-size: 13px; background: #FFFFFF; color: #2E2B26;
            outline: none;
          }
          select:focus, input:focus, textarea:focus { border-color: #B88A44; }
          button {
            background: #B88A44; color: white; border: none; border-radius: 8px;
            padding: 9px 12px; font-size: 13px; font-weight: 600; cursor: pointer;
          }
          button:hover { background: #A17738; }
          .hint { font-size: 11px; color: #7A7368; }
          #msg { font-size: 12px; color: #4E7A5B; min-height: 16px; }
        </style>
      `;

      pipWin.document.body.innerHTML = `
        <h3><span>✦ 提瓦特英语速记</span><span class="hint">置顶中</span></h3>
        <select id="type">
          <option value="word">单词 (word)</option>
          <option value="phrase">短语 (phrase)</option>
          <option value="grammar">语法 (grammar)</option>
          <option value="sentence">句子 (sentence)</option>
        </select>
        <label for="notebook">保存到目录（自建笔记本）</label>
        <select id="notebook">${nbOptionsHtml}</select>
        <input id="en" placeholder="输入英文单词 / 短语 / 台词..." />
        <textarea id="zh" rows="2" placeholder="你的手动翻译（可选）..."></textarea>
        <textarea id="note" rows="2" placeholder="备注 / 豆包刚讲的要点（可选）..."></textarea>
        <button id="save">保存笔记</button>
        <div id="msg"></div>
        <div class="hint">提示：原神设为「无边框窗口化」时此窗口会始终浮在上方。</div>
      `;

      const saveBtn = pipWin.document.getElementById('save');
      saveBtn?.addEventListener('click', () => {
        const enEl = pipWin.document.getElementById('en') as HTMLInputElement;
        const zhEl = pipWin.document.getElementById('zh') as HTMLTextAreaElement;
        const noteEl = pipWin.document.getElementById('note') as HTMLTextAreaElement;
        const typeEl = pipWin.document.getElementById('type') as HTMLSelectElement;
        const nbEl = pipWin.document.getElementById('notebook') as HTMLSelectElement;
        const msgEl = pipWin.document.getElementById('msg');
        const enVal = enEl.value.trim();
        if (!enVal) {
          if (msgEl) msgEl.textContent = '请先输入英文内容';
          return;
        }
        const selectedNbId = nbEl?.value || '';
        const nbName = selectedNbId
          ? nbEl.options[nbEl.selectedIndex]?.text || ''
          : '今日日期目录';
        createNoteRef.current?.({
          english: enVal,
          type: typeEl.value as NoteType,
          manualTranslation: zhEl.value.trim(),
          note: noteEl.value.trim(),
          notebookIds: selectedNbId ? [selectedNbId] : [],
        });
        enEl.value = '';
        zhEl.value = '';
        noteEl.value = '';
        if (msgEl) msgEl.textContent = `已保存至「${nbName}」：${enVal}`;
      });

      pipWin.addEventListener('pagehide', () => {
        setPipOpen(false);
        pipRef.current = null;
      });
    } catch {
      showToast('未能打开置顶小窗，可使用 PowerToys (Win+Ctrl+T) 置顶本窗口');
    }
  };

  const navTitle =
    navFilter.kind === 'all'
      ? '全部笔记'
      : navFilter.kind === 'date'
      ? `${navFilter.value}`
      : data.notebooks.find((b) => b.id === navFilter.value)?.name || '笔记本';

  // 共享的「添加笔记本 / 子笔记本」小表单
  const renderAddNotebook = (parentId: string | null = null) =>
    addingNb && addingParentId === parentId ? (
      <div className="flex items-center gap-1 mt-1.5 px-1">
        <input
          autoFocus
          value={newNbName}
          onChange={(e) => setNewNbName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleCreateNotebook();
            if (e.key === 'Escape') {
              setAddingNb(false);
              setAddingParentId(null);
            }
          }}
          placeholder={parentId ? '子笔记本名称' : '笔记本名称'}
          className="flex-1 min-w-0 px-2 py-1 text-xs rounded-lg border border-[#DEC9A0] bg-[#FFFFFF] focus:outline-none"
        />
        <button
          onClick={handleCreateNotebook}
          className="px-2 py-1 text-xs rounded-lg bg-[#B88A44] text-white shrink-0"
        >
          确定
        </button>
      </div>
    ) : null;

  // PC 端递归多级笔记本树
  const renderNotebookTreePC = (parentId: string | null, depth: number): React.ReactNode => {
    const kids = getChildNotebooks(data.notebooks, parentId);
    return kids.map((nb) => {
      const subKids = getChildNotebooks(data.notebooks, nb.id);
      const hasSub = subKids.length > 0;
      const expanded = !!expandedNbIds[nb.id];
      const idSet = new Set(getDescendantNotebookIds(data.notebooks, nb.id));
      const count = activeNotes.filter((n) => n.notebookIds.some((id) => idSet.has(id))).length;
      const active =
        pcMode === 'notes' && navFilter.kind === 'notebook' && navFilter.value === nb.id;

      return (
        <div key={nb.id}>
          <div
            style={{ paddingLeft: `${8 + depth * 14}px` }}
            className={`group flex items-center justify-between pr-2 py-1.5 rounded-lg text-xs transition ${
              active
                ? 'bg-[#FFFFFF] text-[#2E2B26] font-medium shadow-xs'
                : 'text-[#665F54] hover:bg-[#ECE6D9]'
            }`}
          >
            <div className="flex items-center gap-1 min-w-0 flex-1">
              <button
                onClick={() => (hasSub ? toggleExpandNb(nb.id) : undefined)}
                className={`p-0.5 rounded text-[#9C9486] shrink-0 ${
                  hasSub ? 'hover:bg-[#E5DEC9]' : 'opacity-0 pointer-events-none'
                }`}
                title={expanded ? '折叠' : '展开'}
              >
                {expanded ? (
                  <ChevronDown className="w-3 h-3" />
                ) : (
                  <ChevronRight className="w-3 h-3" />
                )}
              </button>
              <button
                onClick={() => {
                  setPcMode('notes');
                  setNavFilter({ kind: 'notebook', value: nb.id });
                }}
                className="flex-1 text-left truncate"
              >
                {nb.name}
              </button>
            </div>
            <span className="text-[10px] text-[#9C9486] ml-1 group-hover:hidden">
              {count}
            </span>
            <div className="hidden group-hover:inline-flex items-center gap-0.5 shrink-0">
              <button
                onClick={() => {
                  setExpandedNbIds((prev) => ({ ...prev, [nb.id]: true }));
                  setAddingParentId(nb.id);
                  setAddingNb(true);
                  setNewNbName('');
                }}
                className="p-0.5 text-[#7A7368] hover:text-[#8E672B]"
                title="新建子笔记本"
              >
                <FolderPlus className="w-3 h-3" />
              </button>
              <button
                onClick={() => handleDeleteNotebook(nb.id, nb.name)}
                className="p-0.5 text-[#9C9486] hover:text-[#B35C44]"
                title="删除笔记本"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
          {renderAddNotebook(nb.id)}
          {hasSub && expanded && renderNotebookTreePC(nb.id, depth + 1)}
        </div>
      );
    });
  };

  // 渲染笔记卡片列表
  const renderNoteCard = (n: NoteItem, active: boolean, onClick: () => void) => (
    <button
      key={n.id}
      onClick={onClick}
      className={`w-full text-left rounded-xl p-3 border transition ${
        active
          ? 'bg-[#FFFFFF] border-[#DEC9A0] shadow-[0_2px_10px_rgba(184,138,68,0.08)]'
          : 'bg-[#FFFFFF]/80 border-[#EAE5DA] hover:border-[#D6CCBA]'
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-1">
        <span className="px-1.5 py-0.5 rounded bg-[#F2EDE3] text-[10px] text-[#7A7368] shrink-0">
          {NOTE_TYPE_LABELS[n.type]}
        </span>
        <span className="text-[10px] text-[#9C9486]">{n.date}</span>
      </div>
      <div className="text-sm font-semibold text-[#2E2B26] line-clamp-2 break-words">
        {n.english || '（未填写英文）'}
      </div>
      <div className="text-xs text-[#7A7368] line-clamp-2 mt-1 leading-relaxed">
        {n.manualTranslation && (
          <span className="text-[#2E2B26]/85">{n.manualTranslation}</span>
        )}
        {n.manualTranslation && n.aiTranslation && <span className="mx-1 text-[#C5BFAF]">|</span>}
        {n.aiTranslation && <span>{n.aiTranslation.replace(/\n/g, ' ')}</span>}
        {!n.manualTranslation && !n.aiTranslation && (
          <span className="text-[#B5AEA1]">暂无翻译</span>
        )}
      </div>
    </button>
  );

  return (
    <div
      className="h-full w-full flex flex-col bg-[#FAF8F3] text-[#2E2B26] overflow-hidden"
      style={{ opacity }}
    >
      {/* ==================== PC 端三栏工作台 (>= 768px) ==================== */}
      <div className="hidden md:flex flex-1 min-h-0">
        {/* 左栏：导航与分类 */}
        <aside className="w-60 shrink-0 border-r border-[#EAE5DA] bg-[#F5F1E8] flex flex-col min-h-0">
          <div className="px-4 py-4 border-b border-[#EAE5DA] flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#2E2B26] truncate">
                ✦ 提瓦特英语手账
              </div>
              <div className="text-[11px] text-[#7A7368]">原神英语学习笔记</div>
            </div>
            <button
              onClick={() => setShowSettings(true)}
              className="p-1.5 rounded-lg text-[#7A7368] hover:bg-[#EAE3D5] hover:text-[#2E2B26] transition"
              title="同步、AI 与设置"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {/* 主功能快捷入口 */}
          <div className="p-3 space-y-1 border-b border-[#EAE5DA]">
            <button
              onClick={() => {
                setPcMode('notes');
                setNavFilter({ kind: 'all' });
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                pcMode === 'notes' && navFilter.kind === 'all'
                  ? 'bg-[#FFFFFF] text-[#2E2B26] shadow-xs'
                  : 'text-[#665F54] hover:bg-[#ECE6D9]'
              }`}
            >
              <span className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-[#B88A44]" />
                全部笔记
              </span>
              <span className="text-[11px] text-[#9C9486]">{activeNotes.length}</span>
            </button>

            <button
              onClick={() => setPcMode('study')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${
                pcMode === 'study'
                  ? 'bg-[#F5ECD9] text-[#7A5720]'
                  : 'text-[#665F54] hover:bg-[#ECE6D9]'
              }`}
            >
              <span className="flex items-center gap-2">
                <BookMarked className="w-3.5 h-3.5 text-[#B88A44]" />
                每日记忆背诵
              </span>
            </button>

            <button
              onClick={() => setShowImport(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#7A5720] bg-[#EFE5CE]/70 hover:bg-[#EFE5CE] transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              豆包模板 & 批量导入
            </button>
          </div>

          {/* 分类滚动区：日期目录 + 自定义笔记本 */}
          <div className="flex-1 overflow-y-auto p-3 space-y-5">
            {/* 默认按日期分类 */}
            <div className="space-y-1">
              <div className="px-2 text-[11px] font-semibold text-[#9C9486] flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                按日期归档（默认）
              </div>
              {allDates.map((d) => {
                const count = activeNotes.filter((n) => n.date === d).length;
                const active = pcMode === 'notes' && navFilter.kind === 'date' && navFilter.value === d;
                return (
                  <button
                    key={d}
                    onClick={() => {
                      setPcMode('notes');
                      setNavFilter({ kind: 'date', value: d });
                    }}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition ${
                      active
                        ? 'bg-[#FFFFFF] text-[#2E2B26] font-medium shadow-xs'
                        : 'text-[#665F54] hover:bg-[#ECE6D9]'
                    }`}
                  >
                    <span>{d === getTodayStr() ? `${d}（今天）` : d}</span>
                    <span className="text-[10px] text-[#9C9486]">{count}</span>
                  </button>
                );
              })}
            </div>

            {/* 自定义笔记本（支持多级嵌套） */}
            <div className="space-y-1">
              <div className="px-2 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#9C9486] flex items-center gap-1">
                  <BookOpen className="w-3 h-3" />
                  自定义笔记本
                </span>
                <button
                  onClick={() => {
                    setAddingParentId(null);
                    setAddingNb((v) => !v);
                    setNewNbName('');
                  }}
                  className="p-0.5 rounded hover:bg-[#E5DEC9] text-[#7A7368]"
                  title="新建根笔记本"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                </button>
              </div>
              {renderAddNotebook(null)}
              {renderNotebookTreePC(null, 0)}
            </div>
          </div>

          {/* 底部资源快捷入口 + 置顶控制 */}
          <div className="p-3 border-t border-[#EAE5DA] space-y-2.5 bg-[#F2EDE3]/70">
            <div className="flex items-center justify-between gap-2">
              <button
                onClick={handleToggleAlwaysOnTopPip}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                  pipOpen
                    ? 'bg-[#B88A44] border-[#B88A44] text-white'
                    : 'bg-[#FFFFFF] border-[#EAE5DA] text-[#2E2B26] hover:border-[#DEC9A0]'
                }`}
                title="打开始终置顶在游戏上方的迷你速记窗口"
              >
                <Pin className="w-3.5 h-3.5" />
                {pipOpen ? '关闭置顶小窗' : '置顶小窗'}
              </button>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[#7A7368] px-1">
              <span className="shrink-0">透明度</span>
              <input
                type="range"
                min={0.65}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="flex-1 accent-[#B88A44] h-1"
              />
              <span className="w-7 text-right">{Math.round(opacity * 100)}%</span>
            </div>
            <a
              href="https://genshin.klusure.com/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between text-[11px] text-[#7A7368] hover:text-[#8E672B] px-1 pt-1 transition"
            >
              <span>genshin.klusure.com</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </aside>

        {/* 中栏 + 右栏 */}
        {pcMode === 'study' ? (
          <main className="flex-1 min-w-0">
            <StudyView
              notes={data.notes}
              notebooks={data.notebooks}
              dates={allDates}
              settings={data.studySettings}
              aiConfig={aiConfig}
              onUpdateSettings={(s) =>
                setData((prev) => ({ ...prev, studySettings: s, updatedAt: new Date().toISOString() }))
              }
              onRecordResult={handleRecordStudy}
              onUpdateNote={handleUpdateNote}
              onDeleteNote={handleDeleteNote}
              onToast={showToast}
            />
          </main>
        ) : (
          <>
            {/* 中栏：列表 */}
            <section className="w-72 lg:w-80 shrink-0 border-r border-[#EAE5DA] bg-[#FAF8F3] flex flex-col min-h-0">
              <div className="p-3 border-b border-[#EAE5DA] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-semibold text-[#2E2B26] truncate">{navTitle}</h2>
                  <button
                    onClick={() => handleCreateNote()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#B88A44] text-white hover:bg-[#A17738] transition shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    新建
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9C9486] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="搜索英文、翻译或备注..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FFFFFF] text-xs focus:outline-none focus:border-[#B88A44]"
                  />
                </div>

                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  <button
                    onClick={() => setTypeFilter('all')}
                    className={`px-2 py-0.5 rounded-full text-[11px] shrink-0 transition ${
                      typeFilter === 'all'
                        ? 'bg-[#2E2B26] text-white'
                        : 'bg-[#F2EDE3] text-[#7A7368] hover:text-[#2E2B26]'
                    }`}
                  >
                    全部
                  </button>
                  {NOTE_TYPE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setTypeFilter(opt.value)}
                      className={`px-2 py-0.5 rounded-full text-[11px] shrink-0 transition ${
                        typeFilter === opt.value
                          ? 'bg-[#2E2B26] text-white'
                          : 'bg-[#F2EDE3] text-[#7A7368] hover:text-[#2E2B26]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-2">
                {filteredNotes.map((n) =>
                  renderNoteCard(n, n.id === selectedNoteId, () => setSelectedNoteId(n.id))
                )}
                {filteredNotes.length === 0 && (
                  <div className="text-center py-12 text-xs text-[#9C9486] space-y-2">
                    <p>这里还没有笔记</p>
                    <button
                      onClick={() => handleCreateNote()}
                      className="text-[#8E672B] hover:underline"
                    >
                      + 新建一条笔记
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* 右栏：详情编辑 */}
            <main className="flex-1 min-w-0">
              {selectedNote ? (
                <NoteDetail
                  note={selectedNote}
                  notebooks={data.notebooks}
                  aiConfig={aiConfig}
                  onChange={handleUpdateNote}
                  onDelete={handleDeleteNote}
                  onOpenSettings={() => setShowSettings(true)}
                  onToast={showToast}
                />
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#9C9486] space-y-3">
                  <div className="text-3xl text-[#DEC9A0]">✦</div>
                  <p className="text-sm">选择左侧一条笔记，或点击「新建」开始记录</p>
                  <button
                    onClick={() => setShowImport(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs bg-[#F5ECD9] text-[#8E672B] hover:bg-[#EDE0C4] transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    用豆包模板批量导入
                  </button>
                </div>
              )}
            </main>
          </>
        )}
      </div>

      {/* ==================== 手机端独立交互布局 (< 768px) ==================== */}
      <div className="flex md:hidden flex-col h-full">
        {mobileShowDetail && selectedNote ? (
          <NoteDetail
            note={selectedNote}
            notebooks={data.notebooks}
            aiConfig={aiConfig}
            onChange={handleUpdateNote}
            onDelete={handleDeleteNote}
            onBack={() => setMobileShowDetail(false)}
            onOpenSettings={() => setShowSettings(true)}
            onToast={showToast}
          />
        ) : (
          <>
            <div className="flex-1 min-h-0 overflow-hidden">
              {mobileTab === 'dates' && (
                <div className="h-full flex flex-col bg-[#FAF8F3]">
                  <header className="px-4 py-3 border-b border-[#EAE5DA] bg-[#FAF8F3] flex items-center justify-between">
                    <h1 className="text-base font-semibold text-[#2E2B26]">✦ 提瓦特手账</h1>
                    <button
                      onClick={() => setShowImport(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[#F5ECD9] text-[#8E672B]"
                    >
                      <Sparkles className="w-3 h-3" />
                      导入
                    </button>
                  </header>
                  <div className="px-4 pt-3 space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[#9C9486] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="搜索单词、短语或翻译..."
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] text-xs focus:outline-none focus:border-[#B88A44]"
                      />
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 pb-20">
                    {allDates.map((d) => {
                      const q = searchQuery.trim().toLowerCase();
                      const dayNotes = activeNotes.filter((n) => {
                        if (n.date !== d) return false;
                        if (!q) return true;
                        return `${n.english} ${n.manualTranslation} ${n.aiTranslation}`
                          .toLowerCase()
                          .includes(q);
                      });
                      if (dayNotes.length === 0 && q) return null;
                      return (
                        <div key={d} className="space-y-2">
                          <div className="flex items-center justify-between px-1">
                            <span className="text-xs font-semibold text-[#7A7368]">
                              {d === getTodayStr() ? `${d} · 今天` : d}
                            </span>
                            <span className="text-[11px] text-[#9C9486]">{dayNotes.length} 条</span>
                          </div>
                          {dayNotes.length === 0 ? (
                            <div className="text-xs text-[#B5AEA1] px-2 py-2">今天还没有记录</div>
                          ) : (
                            <div className="space-y-2">
                              {dayNotes.map((n) =>
                                renderNoteCard(n, false, () => {
                                  setSelectedNoteId(n.id);
                                  setMobileShowDetail(true);
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {mobileTab === 'notebooks' && (
                <div className="h-full flex flex-col bg-[#FAF8F3]">
                  <header className="px-4 py-3 border-b border-[#EAE5DA] flex items-center justify-between">
                    <h1 className="text-base font-semibold text-[#2E2B26]">我的笔记本（多级）</h1>
                    <button
                      onClick={() => {
                        setAddingParentId(null);
                        setAddingNb((v) => !v);
                        setNewNbName('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] bg-[#F5ECD9] text-[#8E672B]"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      新建
                    </button>
                  </header>
                  <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 pb-20">
                    {renderAddNotebook(null)}
                    {(() => {
                      const renderMobileNode = (parentId: string | null, depth: number): React.ReactNode =>
                        getChildNotebooks(data.notebooks, parentId).map((nb) => {
                          const directNotes = activeNotes.filter((n) => n.notebookIds.includes(nb.id));
                          const idSet = new Set(getDescendantNotebookIds(data.notebooks, nb.id));
                          const totalCount = activeNotes.filter((n) =>
                            n.notebookIds.some((id) => idSet.has(id))
                          ).length;
                          const hasSub = getChildNotebooks(data.notebooks, nb.id).length > 0;
                          const expanded = !!expandedNbIds[nb.id];

                          return (
                            <div
                              key={nb.id}
                              style={{ marginLeft: `${depth * 14}px` }}
                              className="space-y-2"
                            >
                              <div className="rounded-2xl border border-[#EAE5DA] bg-[#FFFFFF] p-3.5 space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <button
                                    onClick={() => toggleExpandNb(nb.id)}
                                    className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                                  >
                                    {hasSub ? (
                                      expanded ? (
                                        <ChevronDown className="w-4 h-4 text-[#9C9486] shrink-0" />
                                      ) : (
                                        <ChevronRight className="w-4 h-4 text-[#9C9486] shrink-0" />
                                      )
                                    ) : (
                                      <BookOpen className="w-3.5 h-3.5 text-[#B88A44] shrink-0" />
                                    )}
                                    <span className="text-sm font-semibold text-[#2E2B26] truncate">
                                      {nb.name}
                                    </span>
                                  </button>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-[11px] text-[#9C9486]">{totalCount} 条</span>
                                    <button
                                      onClick={() => {
                                        setExpandedNbIds((prev) => ({ ...prev, [nb.id]: true }));
                                        setAddingParentId(nb.id);
                                        setAddingNb(true);
                                        setNewNbName('');
                                      }}
                                      className="p-1 rounded-lg text-[#8E672B] bg-[#F5ECD9]/60"
                                      title="新建子文件夹"
                                    >
                                      <FolderPlus className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                                {directNotes.length > 0 && (
                                  <div className="space-y-1 border-t border-[#F2EDE3] pt-2">
                                    {directNotes.slice(0, 3).map((n) => (
                                      <button
                                        key={n.id}
                                        onClick={() => {
                                          setSelectedNoteId(n.id);
                                          setMobileShowDetail(true);
                                        }}
                                        className="w-full text-left flex items-center justify-between text-xs py-1 text-[#665F54]"
                                      >
                                        <span className="truncate font-medium text-[#2E2B26]">
                                          {n.english}
                                        </span>
                                        <span className="text-[11px] text-[#9C9486] ml-2 shrink-0">
                                          {NOTE_TYPE_LABELS[n.type]}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                              {renderAddNotebook(nb.id)}
                              {hasSub && expanded && renderMobileNode(nb.id, depth + 1)}
                            </div>
                          );
                        });
                      return renderMobileNode(null, 0);
                    })()}
                  </div>
                </div>
              )}

              {mobileTab === 'study' && (
                <StudyView
                  notes={data.notes}
                  notebooks={data.notebooks}
                  dates={allDates}
                  settings={data.studySettings}
                  aiConfig={aiConfig}
                  onUpdateSettings={(s) =>
                    setData((prev) => ({
                      ...prev,
                      studySettings: s,
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                  onRecordResult={handleRecordStudy}
                  onUpdateNote={handleUpdateNote}
                  onDeleteNote={handleDeleteNote}
                  onToast={showToast}
                />
              )}

              {mobileTab === 'me' && (
                <div className="h-full overflow-y-auto bg-[#FAF8F3] px-4 py-5 space-y-4 pb-20">
                  <h1 className="text-base font-semibold text-[#2E2B26]">同步与设置</h1>
                  <button
                    onClick={() => setShowSettings(true)}
                    className="w-full text-left rounded-2xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-1"
                  >
                    <div className="text-sm font-semibold text-[#2E2B26]">
                      导入/导出同步 & AI 接口配置
                    </div>
                    <div className="text-xs text-[#7A7368]">
                      从电脑接收 JSON 备份合并，或配置一键 AI 翻译密钥
                    </div>
                  </button>
                  <button
                    onClick={() => setShowImport(true)}
                    className="w-full text-left rounded-2xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-1"
                  >
                    <div className="text-sm font-semibold text-[#2E2B26]">豆包模板复制 & 粘贴导入</div>
                    <div className="text-xs text-[#7A7368]">把豆包整理的 JSON 批量导入今日目录</div>
                  </button>
                  <div className="rounded-2xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-2">
                    <div className="text-xs font-semibold text-[#7A7368]">官方中英文参考资源</div>
                    {OFFICIAL_RESOURCES.map((res) => (
                      <a
                        key={res.url}
                        href={res.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between py-1.5 text-xs text-[#2E2B26] border-b last:border-b-0 border-[#F2EDE3]"
                      >
                        <span>{res.name}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-[#B88A44]" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 手机端右下角新建悬浮按钮 */}
            {mobileTab !== 'study' && (
              <button
                onClick={() => handleCreateNote()}
                className="fixed right-5 bottom-20 z-20 w-12 h-12 rounded-full bg-[#B88A44] text-white shadow-lg flex items-center justify-center active:scale-95 transition"
                title="快速新建笔记"
              >
                <Plus className="w-6 h-6" />
              </button>
            )}

            {/* 手机端底部导航 */}
            <nav className="border-t border-[#EAE5DA] bg-[#FFFFFF]/95 backdrop-blur grid grid-cols-4 pb-safe shrink-0">
              {(
                [
                  { id: 'dates', label: '日期', icon: Calendar },
                  { id: 'notebooks', label: '笔记本', icon: BookOpen },
                  { id: 'study', label: '背诵', icon: BookMarked },
                  { id: 'me', label: '我的', icon: User },
                ] as { id: MobileTab; label: string; icon: React.ComponentType<any> }[]
              ).map((t) => {
                const Icon = t.icon;
                const active = mobileTab === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => setMobileTab(t.id)}
                    className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] transition ${
                      active ? 'text-[#8E672B] font-medium' : 'text-[#9C9486]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </nav>
          </>
        )}
      </div>

      {/* 弹窗 */}
      {showImport && (
        <ImportModal
          notebooks={data.notebooks}
          onClose={() => setShowImport(false)}
          onImport={handleImportBatch}
          onToast={showToast}
        />
      )}
      {showSettings && (
        <SettingsModal
          data={data}
          aiConfig={aiConfig}
          onSaveAIConfig={handleSaveAI}
          onImportJson={handleImportJsonFile}
          onClose={() => setShowSettings(false)}
          onToast={showToast}
        />
      )}

      {/* 轻提示 Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-full bg-[#2E2B26] text-[#FAF8F3] text-xs shadow-lg max-w-[90vw] text-center">
          {toast}
        </div>
      )}
    </div>
  );
}
