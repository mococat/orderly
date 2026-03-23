# Orderly - CLAUDE.md

## プロジェクト概要

**Orderly** は、マネージャー/チームリーダー向けの個人タスク管理ツール。優先度ベースの自動スケジューリング、AI並列実行サポート、Googleカレンダー連携、時間管理・分析機能を備える。

## 技術スタック

- **フロントエンド:** React + TypeScript + Vite (ポート 5173)
- **バックエンド:** Go + Gin + GORM (ポート 8081)
- **DB:** SQLite (ファイルベース、`orderly.db`)

## プロジェクト構成

```
orderly/
├── backend/          # Go APIサーバー
│   ├── main.go
│   ├── go.mod
│   ├── handlers/     # Ginルートハンドラ
│   ├── models/       # GORMモデル
│   ├── services/     # ビジネスロジック（スコアリング、スケジューリング）
│   ├── database/     # DB接続・マイグレーション
│   ├── testutil/     # テスト用ヘルパー（in-memory DB）
│   └── routes/       # ルーター設定
├── frontend/         # Reactアプリ
│   ├── src/
│   │   ├── components/   # Reactコンポーネント
│   │   ├── pages/        # ページコンポーネント
│   │   ├── api/          # APIクライアント
│   │   ├── types/        # TypeScript型定義
│   │   ├── hooks/        # カスタムフック
│   │   └── utils/        # ユーティリティ関数・テスト
│   ├── package.json
│   └── vite.config.ts
├── REQUIREMENTS.md   # 要件定義書
└── CLAUDE.md         # このファイル
```

## 開発コマンド

### バックエンド
```bash
cd backend && go run main.go        # APIサーバー起動（:8081）
cd backend && go test ./... -v      # 全テスト実行
```

### フロントエンド
```bash
cd frontend && npm run dev           # Vite開発サーバー起動
cd frontend && npm run build         # プロダクションビルド
cd frontend && npm run lint          # Lint実行
cd frontend && npm test              # 全テスト実行（Vitest）
cd frontend && npm run test:watch    # テストをウォッチモードで実行
```

## API ベースURL

- バックエンド: `http://localhost:8081/api`
- フロントエンド: `http://localhost:5173`

## 主要な設計方針

- 認証なし（個人ツールのため）
- SQLiteでゼロコンフィグのDB
- タスク作成・更新時に優先度スコアを自動計算
- Googleカレンダーのイベントはタイムライン上に読み取り専用ブロックとして表示
- 並列実行レーン: デイリービューに「Self」レーンと「AI」レーンを配置

## 開発フェーズ

詳細はREQUIREMENTS.mdのセクション9を参照。

## エージェント並列開発ワークフロー

並列エージェントで開発する場合:
1. まずAPIコントラクト（リクエスト/レスポンス型）を定義する
2. バックエンドエージェントとフロントエンドエージェントが並列で作業可能
3. 両エージェントはREQUIREMENTS.mdの仕様を参照すること

## コミットルール

- コミットメッセージは日本語で記述すること
