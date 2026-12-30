# AI_GUIDE.md — 提瓦特英语手账（Genshin Lexicon）交接与跨机运行说明

> 本文档面向接手本项目的 AI 编程助手与开发者。阅读本文档即可在新电脑上快速恢复环境、运行、修改、打包并发布 **提瓦特英语手账**（原神英语学习笔记工具）。

---

## 1. 项目概览

- **项目名称**：提瓦特英语手账（`genshin-lexicon`）
- **GitHub 仓库**：`https://github.com/gug8gvguf/genshin-lexicon`
- **默认分支**：`main`
- **目标用户与平台**：个人自用。Windows 11 桌面端（搭配《原神》英文文本模式与豆包语音/屏幕共享）+ Android 手机端（APK / PWA）。
- **核心约束**：**不搭建后端服务器**；乳白色极简纸感主题（主背景 `#FAF8F3`）；PC 与手机两套独立响应式布局。
- **官方/参考资源**：`https://genshin.klusure.com/`（非官方多语言剧情阅读器）、`https://ys.mihoyo.com/`、`https://genshin.hoyoverse.com/en/`。

---

## 2. 技术栈与关键版本要求

| 层级 | 技术 / 版本 | 备注 |
| :--- | :--- | :--- |
| 前端框架 | React 19 + TypeScript + Vite 6 + Tailwind CSS v4 | `vite.config.ts` 已设置 `base: './'` |
| 图标库 | `lucide-react` | - |
| Android 壳 | Capacitor **v9** (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli` `^9.2.1`) | 包名 `com.teyvat.lexicon`，应用名「提瓦特英语手账」 |
| **Node.js** | **`>= 24.0.0`**（强约束） | Capacitor CLI 9 强制要求 Node.js >= 24 |
| **Java / JDK** | **Java 21**（强约束，仅编译 Android APK 时需要） | `android/app/capacitor.build.gradle` 使用 `JavaVersion.VERSION_21` |
| CI/CD | GitHub Actions (`.github/workflows/build-android.yml`) | 推送 `v*` 标签自动打包并发布 GitHub Release |

---

## 3. 新电脑快速启动（Windows 11）

> **PowerShell 注意**：Windows 默认执行策略可能阻止 `npm.ps1` / `npx.ps1`。在 PowerShell 中请始终使用 **`npm.cmd`** 和 **`npx.cmd`**。

```powershell
# 1. 克隆仓库
git clone https://github.com/gug8gvguf/genshin-lexicon.git
cd genshin-lexicon

# 2. 安装依赖
npm.cmd install

# 3. 本地开发运行（或直接双击根目录「一键启动.bat」）
npm.cmd run dev

# 4. 类型检查 + 生产构建验证
npm.cmd run build
```

- **PC 桌面端访问**：`http://localhost:5173`（用 Edge/Chrome 可点击地址栏右侧「安装为应用」作为独立窗口）。
- **Android 同局域网预览**：打开终端输出的 `Network:` 地址（`http://<局域网IP>:5173`）。
- **置顶悬浮小窗**：PC 端左下角「置顶小窗」依赖 Chromium 的 `documentPictureInPicture` API；游戏需设为「无边框窗口化」才能正常置顶覆盖。

---

## 4. 目录结构与文件职责

```text
genshin-lexicon/
├── .github/workflows/build-android.yml  # GitHub Actions 云端打包 APK & 自动发布 Release
├── android/                             # Capacitor 9 生成的原生 Android 工程（勿手动改生成文件）
├── public/
│   ├── icon.svg                         # 应用图标
│   └── manifest.webmanifest             # PWA 配置
├── src/
│   ├── main.tsx                         # React 入口
│   ├── index.css                        # Tailwind v4 引入与乳白色主题 tokens
│   ├── types.ts                         # 全部 TS 类型定义、枚举常量与官方资源链接
│   ├── data/seed.ts                     # 首次启动默认示例数据与日期工具 getTodayStr()
│   ├── utils/
│   │   ├── storage.ts                   # localStorage 持久化、JSON/MD 导出、冲突合并导入
│   │   ├── ai.ts                        # 豆包 JSON 整理模板、剪贴板容错解析、OpenAI 兼容 AI 翻译调用
│   │   └── notebooks.ts                 # 多级嵌套笔记本树形工具（子孙ID、扁平路径、子节点）
│   ├── components/
│   │   ├── NoteDetail.tsx               # 笔记详情/编辑区、双轨翻译、例句管理、一键 AI 翻译
│   │   ├── ImportModal.tsx              # 豆包模板复制与 JSON 批量解析预览导入弹窗
│   │   ├── StudyView.tsx                # 背诵设置、纯英文提示、跳转详情页、今日完成小结
│   │   └── SettingsModal.tsx            # 无服务器导入/导出同步、AI API Key 配置、资源入口
│   └── App.tsx                          # 主框架：PC 三栏工作台 + 手机 4-Tab 独立布局 + 置顶小窗
├── capacitor.config.ts                  # Capacitor 配置（webDir: 'dist'）
├── vite.config.ts                       # Vite 配置（base: './', server.host: true）
├── 一键启动.bat                          # Windows 双击启动并自动打开浏览器
└── 打包Android安装包.bat                 # 本地有 JDK 21 + Android SDK 时的打包脚本
```

---

## 5. 核心业务规则（修改代码时不可破坏）

1. **双轨翻译规则（最重要）**：
   - `manualTranslation`（我的手动翻译）与 `aiTranslation`（AI 规则翻译）必须**严格分离**。
   - 调用 AI 翻译或导入合并时，**绝不可覆盖或清空非空的 `manualTranslation`**。
   - AI 翻译 Prompt 内置规则：涉及《原神》专有名词必须与官方简体中文译名一致；`word` 释义全面、`phrase/sentence` 准确自然、`grammar` 简析结构。
2. **例句显示规则**：
   - `word` / `phrase` / `grammar` 显示例句栏，支持多条例句。
   - `sentence` 类型默认**隐藏**例句栏。
3. **日期与多级笔记本关系**：
   - 每条笔记默认有 `date`（`YYYY-MM-DD`）归入默认日期目录。
   - `notebooks` 通过 `parentId?: string | null` 支持无限层级嵌套。
   - 一条笔记可通过 `notebookIds: string[]` 关联 0 个或多个笔记本，**与日期目录共享同一条数据，不产生副本**。
   - 点击/背诵父笔记本时，必须通过 `getDescendantNotebookIds()` **自动聚合所有子孙笔记本**下的笔记。
   - 删除笔记本时仅解除关联（级联删除子笔记本节点），**不得删除笔记本体**。
4. **背诵闭环规则**：
   - 第一屏**仅展示英文原文与类型角标**，隐藏翻译与例句。
   - 无论用户点击「认识」还是「不认识」，**都必须跳转至该条笔记的完整详情页**（核对并支持就地编辑），再点「继续下一条」。
   - 学习计划中的「包含类型（单词/短语/语法/句子）」必须常驻可多选；全取消时返回 0 条（不得回退为全部笔记）。
5. **置顶速记小窗规则**：
   - 使用 `documentPictureInPicture` 弹出独立窗口。
   - 小窗必须包含「保存到目录（自建笔记本）」下拉选择框（列出多级完整路径），并通过 `createNoteRef.current` 调用最新回调，避免 React 闭包旧状态。
6. **数据与密钥安全**：
   - 笔记数据存于 `localStorage` key：`genshin_lexicon_data_v1`。
   - AI 配置（含 API Key）独立存于 `localStorage` key：`genshin_lexicon_ai_config_v1`。
   - 导出 `.json` 备份时**严禁包含 `apiKey`**。
   - 导入合并 `.json` 时按 `id` + `updatedAt` 保留较新版本，并保护非空手动翻译。
   - 删除笔记使用软删除字段 `deletedAt`。

---

## 6. Android 云端打包与发布 Release（无需安装 Android Studio）

本仓库已配置 GitHub Actions，**无需在本地安装 JDK 或 Android Studio**。

- **触发普通 APK 构建**（产物在 Actions → Artifacts 下载 `teyvat-english-notes-apk`）：
  ```powershell
  git add .
  git commit -m "feat: 描述你的修改"
  git push origin main
  ```
- **发布正式 GitHub Release**（APK 自动命名为 `teyvat-english-notes.apk` 并挂载到 Releases 页面）：
  ```powershell
  git tag v1.0.1
  git push origin v1.0.1
  ```
  查看地址：`https://github.com/gug8gvguf/genshin-lexicon/releases`

---

## 7. 已知踩坑与排查指南

1. **`The Capacitor CLI requires NodeJS >=24.0.0`**：确保 CI 或本地 Node.js 版本 >= 24。
2. **Gradle 编译报 Java 版本不匹配**：Capacitor 9 要求 Java 21（工作流中已使用 `actions/setup-java@v5` + `java-version: '21'`）。
3. **PowerShell 报 `无法加载文件 npm.ps1，因为在此系统上禁止运行脚本`**：改用 `npm.cmd` 和 `npx.cmd`。
4. **Windows 双击 `一键启动.bat` 没打开网页**：检查是否安装了 Node.js >= 24；首次运行会自动 `npm.cmd install`。
5. **Android APK 更新后数据保留**：只要 `appId` 保持 `com.teyvat.lexicon` 不变，覆盖安装新 APK 即可。换手机或重装前请先在「我的 → 同步与设置」导出 JSON 备份。
6. **在另一台电脑同步笔记**：在旧电脑导出 `.json` → 通过微信文件传输助手/QQ 传到新电脑或 Android 手机 → 点击「导入合并 JSON」即可。

---

## 8. 后续可选迭代方向（供用户需要时参考）

- V1.5：同步盘目录直连（OneDrive / 坚果云 / Syncthing）或局域网扫码秒传；记忆曲线/间隔重复排序。
- V1.5：批量勾选多条笔记「一键补全 AI 翻译」。
- V2.0：屏幕区域手动截图 OCR（调用 Windows 原生 `Windows.Media.Ocr`）；使用 Tauri 2 打包原生 Windows `.exe`。
