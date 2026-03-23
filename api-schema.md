# Orderly API Schema Definition

Backend と Frontend の Agent が共通して参照する型定義・API仕様。

---

## Enum Definitions

### Category
```
implementation_backend
implementation_frontend
implementation_infra
review
issue_management
delegate_ask
reply
routine
meeting
```

### Status
```
todo
waiting
ai_running
in_progress
in_review
done
```

### ConcentrationCost
```
low
medium
high
```

### ExecutionType
```
self
ai
delegate
```

---

## Data Models

### Task

```json
{
  "id": 1,
  "title": "string",
  "description": "string | null",
  "category": "Category",
  "status": "Status",
  "priority_score": 0.0,
  "parent_id": null,
  "deadline": "2026-03-20T17:00:00Z | null",
  "estimated_minutes": 60,
  "actual_minutes": null,
  "is_blocking_others": false,
  "dependency_task_id": null,
  "concentration_cost": "ConcentrationCost",
  "execution_type": "ExecutionType",
  "assigned_date": "2026-03-17 | null",
  "time_block_start": "09:00 | null",
  "time_block_end": "10:00 | null",
  "bottleneck_note": "string | null",
  "children": "Task[] | omitted",
  "created_at": "2026-03-17T08:00:00Z",
  "updated_at": "2026-03-17T08:00:00Z",
  "completed_at": "2026-03-17T15:00:00Z | null"
}
```

---

## API Endpoints

### GET /api/tasks

タスク一覧取得。

**Query Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| category | string | カテゴリフィルタ（カンマ区切りで複数可） |
| status | string | ステータスフィルタ（カンマ区切りで複数可） |
| execution_type | string | 実行タイプフィルタ |
| assigned_date | string (YYYY-MM-DD) | 日付フィルタ |
| parent_id | uint | 親タスクIDフィルタ（サブタスク取得） |
| root_only | bool | true の場合 parent_id が null のタスクのみ（デフォルト false） |
| sort | string | ソートキー: `priority_score`, `deadline`, `created_at`, `status` (デフォルト: `priority_score`) |
| order | string | `asc` or `desc` (デフォルト: `desc`) |

**Response:**
```json
{
  "tasks": [Task],
  "total": 42
}
```

---

### GET /api/tasks/:id

タスク詳細取得。子タスクも含む。

**Response:**
```json
{
  "task": {
    ...Task,
    "children": [Task]
  }
}
```

---

### POST /api/tasks

タスク作成。

**Request Body:**
```json
{
  "title": "string (required)",
  "description": "string",
  "category": "Category (required)",
  "status": "Status (default: todo)",
  "parent_id": "uint | null",
  "deadline": "datetime | null",
  "estimated_minutes": "int | null",
  "is_blocking_others": "bool (default: false)",
  "dependency_task_id": "uint | null",
  "concentration_cost": "ConcentrationCost (default: medium)",
  "execution_type": "ExecutionType (default: self)",
  "assigned_date": "date | null",
  "time_block_start": "time | null",
  "time_block_end": "time | null"
}
```

**Response:** `201 Created`
```json
{
  "task": Task
}
```

---

### PUT /api/tasks/:id

タスク更新。送信したフィールドのみ更新。

**Request Body:** POST と同じフィールド（全て optional）

**Response:**
```json
{
  "task": Task
}
```

---

### DELETE /api/tasks/:id

タスク削除。子タスクがある場合は子タスクも削除。

**Response:** `204 No Content`

---

### PATCH /api/tasks/:id/status

ステータス変更の専用エンドポイント。

**Request Body:**
```json
{
  "status": "Status (required)"
}
```

**Response:**
```json
{
  "task": Task
}
```

**補足:** `done` に変更した場合、`completed_at` を自動セット。`done` 以外に戻した場合、`completed_at` を null にリセット。

---

### PATCH /api/tasks/:id/time

実績時間・ボトルネック記録の専用エンドポイント。

**Request Body:**
```json
{
  "actual_minutes": "int (required)",
  "bottleneck_note": "string | null"
}
```

**Response:**
```json
{
  "task": Task
}
```

---

### POST /api/tasks/calculate-priority

全タスク（status != done）の優先度スコアを再計算。

**Response:**
```json
{
  "updated_count": 15
}
```

---

## Error Response Format

全エンドポイント共通。

```json
{
  "error": {
    "code": "NOT_FOUND",
    "message": "Task not found"
  }
}
```

**Error Codes:**
| HTTP Status | Code | Description |
|-------------|------|-------------|
| 400 | VALIDATION_ERROR | バリデーションエラー |
| 404 | NOT_FOUND | リソースが見つからない |
| 500 | INTERNAL_ERROR | サーバーエラー |

---

## TypeScript Types (Frontend用)

```typescript
// === Enums ===

export type Category =
  | 'implementation_backend'
  | 'implementation_frontend'
  | 'implementation_infra'
  | 'review'
  | 'issue_management'
  | 'delegate_ask'
  | 'reply'
  | 'routine'
  | 'meeting';

export type Status =
  | 'todo'
  | 'waiting'
  | 'ai_running'
  | 'in_progress'
  | 'in_review'
  | 'done';

export type ConcentrationCost = 'low' | 'medium' | 'high';

export type ExecutionType = 'self' | 'ai' | 'delegate';

// === Models ===

export interface Task {
  id: number;
  title: string;
  description: string | null;
  category: Category;
  status: Status;
  priority_score: number;
  parent_id: number | null;
  deadline: string | null;       // ISO 8601
  estimated_minutes: number | null;
  actual_minutes: number | null;
  is_blocking_others: boolean;
  dependency_task_id: number | null;
  concentration_cost: ConcentrationCost;
  execution_type: ExecutionType;
  assigned_date: string | null;  // YYYY-MM-DD
  time_block_start: string | null; // HH:mm
  time_block_end: string | null;   // HH:mm
  bottleneck_note: string | null;
  children?: Task[];
  created_at: string;            // ISO 8601
  updated_at: string;            // ISO 8601
  completed_at: string | null;   // ISO 8601
}

// === Request Types ===

export interface CreateTaskRequest {
  title: string;
  description?: string;
  category: Category;
  status?: Status;
  parent_id?: number | null;
  deadline?: string | null;
  estimated_minutes?: number | null;
  is_blocking_others?: boolean;
  dependency_task_id?: number | null;
  concentration_cost?: ConcentrationCost;
  execution_type?: ExecutionType;
  assigned_date?: string | null;
  time_block_start?: string | null;
  time_block_end?: string | null;
}

export interface UpdateTaskRequest extends Partial<CreateTaskRequest> {}

export interface UpdateStatusRequest {
  status: Status;
}

export interface UpdateTimeRequest {
  actual_minutes: number;
  bottleneck_note?: string | null;
}

// === Response Types ===

export interface TaskListResponse {
  tasks: Task[];
  total: number;
}

export interface TaskResponse {
  task: Task;
}

export interface PriorityRecalcResponse {
  updated_count: number;
}

export interface ErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

// === Query Parameters ===

export interface TaskListParams {
  category?: string;
  status?: string;
  execution_type?: ExecutionType;
  assigned_date?: string;
  parent_id?: number;
  root_only?: boolean;
  sort?: 'priority_score' | 'deadline' | 'created_at' | 'status';
  order?: 'asc' | 'desc';
}
```

---

## Go Types (Backend用)

```go
// === Enums ===

type Category string

const (
	CategoryImplementationBackend  Category = "implementation_backend"
	CategoryImplementationFrontend Category = "implementation_frontend"
	CategoryImplementationInfra    Category = "implementation_infra"
	CategoryReview                 Category = "review"
	CategoryIssueManagement        Category = "issue_management"
	CategoryDelegateAsk            Category = "delegate_ask"
	CategoryReply                  Category = "reply"
	CategoryRoutine                Category = "routine"
	CategoryMeeting                Category = "meeting"
)

type Status string

const (
	StatusTodo       Status = "todo"
	StatusWaiting    Status = "waiting"
	StatusAIRunning  Status = "ai_running"
	StatusInProgress Status = "in_progress"
	StatusInReview   Status = "in_review"
	StatusDone       Status = "done"
)

type ConcentrationCost string

const (
	ConcentrationCostLow    ConcentrationCost = "low"
	ConcentrationCostMedium ConcentrationCost = "medium"
	ConcentrationCostHigh   ConcentrationCost = "high"
)

type ExecutionType string

const (
	ExecutionTypeSelf     ExecutionType = "self"
	ExecutionTypeAI       ExecutionType = "ai"
	ExecutionTypeDelegate ExecutionType = "delegate"
)

// === Models ===

type Task struct {
	ID                uint              `json:"id" gorm:"primaryKey"`
	Title             string            `json:"title" gorm:"not null"`
	Description       *string           `json:"description"`
	Category          Category          `json:"category" gorm:"not null"`
	Status            Status            `json:"status" gorm:"not null;default:todo"`
	PriorityScore     float64           `json:"priority_score" gorm:"default:0"`
	ParentID          *uint             `json:"parent_id"`
	Deadline          *time.Time        `json:"deadline"`
	EstimatedMinutes  *int              `json:"estimated_minutes"`
	ActualMinutes     *int              `json:"actual_minutes"`
	IsBlockingOthers  bool              `json:"is_blocking_others" gorm:"default:false"`
	DependencyTaskID  *uint             `json:"dependency_task_id"`
	ConcentrationCost ConcentrationCost `json:"concentration_cost" gorm:"not null;default:medium"`
	ExecutionType     ExecutionType     `json:"execution_type" gorm:"not null;default:self"`
	AssignedDate      *string           `json:"assigned_date"`
	TimeBlockStart    *string           `json:"time_block_start"`
	TimeBlockEnd      *string           `json:"time_block_end"`
	BottleneckNote    *string           `json:"bottleneck_note"`
	Children          []Task            `json:"children,omitempty" gorm:"foreignKey:ParentID"`
	CreatedAt         time.Time         `json:"created_at"`
	UpdatedAt         time.Time         `json:"updated_at"`
	CompletedAt       *time.Time        `json:"completed_at"`
}

// === Request Types ===

type CreateTaskRequest struct {
	Title             string            `json:"title" binding:"required"`
	Description       *string           `json:"description"`
	Category          Category          `json:"category" binding:"required"`
	Status            *Status           `json:"status"`
	ParentID          *uint             `json:"parent_id"`
	Deadline          *time.Time        `json:"deadline"`
	EstimatedMinutes  *int              `json:"estimated_minutes"`
	IsBlockingOthers  *bool             `json:"is_blocking_others"`
	DependencyTaskID  *uint             `json:"dependency_task_id"`
	ConcentrationCost *ConcentrationCost `json:"concentration_cost"`
	ExecutionType     *ExecutionType    `json:"execution_type"`
	AssignedDate      *string           `json:"assigned_date"`
	TimeBlockStart    *string           `json:"time_block_start"`
	TimeBlockEnd      *string           `json:"time_block_end"`
}

type UpdateStatusRequest struct {
	Status Status `json:"status" binding:"required"`
}

type UpdateTimeRequest struct {
	ActualMinutes  int     `json:"actual_minutes" binding:"required"`
	BottleneckNote *string `json:"bottleneck_note"`
}

// === Response Types ===

type TaskListResponse struct {
	Tasks []Task `json:"tasks"`
	Total int64  `json:"total"`
}

type TaskResponse struct {
	Task Task `json:"task"`
}

type PriorityRecalcResponse struct {
	UpdatedCount int64 `json:"updated_count"`
}

type ErrorResponse struct {
	Error struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
}
```
