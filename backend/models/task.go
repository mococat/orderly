package models

import "time"

// === Enums ===

type Category string

const (
	CategoryImplementationBackend  Category = "implementation_backend"
	CategoryImplementationFrontend Category = "implementation_frontend"
	CategoryImplementationInfra    Category = "implementation_infra"
	CategoryDesign                 Category = "design"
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

type SubtaskExecution string

const (
	SubtaskExecParallel   SubtaskExecution = "parallel"
	SubtaskExecSequential SubtaskExecution = "sequential"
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
	ScheduleAfter     *string           `json:"schedule_after"`
	SubtaskExecution  SubtaskExecution  `json:"subtask_execution" gorm:"default:parallel"`
	SortOrder         int               `json:"sort_order" gorm:"default:0"`
	Children          []Task            `json:"children,omitempty" gorm:"foreignKey:ParentID"`
	CreatedAt         time.Time         `json:"created_at"`
	UpdatedAt         time.Time         `json:"updated_at"`
	CompletedAt       *time.Time        `json:"completed_at"`
}

// === Request Types ===

type CreateTaskRequest struct {
	Title             string             `json:"title" binding:"required"`
	Description       *string            `json:"description"`
	Category          Category           `json:"category" binding:"required"`
	Status            *Status            `json:"status"`
	ParentID          *uint              `json:"parent_id"`
	Deadline          *time.Time         `json:"deadline"`
	EstimatedMinutes  *int               `json:"estimated_minutes"`
	IsBlockingOthers  *bool              `json:"is_blocking_others"`
	DependencyTaskID  *uint              `json:"dependency_task_id"`
	ConcentrationCost *ConcentrationCost `json:"concentration_cost"`
	ExecutionType     *ExecutionType     `json:"execution_type"`
	ScheduleAfter     *string            `json:"schedule_after"`
	SubtaskExecution  *SubtaskExecution  `json:"subtask_execution"`
	SortOrder         *int               `json:"sort_order"`
	AssignedDate      *string            `json:"assigned_date"`
	TimeBlockStart    *string            `json:"time_block_start"`
	TimeBlockEnd      *string            `json:"time_block_end"`
}

type UpdateTaskRequest struct {
	Title             *string            `json:"title"`
	Description       *string            `json:"description"`
	Category          *Category          `json:"category"`
	Status            *Status            `json:"status"`
	ParentID          *uint              `json:"parent_id"`
	Deadline          *time.Time         `json:"deadline"`
	EstimatedMinutes  *int               `json:"estimated_minutes"`
	IsBlockingOthers  *bool              `json:"is_blocking_others"`
	DependencyTaskID  *uint              `json:"dependency_task_id"`
	ConcentrationCost *ConcentrationCost `json:"concentration_cost"`
	ExecutionType     *ExecutionType     `json:"execution_type"`
	ScheduleAfter     *string            `json:"schedule_after"`
	SubtaskExecution  *SubtaskExecution  `json:"subtask_execution"`
	SortOrder         *int               `json:"sort_order"`
	AssignedDate      *string            `json:"assigned_date"`
	TimeBlockStart    *string            `json:"time_block_start"`
	TimeBlockEnd      *string            `json:"time_block_end"`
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

type ErrorDetail struct {
	Code    string `json:"code"`
	Message string `json:"message"`
}

type ErrorResponse struct {
	Error ErrorDetail `json:"error"`
}

func NewErrorResponse(code string, message string) ErrorResponse {
	return ErrorResponse{
		Error: ErrorDetail{
			Code:    code,
			Message: message,
		},
	}
}

// === Schedule Types ===

type BlockedTime struct {
	Start string `json:"start" binding:"required"`
	End   string `json:"end" binding:"required"`
	Label string `json:"label"`
}

type AutoScheduleRequest struct {
	Date           string        `json:"date" binding:"required"`
	WorkStart      string        `json:"work_start"`
	WorkEnd        string        `json:"work_end"`
	BlockedTimes   []BlockedTime `json:"blocked_times"`
	RescheduleFrom string        `json:"reschedule_from"` // Deprecated: kept for API compat, no longer used
}

type ScheduledItem struct {
	TaskID         uint   `json:"task_id"`
	AssignedDate   string `json:"assigned_date"`
	TimeBlockStart string `json:"time_block_start"`
	TimeBlockEnd   string `json:"time_block_end"`
	Lane           string `json:"lane"`
}

type AutoScheduleResponse struct {
	Scheduled   []ScheduledItem `json:"scheduled"`
	Unscheduled []uint          `json:"unscheduled"`
}

type DailyViewResponse struct {
	Date         string `json:"date"`
	SelfLane     []Task `json:"self_lane"`
	ParallelLane []Task `json:"parallel_lane"`
	Unscheduled  []Task `json:"unscheduled"`
}

type ScheduleTaskRequest struct {
	AssignedDate   string `json:"assigned_date" binding:"required"`
	TimeBlockStart string `json:"time_block_start" binding:"required"`
	TimeBlockEnd   string `json:"time_block_end" binding:"required"`
}

// === Analytics Types ===

type AnalyticsSummaryResponse struct {
	Period                string  `json:"period"`
	StartDate             string  `json:"start_date"`
	EndDate               string  `json:"end_date"`
	TotalTasks            int     `json:"total_tasks"`
	CompletedTasks        int     `json:"completed_tasks"`
	CompletionRate        float64 `json:"completion_rate"`
	TotalEstimatedMinutes int     `json:"total_estimated_minutes"`
	TotalActualMinutes    int     `json:"total_actual_minutes"`
	EstimationAccuracy    float64 `json:"estimation_accuracy"`
	AvgTasksPerDay        float64 `json:"avg_tasks_per_day"`
	BlockedTasks          int     `json:"blocked_tasks"`
}

type CategoryBreakdownItem struct {
	Category       string  `json:"category"`
	TaskCount      int     `json:"task_count"`
	CompletedCount int     `json:"completed_count"`
	EstimatedMin   int     `json:"estimated_minutes"`
	ActualMin      int     `json:"actual_minutes"`
	Percentage     float64 `json:"percentage"`
}

type CategoryBreakdownResponse struct {
	Period     string                  `json:"period"`
	Categories []CategoryBreakdownItem `json:"categories"`
}

type EstimationTrendDay struct {
	Date             string  `json:"date"`
	EstimatedMinutes int     `json:"estimated_minutes"`
	ActualMinutes    int     `json:"actual_minutes"`
	Accuracy         float64 `json:"accuracy"`
	TaskCount        int     `json:"task_count"`
}

type EstimationTrendResponse struct {
	Days  int                  `json:"days"`
	Trend []EstimationTrendDay `json:"trend"`
}

type BottleneckItem struct {
	TaskID            uint    `json:"task_id"`
	TaskTitle         string  `json:"task_title"`
	Category          string  `json:"category"`
	EstimatedMinutes  int     `json:"estimated_minutes"`
	ActualMinutes     int     `json:"actual_minutes"`
	OverrunMinutes    int     `json:"overrun_minutes"`
	OverrunPercentage float64 `json:"overrun_percentage"`
	BottleneckNote    string  `json:"bottleneck_note"`
}

type BottlenecksResponse struct {
	Period              string           `json:"period"`
	Bottlenecks         []BottleneckItem `json:"bottlenecks"`
	TotalOverrunMinutes int              `json:"total_overrun_minutes"`
	MostOverrunCategory string           `json:"most_overrun_category"`
}

// === Calendar Types ===

// CachedCalendarEvent is a GORM model for persisted calendar events.
type CachedCalendarEvent struct {
	ID        uint   `gorm:"primaryKey" json:"-"`
	EventID   string `gorm:"index" json:"id"`
	Date      string `gorm:"index" json:"-"` // YYYY-MM-DD for quick lookup
	Title     string `json:"title"`
	Start     string `json:"start"`
	End       string `json:"end"`
	AllDay    bool   `json:"all_day"`
	Location  string `json:"location,omitempty"`
	FetchedAt time.Time `json:"-"`
}

// CalendarEvent is the API-facing struct (unchanged for frontend compatibility).
type CalendarEvent struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Start    string `json:"start"`
	End      string `json:"end"`
	AllDay   bool   `json:"all_day"`
	Location string `json:"location,omitempty"`
}

type CalendarEventsResponse struct {
	Events        []CalendarEvent `json:"events"`
	Authenticated bool            `json:"authenticated"`
}

// === Weekly/Monthly View Types ===

type WeeklyDayData struct {
	Date                  string `json:"date"`
	DayOfWeek             string `json:"day_of_week"`
	Tasks                 []Task `json:"tasks"`
	TotalEstimatedMinutes int    `json:"total_estimated_minutes"`
	TotalActualMinutes    int    `json:"total_actual_minutes"`
	CompletedCount        int    `json:"completed_count"`
	TotalCount            int    `json:"total_count"`
}

type WeeklyViewResponse struct {
	StartDate string          `json:"start_date"`
	EndDate   string          `json:"end_date"`
	Days      []WeeklyDayData `json:"days"`
}

type MonthlyDayData struct {
	Date                  string   `json:"date"`
	TaskCount             int      `json:"task_count"`
	CompletedCount        int      `json:"completed_count"`
	HasDeadline           bool     `json:"has_deadline"`
	Categories            []string `json:"categories"`
	TotalEstimatedMinutes int      `json:"total_estimated_minutes"`
}

type MonthlyViewResponse struct {
	Year  int              `json:"year"`
	Month int              `json:"month"`
	Days  []MonthlyDayData `json:"days"`
}
