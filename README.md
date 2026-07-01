# 義工服務時數自助平台

React + Vite + Supabase 製作的義工服務時數自助平台，支援義工自行提交服務紀錄、管理員審批管理、統計，以及一鍵匯出津貼簽收表 Excel / PDF。

## 功能

- 義工電郵登入 / 建立帳戶
- 義工新增、確認、查看自己的服務紀錄
- 自動計算服務時數
- 管理員查看所有紀錄
- 管理員修改、刪除、審批、退回、核實服務紀錄
- 義工累積時數及津貼統計
- 按月份、類別、狀態篩選
- 匯出 Excel 津貼簽收表
- 匯出 PDF 津貼簽收表
- Supabase 雲端資料庫
- Row Level Security 權限控制
- 可部署到 Vercel / GitHub

## 安裝

```bash
npm install
npm run dev
```

## 環境變數

複製 `.env.example` 為 `.env`：

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## Supabase 設定

1. 建立 Supabase project
2. 在 SQL Editor 執行 `supabase-schema.sql`
3. Authentication > Providers 啟用 Email
4. Storage 建立 bucket：`proofs`
5. 如要設定管理員，先用登入頁建立帳戶，然後在 Supabase SQL 執行：

```sql
update profiles set role = 'admin' where email = '你的電郵@example.com';
```

## 部署到 Vercel

1. 將專案上傳 GitHub
2. 在 Vercel Import Project
3. 加入環境變數：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Build Command: `npm run build`
5. Output Directory: `dist`

## 注意

PDF 中文字體在 jsPDF 預設情況下未必完整顯示。正式中文簽收表建議先使用 Excel 匯出；如要正式 PDF 中文版，可加入 Noto Sans TC 字體 base64。
