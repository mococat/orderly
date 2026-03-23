package handlers

import (
	"net/http"
	"strconv"
	"strings"
	"time"

	"orderly-backend/database"
	"orderly-backend/models"
	"orderly-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// ListTasks handles GET /api/tasks
func ListTasks(c *gin.Context) {
	db := database.DB
	query := db.Model(&models.Task{})

	// Filter: category (comma-separated)
	if category := c.Query("category"); category != "" {
		categories := strings.Split(category, ",")
		query = query.Where("category IN ?", categories)
	}

	// Filter: status (comma-separated)
	if status := c.Query("status"); status != "" {
		statuses := strings.Split(status, ",")
		query = query.Where("status IN ?", statuses)
	}

	// Filter: execution_type
	if execType := c.Query("execution_type"); execType != "" {
		query = query.Where("execution_type = ?", execType)
	}

	// Filter: assigned_date
	if assignedDate := c.Query("assigned_date"); assignedDate != "" {
		query = query.Where("assigned_date = ?", assignedDate)
	}

	// Filter: parent_id
	if parentIDStr := c.Query("parent_id"); parentIDStr != "" {
		parentID, err := strconv.ParseUint(parentIDStr, 10, 64)
		if err != nil {
			c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid parent_id"))
			return
		}
		query = query.Where("parent_id = ?", parentID)
	}

	// Filter: root_only
	if rootOnly := c.Query("root_only"); rootOnly == "true" {
		query = query.Where("parent_id IS NULL")
	}

	// Count total before pagination
	var total int64
	if err := query.Count(&total).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to count tasks"))
		return
	}

	// Sort
	sortField := c.DefaultQuery("sort", "priority_score")
	order := c.DefaultQuery("order", "desc")

	// Validate sort field
	allowedSorts := map[string]bool{
		"priority_score": true,
		"deadline":       true,
		"created_at":     true,
		"status":         true,
	}
	if !allowedSorts[sortField] {
		sortField = "priority_score"
	}
	if order != "asc" && order != "desc" {
		order = "desc"
	}

	query = query.Order(sortField + " " + order)

	var tasks []models.Task
	if err := query.Preload("Children", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC")
	}).Preload("Children.Children", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC")
	}).Preload("Children.Children.Children", func(db *gorm.DB) *gorm.DB {
		return db.Order("sort_order ASC")
	}).Find(&tasks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch tasks"))
		return
	}

	// Ensure tasks is never null in JSON
	if tasks == nil {
		tasks = []models.Task{}
	}

	c.JSON(http.StatusOK, models.TaskListResponse{
		Tasks: tasks,
		Total: total,
	})
}

// GetTask handles GET /api/tasks/:id
func GetTask(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid task ID"))
		return
	}

	var task models.Task
	result := database.DB.Preload("Children").First(&task, id)
	if result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, models.NewErrorResponse("NOT_FOUND", "Task not found"))
			return
		}
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch task"))
		return
	}

	c.JSON(http.StatusOK, models.TaskResponse{Task: task})
}

// CreateTask handles POST /api/tasks
func CreateTask(c *gin.Context) {
	var req models.CreateTaskRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	task := models.Task{
		Title:       req.Title,
		Description: req.Description,
		Category:    req.Category,
		ParentID:    req.ParentID,
		Deadline:    req.Deadline,
		EstimatedMinutes:  req.EstimatedMinutes,
		DependencyTaskID:  req.DependencyTaskID,
		AssignedDate:      req.AssignedDate,
		TimeBlockStart:    req.TimeBlockStart,
		TimeBlockEnd:      req.TimeBlockEnd,
	}

	// Apply defaults and optional fields
	if req.Status != nil {
		task.Status = *req.Status
	} else {
		task.Status = models.StatusTodo
	}

	if req.IsBlockingOthers != nil {
		task.IsBlockingOthers = *req.IsBlockingOthers
	}

	if req.ConcentrationCost != nil {
		task.ConcentrationCost = *req.ConcentrationCost
	} else {
		task.ConcentrationCost = models.ConcentrationCostMedium
	}

	if req.ExecutionType != nil {
		task.ExecutionType = *req.ExecutionType
	} else {
		task.ExecutionType = models.ExecutionTypeSelf
	}

	if req.ScheduleAfter != nil {
		task.ScheduleAfter = req.ScheduleAfter
	}
	if req.SubtaskExecution != nil {
		task.SubtaskExecution = *req.SubtaskExecution
	}

	if req.SortOrder != nil {
		task.SortOrder = *req.SortOrder
	}

	if err := database.DB.Create(&task).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to create task"))
		return
	}

	// Auto-calculate priority score
	score := services.CalculatePriorityScore(database.DB, &task)
	database.DB.Model(&task).Update("priority_score", score)
	task.PriorityScore = score

	c.JSON(http.StatusCreated, models.TaskResponse{Task: task})
}

// UpdateTask handles PUT /api/tasks/:id
func UpdateTask(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid task ID"))
		return
	}

	var task models.Task
	if result := database.DB.First(&task, id); result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, models.NewErrorResponse("NOT_FOUND", "Task not found"))
			return
		}
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch task"))
		return
	}

	var req models.UpdateTaskRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	// Build updates map for partial update
	updates := map[string]interface{}{}

	if req.Title != nil {
		updates["title"] = *req.Title
	}
	if req.Description != nil {
		updates["description"] = *req.Description
	}
	if req.Category != nil {
		updates["category"] = *req.Category
	}
	if req.Status != nil {
		updates["status"] = *req.Status
	}
	if req.ParentID != nil {
		updates["parent_id"] = *req.ParentID
	}
	if req.Deadline != nil {
		updates["deadline"] = *req.Deadline
	}
	if req.EstimatedMinutes != nil {
		updates["estimated_minutes"] = *req.EstimatedMinutes
	}
	if req.IsBlockingOthers != nil {
		updates["is_blocking_others"] = *req.IsBlockingOthers
	}
	if req.DependencyTaskID != nil {
		updates["dependency_task_id"] = *req.DependencyTaskID
	}
	if req.ConcentrationCost != nil {
		updates["concentration_cost"] = *req.ConcentrationCost
	}
	if req.ExecutionType != nil {
		updates["execution_type"] = *req.ExecutionType
	}
	if req.AssignedDate != nil {
		if *req.AssignedDate == "" {
			updates["assigned_date"] = nil
		} else {
			updates["assigned_date"] = *req.AssignedDate
		}
	}
	if req.TimeBlockStart != nil {
		if *req.TimeBlockStart == "" {
			updates["time_block_start"] = nil
		} else {
			updates["time_block_start"] = *req.TimeBlockStart
		}
	}
	if req.TimeBlockEnd != nil {
		if *req.TimeBlockEnd == "" {
			updates["time_block_end"] = nil
		} else {
			updates["time_block_end"] = *req.TimeBlockEnd
		}
	}
	if req.ScheduleAfter != nil {
		if *req.ScheduleAfter == "" {
			updates["schedule_after"] = nil
		} else {
			updates["schedule_after"] = *req.ScheduleAfter
		}
	}
	if req.SubtaskExecution != nil {
		updates["subtask_execution"] = *req.SubtaskExecution
	}
	if req.SortOrder != nil {
		updates["sort_order"] = *req.SortOrder
	}

	if len(updates) > 0 {
		if err := database.DB.Model(&task).Updates(updates).Error; err != nil {
			c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to update task"))
			return
		}
	}

	// Reload task
	database.DB.First(&task, id)

	// Recalculate priority score
	score := services.CalculatePriorityScore(database.DB, &task)
	database.DB.Model(&task).Update("priority_score", score)
	task.PriorityScore = score

	c.JSON(http.StatusOK, models.TaskResponse{Task: task})
}

// DeleteTask handles DELETE /api/tasks/:id
func DeleteTask(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid task ID"))
		return
	}

	var task models.Task
	if result := database.DB.First(&task, id); result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, models.NewErrorResponse("NOT_FOUND", "Task not found"))
			return
		}
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch task"))
		return
	}

	// Cascade delete children
	if err := deleteTaskAndChildren(database.DB, uint(id)); err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to delete task"))
		return
	}

	c.Status(http.StatusNoContent)
}

// deleteTaskAndChildren recursively deletes a task and all its children.
func deleteTaskAndChildren(db *gorm.DB, taskID uint) error {
	// Find children
	var children []models.Task
	db.Where("parent_id = ?", taskID).Find(&children)

	// Recursively delete children
	for _, child := range children {
		if err := deleteTaskAndChildren(db, child.ID); err != nil {
			return err
		}
	}

	// Delete the task itself
	return db.Delete(&models.Task{}, taskID).Error
}

// UpdateTaskStatus handles PATCH /api/tasks/:id/status
func UpdateTaskStatus(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid task ID"))
		return
	}

	var task models.Task
	if result := database.DB.First(&task, id); result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, models.NewErrorResponse("NOT_FOUND", "Task not found"))
			return
		}
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch task"))
		return
	}

	var req models.UpdateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	updates := map[string]interface{}{
		"status": req.Status,
	}

	// Auto-set completed_at
	if req.Status == models.StatusDone {
		now := time.Now()
		updates["completed_at"] = now
	} else {
		// Reset completed_at when moving away from done
		updates["completed_at"] = nil
	}

	if err := database.DB.Model(&task).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to update status"))
		return
	}

	// Reload task
	database.DB.First(&task, id)

	c.JSON(http.StatusOK, models.TaskResponse{Task: task})
}

// UpdateTaskTime handles PATCH /api/tasks/:id/time
func UpdateTaskTime(c *gin.Context) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid task ID"))
		return
	}

	var task models.Task
	if result := database.DB.First(&task, id); result.Error != nil {
		if result.Error == gorm.ErrRecordNotFound {
			c.JSON(http.StatusNotFound, models.NewErrorResponse("NOT_FOUND", "Task not found"))
			return
		}
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch task"))
		return
	}

	var req models.UpdateTimeRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	updates := map[string]interface{}{
		"actual_minutes":  req.ActualMinutes,
		"bottleneck_note": req.BottleneckNote,
	}

	if err := database.DB.Model(&task).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to update time"))
		return
	}

	// Reload task
	database.DB.First(&task, id)

	c.JSON(http.StatusOK, models.TaskResponse{Task: task})
}

// CalculatePriority handles POST /api/tasks/calculate-priority
func CalculatePriority(c *gin.Context) {
	updatedCount, err := services.RecalculateAllPriorities(database.DB)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to recalculate priorities"))
		return
	}

	c.JSON(http.StatusOK, models.PriorityRecalcResponse{UpdatedCount: updatedCount})
}
