import React, { useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  KeyRound,
  Pin,
  Upload,
  X,
} from 'lucide-react';
import { AIConfig, AppData, OFFICIAL_RESOURCES } from '../types';
import { exportDataAsJson, exportDataAsMarkdown } from '../utils/storage';

interface SettingsModalProps {
  data: AppData;
  aiConfig: AIConfig;
  onSaveAIConfig: (cfg: AIConfig) => void;
  onImportJson: (incoming: Partial<AppData>) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  data,
  aiConfig,
  onSaveAIConfig,
  onImportJson,
  onClose,
  onToast,
}) => {
  const [draftAI, setDraftAI] = useState<AIConfig>(aiConfig);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<AppData>;
      onImportJson(parsed);
    } catch {
      onToast('导入失败：请选择本工具导出的 .json 备份文件');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg max-h-[90vh] flex flex-col rounded-2xl bg-[#FAF8F3] border border-[#EAE5DA] shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EAE5DA]">
          <h2 className="text-sm font-semibold text-[#2E2B26]">同步、AI 连接与参考资源</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-[#F2EDE3] text-[#7A7368]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 无服务器同步 */}
          <div className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#2E2B26]">双端无服务器同步（Android 友好）</h3>
            <p className="text-[11px] text-[#7A7368] leading-relaxed">
              无需搭建服务器。电脑端点击「导出 JSON」后通过微信文件传输助手/QQ 发到 Android 手机并保存文件；在手机端浏览器打开本应用（可点菜单「添加到主屏幕 / 安装应用」像 App 一样离线使用），再点「导入合并 JSON」选择该文件，即自动按时间合并去重（导出文件默认不包含你的 API Key）。
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  exportDataAsJson(data);
                  onToast('已导出 JSON 备份文件');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[#B88A44] text-white hover:bg-[#A17738] transition"
              >
                <Download className="w-3.5 h-3.5" />
                导出 JSON
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#EAE5DA] bg-[#FAF8F3] text-[#2E2B26] hover:bg-[#F2EDE3] transition"
              >
                <Upload className="w-3.5 h-3.5" />
                导入合并 JSON
              </button>
              <button
                onClick={() => {
                  exportDataAsMarkdown(data);
                  onToast('已导出 Markdown 文档');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[#EAE5DA] bg-[#FAF8F3] text-[#7A7368] hover:bg-[#F2EDE3] transition"
              >
                <FileText className="w-3.5 h-3.5" />
                导出 Markdown
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>

          {/* AI API 配置 */}
          <div className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-3">
            <h3 className="text-xs font-semibold text-[#2E2B26] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#B88A44]" />
              应用内一键 AI 翻译配置（API Key）
            </h3>
            <p className="text-[11px] text-[#7A7368] leading-relaxed">
              推荐填写豆包（火山方舟）或任何兼容 OpenAI 接口的 API Key 与模型 ID。配置后在任意笔记点「AI 翻译」即可严格按原神官方译名规则翻译，且永不覆盖手动翻译。密钥仅保存在当前设备本地。
            </p>
            <div className="space-y-2">
              <input
                value={draftAI.baseUrl}
                onChange={(e) => setDraftAI({ ...draftAI, baseUrl: e.target.value })}
                placeholder="接口地址，如 https://ark.cn-beijing.volces.com/api/v3"
                className="w-full px-3 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] text-xs focus:outline-none focus:border-[#B88A44]"
              />
              <input
                value={draftAI.model}
                onChange={(e) => setDraftAI({ ...draftAI, model: e.target.value })}
                placeholder="模型 ID / Endpoint ID"
                className="w-full px-3 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] text-xs focus:outline-none focus:border-[#B88A44]"
              />
              <input
                type="password"
                value={draftAI.apiKey}
                onChange={(e) => setDraftAI({ ...draftAI, apiKey: e.target.value })}
                placeholder="API Key"
                className="w-full px-3 py-1.5 rounded-lg border border-[#EAE5DA] bg-[#FAF8F3] text-xs focus:outline-none focus:border-[#B88A44]"
              />
            </div>
            <button
              onClick={() => {
                onSaveAIConfig(draftAI);
                onToast('AI 接口配置已保存至本地');
              }}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[#F5ECD9] text-[#8E672B] hover:bg-[#EDE0C4] transition"
            >
              保存 AI 配置
            </button>
          </div>

          {/* 置顶遮罩提示 */}
          <div className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-2">
            <h3 className="text-xs font-semibold text-[#2E2B26] flex items-center gap-1.5">
              <Pin className="w-3.5 h-3.5 text-[#B88A44]" />
              Windows 11 游戏置顶遮罩说明
            </h3>
            <p className="text-[11px] text-[#7A7368] leading-relaxed">
              1. 请将《原神》显示模式设置为「无边框窗口化」。<br />
              2. 点击右上角「置顶小窗」按钮（支持 Edge / Chrome 桌面版），即可弹出始终悬浮在游戏上方的迷你乳白速记窗；也可用 Windows PowerToys 快捷键 <code className="px-1 py-0.5 bg-[#F2EDE3] rounded">Win + Ctrl + T</code> 把任意窗口直接置顶并自由拖拽大小。
            </p>
          </div>

          {/* 官方与参考资源 */}
          <div className="rounded-xl border border-[#EAE5DA] bg-[#FFFFFF] p-4 space-y-2.5">
            <h3 className="text-xs font-semibold text-[#2E2B26]">官方中英文参考资源</h3>
            <div className="space-y-2">
              {OFFICIAL_RESOURCES.map((res) => (
                <a
                  key={res.url}
                  href={res.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#F2EDE3] bg-[#FAF8F3] hover:border-[#DEC9A0] transition"
                >
                  <div>
                    <div className="text-xs font-medium text-[#2E2B26]">{res.name}</div>
                    <div className="text-[11px] text-[#7A7368]">{res.desc}</div>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#B88A44] shrink-0" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
