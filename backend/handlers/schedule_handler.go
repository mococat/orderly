package handlers

import (
	"net/http"
	"strconv"

	"orderly-backend/database"
	"orderly-backend/models"
	"orderly-backend/services"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// AutoSchedule handles POST /api/tasks/auto-schedule
func AutoSchedule(c *gin.Context) {
	var req models.AutoScheduleRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	// If no blocked_times provided and Google Calendar is authenticated,
	// automatically fetch calendar events as blocked times
	if len(req.BlockedTimes) == 0 && services.IsAuthenticated() {
		events, err := services.GetEvents(req.Date)
		if err == nil && len(events) > 0 {
			req.BlockedTimes = services.CalendarEventsToBlockedTimes(events)
		}
	}

	resp, err := services.AutoSchedule(database.DB, req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", err.Error()))
		return
	}

	c.JSON(http.StatusOK, resp)
}

// GetDailyView handles GET /api/tasks/daily
func GetDailyView(c *gin.Context) {
	date := c.Query("date")
	if date == "" {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "date query parameter is required"))
		return
	}

	resp, err := services.GetDailyTasks(database.DB, date)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", err.Error()))
		return
	}

	c.JSON(http.StatusOK, resp)
}

// UpdateTaskSchedule handles PATCH /api/tasks/:id/schedule
func UpdateTaskSchedule(c *gin.Context) {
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

	var req models.ScheduleTaskRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	updates := map[string]interface{}{
		"assigned_date":    req.AssignedDate,
		"time_block_start": req.TimeBlockStart,
		"time_block_end":   req.TimeBlockEnd,
	}

	if err := database.DB.Model(&task).Updates(updates).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to update schedule"))
		return
	}

	// Reload task
	database.DB.First(&task, id)

	c.JSON(http.StatusOK, models.TaskResponse{Task: task})
}
