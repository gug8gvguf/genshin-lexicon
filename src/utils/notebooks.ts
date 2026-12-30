import { Notebook } from '../types';

export interface FlatNotebookItem {
  notebook: Notebook;
  depth: number;
  pathLabel: string;
}

/**
 * 获取某笔记本自身及其所有子孙笔记本 ID（用于点击父文件夹时同时查看/背诵子文件夹内笔记）
 */
export function getDescendantNotebookIds(notebooks: Notebook[], rootId: string): string[] {
  const childrenMap = new Map<string, string[]>();
  for (const nb of notebooks) {
    const pid = nb.parentId || '';
    const list = childrenMap.get(pid) || [];
    list.push(nb.id);
    childrenMap.set(pid, list);
  }

  const result: string[] = [];
  const stack = [rootId];
  const visited = new Set<string>();
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    result.push(cur);
    const kids = childrenMap.get(cur) || [];
    for (const k of kids) stack.push(k);
  }
  return result;
}

/**
 * 生成带层级缩进与完整路径的扁平列表
 */
export function flattenNotebookTree(notebooks: Notebook[]): FlatNotebookItem[] {
  const byId = new Map<string, Notebook>(notebooks.map((n) => [n.id, n]));
  const childrenMap = new Map<string, Notebook[]>();

  for (const nb of notebooks) {
    const validParent = nb.parentId && byId.has(nb.parentId) ? nb.parentId : '';
    const list = childrenMap.get(validParent) || [];
    list.push(nb);
    childrenMap.set(validParent, list);
  }

  const result: FlatNotebookItem[] = [];
  const visit = (parentId: string, depth: number, prefix: string[]) => {
    const kids = childrenMap.get(parentId) || [];
    for (const kid of kids) {
      const nextPath = [...prefix, kid.name];
      result.push({
        notebook: kid,
        depth,
        pathLabel: nextPath.join(' / '),
      });
      visit(kid.id, depth + 1, nextPath);
    }
  };

  visit('', 0, []);
  return result;
}

/**
 * 获取某笔记本的直接子文件夹
 */
export function getChildNotebooks(notebooks: Notebook[], parentId: string | null): Notebook[] {
  const byId = new Map<string, Notebook>(notebooks.map((n) => [n.id, n]));
  return notebooks.filter((nb) => {
    const normalized = nb.parentId && byId.has(nb.parentId) ? nb.parentId : null;
    return normalized === parentId;
  });
}
