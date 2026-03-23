# Orderly - 要件定義書

## 1. 概要

マネージャー兼チームリーダーが、日々の多種多様なタスク（実装・レビュー・MTG・依頼等）を**脳死で優先度順にこなせる**ようにするための個人用タスク管理ツール。AI並列実行・Googleカレンダー連携・予実管理を備える。

## 2. ユーザー

- 利用者：自分1人のみ（認証不要）

## 3. 技術スタック

| レイヤー | 技術 |
|---------|------|
| Frontend | React + TypeScript + Vite |
| Backend | Go + Gin + GORM |
| DB | SQLite（ファイルベース） |
| カレンダー | Google Calendar API |
| スタイリング | TBD（オシャレ枠） |

## 4. データモデル（主要エンティティ）

### Task

| フィールド | 型 | 説明 |
|-----------|-----|------|
| id | uint | PK |
| title | string | タスク名 |
| description | text | 詳細 |
| category | enum | カテゴリ（後述） |
| status | enum | ステータス（後述） |
| priority_score | float | 自動算出される優先度スコア |
| parent_id | uint? | 親タスクID（親子関係） |
| deadline | datetime? | 期限 |
| estimated_minutes | int? | 見積もり時間（分） |
| actual_minutes | int? | 実績時間（分） |
| is_blocking_others | bool | 他者が待っているか |
| has_dependency_on | uint? | 依存先タスクID |
| concentration_cost | enum | low / medium / high |
| execution_type | enum | self / ai / delegate |
| assigned_date | date? | 実行予定日 |
| time_block_start | time? | タイムブロック開始 |
| time_block_end | time? | タイムブロック終了 |
| bottleneck_note | text? | ボトルネック記録 |
| created_at | datetime | 作成日時 |
| updated_at | datetime | 更新日時 |
| completed_at | datetime? | 完了日時 |

### カテゴリ (category)

| 値 | 説明 |
|----|------|
| `implementation_backend` | バックエンド実装 |
| `implementation_frontend` | フロントエンド実装 |
| `implementation_infra` | インフラ実装 |
| `review` | PRレビュー |
| `issue_management` | Issue作成・整理 |
| `delegate_ask` | 他者への依頼・質問 |
| `reply` | Slack・メール等の返信 |
| `routine` | 定期業務 |
| `meeting` | 会議 |

### ステータス (status)

| 値 | 説明 |
|----|------|
| `todo` | 未着手 |
| `waiting` | 依頼中/質問中（他者の返答待ち） |
| `ai_running` | AIに投げて並列で走っている |
| `in_progress` | 自分が作業中 |
| `in_review` | PRレビュー待ち等 |
| `done` | 完了 |

### 集中コスト (concentration_cost)

| 値 | 説明 |
|----|------|
| `low` | 軽い作業 |
| `medium` | 中程度 |
| `high` | 重い集中が必要 |

### 実行タイプ (execution_type)

| 値 | 説明 |
|----|------|
| `self` | 自分でやる |
| `ai` | AI並列実行 |
| `delegate` | 他者に依頼 |

## 5. 画面構成

| # | ビュー | 内容 |
|---|--------|------|
| 1 | **ダッシュボード** | 今日の概要、進捗率、予実サマリー、ボトルネック表示 |
| 2 | **デイリービュー** | タイムライン形式。MTG + タスクブロック配置。並列実行ライン（自分レーン / AIレーン）を横並び表示 |
| 3 | **ウィークリービュー** | 週間ガントチャート。各日のタスク配置を俯瞰 |
| 4 | **マンスリービュー** | 月間カレンダー。期限・タスク数を表示 |
| 5 | **カンバンボード** | ステータス別カード表示。ドラッグ&ドロップでステータス変更 |
| 6 | **タスクリスト** | 優先度順フラットリスト。フィルタ・ソート対応 |
| 7 | **分析ビュー** | 予実比較、カテゴリ別時間消費、ボトルネック分析 |

## 6. コア機能

### 6.1 タスクCRUD

- タスクの作成・編集・削除・完了
- 親子関係の設定（サブタスク）
- カテゴリ・ステータス・集中コスト・実行タイプの設定

### 6.2 自動優先度スコアリング

```
score = 期限の近さ × W1
      + 他者ブロック解消 × W2
      + 依存関係（後続タスク数） × W3
      + ボリューム・集中コスト調整 × W4
```

- スコアに基づき「おすすめ順」を自動提示
- 重みは設定画面で調整可能

### 6.3 タイムブロッキング

- タスクをタイムラインにドラッグ配置
- 自動配置モード：スコア順 + 時間帯ルールで自動割り当て
  - 午前の集中時間 → 高集中コストの実装系
  - MTG前後の隙間 → 返信・依頼・軽タスク
  - AI並列 → 別レーンに自動配置

### 6.4 Googleカレンダー連携

- MTG予定を自動取得
- タイムラインにMTGブロックを表示
- 空き時間を自動検出してタスク配置に活用

### 6.5 予実管理

- 見積もり時間 vs 実績時間の記録
- タスク完了時にボトルネック記録（任意）
- 日次・週次の予実レポート

### 6.6 分析

- カテゴリ別の時間消費グラフ
- 見積もり精度の推移
- ボトルネック傾向分析

## 7. 1日の運用フロー

```
朝 ┌─ ツールを開く
   ├─ ダッシュボードで今日のMTG + 推奨タスク順を確認
   ├─ 必要なら手動で並び替え・追加
   │
日中├─ 上から順にタスクをこなす
   ├─ AI実行タスクは並列レーンに投げる
   ├─ 完了時にポチッと記録（実績時間・ボトルネック）
   ├─ MTG前後に軽タスクを消化
   │
夕方├─ 分析ビューで今日の予実確認
   └─ 明日のタスクを軽く仕込む

週次 └─ 週間レポートで傾向確認・改善
```

## 8. 優先度スコアリングロジック詳細

### 入力パラメータ

| パラメータ | 説明 | 値の範囲 |
|-----------|------|---------|
| deadline_urgency | 期限までの残り時間を正規化 | 0.0 - 1.0 |
| blocking_score | 他者をブロックしているか | 0 or 1 |
| dependency_score | 後続タスクの数を正規化 | 0.0 - 1.0 |
| volume_fit | タスクボリューム × 集中コストの時間帯適合度 | 0.0 - 1.0 |

### デフォルト重み

| 重み | 値 | 説明 |
|------|-----|------|
| W1 (deadline) | 0.35 | 期限の近さ |
| W2 (blocking) | 0.30 | 他者ブロック解消 |
| W3 (dependency) | 0.20 | 依存関係 |
| W4 (volume_fit) | 0.15 | ボリューム・集中コスト |

### タイムブロック自動配置ルール

| 時間帯 | 対象タスク |
|--------|-----------|
| 午前（集中時間） | concentration_cost: high の実装系タスク |
| MTG前後の隙間 | concentration_cost: low の返信・依頼系 |
| 午後 | concentration_cost: medium のタスク |
| AI並列レーン | execution_type: ai のタスク（時間帯問わず） |

## 9. 開発フェーズ

| Phase | 内容 | Agent分担 |
|-------|------|-----------|
| **Phase 1** | DB + タスクCRUD API + タスクリスト画面 | Backend: API + DB / Frontend: 初期化 + リスト画面 |
| **Phase 2** | デイリービュー + タイムブロッキング + 優先度スコアリング | Backend: スコアリングAPI / Frontend: タイムラインUI |
| **Phase 3** | Googleカレンダー連携 + 自動配置 | Backend先行 → Frontend統合 |
| **Phase 4** | カンバン + ウィークリー + マンスリービュー | Backend: 集約API / Frontend: 各ビュー |
| **Phase 5** | 予実管理 + 分析ビュー | Backend: 分析API / Frontend: グラフUI |
| **Phase 6** | UI磨き込み + オシャレ化 | Frontend単独 |

## 10. API仕様（Phase 1）

### タスク CRUD

```
GET    /api/tasks          タスク一覧（フィルタ・ソート対応）
GET    /api/tasks/:id      タスク詳細
POST   /api/tasks          タスク作成
PUT    /api/tasks/:id      タスク更新
DELETE /api/tasks/:id      タスク削除
PATCH  /api/tasks/:id/status  ステータス変更
GET    /api/tasks/:id/children サブタスク一覧
```

### クエリパラメータ（GET /api/tasks）

```
?category=review              カテゴリフィルタ
?status=todo,in_progress      ステータスフィルタ（複数可）
?assigned_date=2026-03-17     日付フィルタ
?sort=priority_score          ソート（priority_score, deadline, created_at）
?order=desc                   ソート順
```
