# 💰 Money Record 记账

一款纯本地的 PWA 记账应用，无需服务器、无需登录，数据完全存储在你的设备上。支持支出/收入记账、报销专区、多维度统计、图片附件、数据备份，可安装到手机主屏幕像原生 App 一样离线使用。

## ✨ 核心特性

- 📱 **PWA 离线应用** — 安装到手机主屏幕，断网也能用
- 🔒 **纯本地存储** — 数据存于 IndexedDB，不上云、不联网、不泄露隐私
- 🏠 **首页快捷记账** — 大数字键盘 + 分类网格，3 秒完成一笔
- 💼 **报销专区** — 独立追踪报销流程，支持上传发票/收据图片
- 📊 **多维度统计** — 饼图 / 折线图 / 柱状图 / 日历视图 / 明细列表
- 📤 **一键导出导入** — JSON 备份，方便迁移到电脑整理
- 🌙 **深色模式** — 跟随系统或手动切换
- 🎨 **自定义分类** — 默认 8 项支出 + 4 项收入，支持增删改排序

## 📱 安装到手机（PWA）

### 通过 GitHub Pages（推荐）

1. 将本仓库 Fork 或推送到你自己的 GitHub 仓库
2. 进入仓库 **Settings → Pages**
3. **Source** 选择 `Deploy from a branch`，分支选 `main`，目录选 `/ (root)`
4. 保存后等待 1~2 分钟，GitHub 会给你一个形如 `https://你的用户名.github.io/仓库名/` 的网址
5. 在手机上用 **Chrome 浏览器** 打开该网址
6. 点右上角 ⋮ 菜单 → **安装应用**（或"添加到主屏幕"）
7. 桌面出现「记账」图标，点开即为全屏独立应用

> ⚠️ vivo 自带浏览器不支持 PWA 安装横幅，请使用 Chrome 或 Edge。

### 离线使用说明

首次访问会自动注册 Service Worker 并缓存全部资源，之后即使断网也能正常记账。所有数据存储在本地 IndexedDB 中。

## 📖 功能说明

### 1. 记账（首页）

- **大数字键盘**输入金额，方便单手操作
- **分类网格**点选，4 列展示，长按可快速选最近用过的分类
- **高级选项**（可折叠）：
  - 备注（如"和同学聚餐"）
  - 日期选择（可记昨天/前天的账）
- **收入切换**：右下角浮动按钮一键切换到收入记账
- **今日记录**：首页底部显示当日所有账目

### 2. 统计

四个视图自由切换：

| 视图 | 说明 |
|------|------|
| 📊 图表 | 分类占比饼图、每日趋势折线图、近 6 月对比柱状图 |
| 📅 日历 | 月历视图，每天显示支出总额，颜色深浅反映花费多少 |
| 📋 明细 | 按日期倒序列出所有账目，支持点击修改/删除 |
| 🔍 汇总 | 月度/年度收支汇总 |

### 3. 报销专区

独立于支出统计，专门追踪可报销费用（学校/单位出差、采购等）。

- **三状态流转**：待报销 → 已提交 → 已到账
- **顶部汇总卡片**：三类金额一目了然，点击可筛选
- **图片附件**：
  - 支持上传多张发票/收据照片
  - 自动压缩（最大宽度 1280，JPEG 质量 0.8）减少存储占用
  - 全屏查看器支持左右滑动切换
  - 完全本地存储，不上传任何服务器
- **快速类别**：交通费 / 住宿费 / 餐饮费 / 办公用品 / 会议费 / 材料费 / 打印费 / 快递费 / 其他

### 4. 设置

四个标签页：

- **分类**：管理支出/收入分类（新增、编辑、停用、排序、自定义图标和颜色）
- **预算**：按月设置支出预算，首页实时显示预算进度条
- **数据**：
  - 导出 JSON 备份（包含图片附件，Base64 编码）
  - 导入 JSON 恢复
  - 查看数据统计（账目数、报销数、附件数）
  - 一键清空所有数据
- **外观**：浅色 / 深色 / 跟随系统

## 🗂️ 项目结构

```
Money Record/
├── index.html              # 应用入口
├── manifest.json           # PWA 配置
├── service-worker.js       # Service Worker（离线缓存）
├── assets/
│   └── icons/
│       ├── icon.svg        # 矢量图标（Chrome/Edge）
│       └── icon-512.jpg    # 位图图标（iOS apple-touch-icon）
├── css/
│   └── style.css           # 全部样式
└── js/
    ├── app.js              # 主应用（路由、初始化、SW 注册）
    ├── db.js               # IndexedDB 封装
    ├── home.js             # 首页记账
    ├── stats.js            # 统计页路由
    ├── stats-charts.js     # 图表视图
    ├── stats-calendar.js   # 日历视图
    ├── stats-list.js       # 明细列表
    ├── reimbursement.js    # 报销专区
    ├── settings.js         # 设置页
    └── charts.js           # Canvas 图表绘制工具
```

## 🛠️ 技术栈

- **PWA** — Service Worker + Web App Manifest，实现可安装、可离线
- **IndexedDB** — 本地数据库，存储支出/收入/报销/预算/分类/图片附件
- **Canvas API** — 纯手绘饼图、折线图、柱状图，无任何图表库依赖
- **原生 JavaScript** — 零框架、零构建工具，打开即用
- **CSS 变量** — 主题切换（浅色/深色）
- **响应式设计** — 移动端优先，适配各种手机屏幕

## 📦 数据存储说明

### 数据表结构（IndexedDB: `money-record`）

| 表名 | 用途 | 主键 |
|------|------|------|
| `expenses` | 支出记录 | id (自增) |
| `incomes` | 收入记录 | id (自增) |
| `reimbursements` | 报销记录 | id (自增) |
| `reim_attachments` | 报销图片附件（Blob） | id (自增) |
| `budgets` | 月度预算 | month (YYYY-MM) |
| `categories` | 分类 | id (字符串) |

### 备份格式

导出的 JSON 文件结构：

```json
{
  "exportedAt": "2026-08-05T12:00:00.000Z",
  "version": 2,
  "expenses": [...],
  "incomes": [...],
  "reimbursements": [...],
  "budgets": [...],
  "categories": [...],
  "reim_attachments": [
    { "id": 1, "mimeType": "image/jpeg", "size": 102400, "dataURL": "data:image/jpeg;base64,..." }
  ]
}
```

## 🚀 本地开发

无需任何构建步骤，直接用静态服务器打开即可：

```bash
# 任选一种静态服务器
npx http-server . -p 8080
# 或
python -m http.server 8080
```

浏览器访问 `http://localhost:8080`。

> 注意：Service Worker 仅在 HTTPS 或 localhost 下才会注册。本地开发用 localhost 即可；部署到手机必须走 HTTPS（如 GitHub Pages）。

## 📋 兼容性

- ✅ **Android Chrome / Edge** — 完整支持，可安装 PWA
- ✅ **iOS Safari 16.4+** — 支持 PWA 安装（需手动"添加到主屏幕"）
- ⚠️ **vivo / OPPO 自带浏览器** — 不支持 PWA 安装横幅，请用 Chrome
- ✅ **桌面 Chrome / Edge** — 可安装为桌面应用

## 📝 默认分类

### 支出（8 项）

| 图标 | 名称 | ID |
|------|------|----|
| 🍚 | 餐饮 | food |
| 🚌 | 交通 | transport |
| 🛍️ | 购物 | shopping |
| 💡 | 生活缴费 | bills |
| 📚 | 学习 | study |
| 🎮 | 娱乐 | entertainment |
| 💊 | 医疗 | medical |
| 📦 | 其他 | other |

### 收入（4 项）

| 图标 | 名称 | ID |
|------|------|----|
| 💰 | 工资 | salary |
| 🎓 | 奖学金 | scholar |
| 🧧 | 红包 | redpacket |
| 📥 | 其他 | other_in |

## 📄 License

MIT
