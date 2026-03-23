package handlers

import (
	"fmt"
	"net/http"
	"strconv"
	"time"

	"orderly-backend/database"
	"orderly-backend/models"

	"github.com/gin-gonic/gin"
)

var japaneseDayOfWeek = [7]string{"日", "月", "火", "水", "木", "金", "土"}

// GetWeeklyView handles GET /api/tasks/weekly
func GetWeeklyView(c *gin.Context) {
	startDateStr := c.Query("start_date")
	if startDateStr == "" {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "start_date query parameter is required"))
		return
	}

	startDate, err := time.Parse("2006-01-02", startDateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid start_date format, use YYYY-MM-DD"))
		return
	}

	endDate := startDate.AddDate(0, 0, 6)
	endDateStr := endDate.Format("2006-01-02")

	// Query tasks with assigned_date in range
	var assignedTasks []models.Task
	if err := database.DB.Where("assigned_date >= ? AND assigned_date <= ?", startDateStr, endDateStr).
		Order("priority_score DESC").
		Find(&assignedTasks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch tasks"))
		return
	}

	// Query tasks with deadline in range but no assigned_date
	var deadlineTasks []models.Task
	if err := database.DB.Where("(assigned_date IS NULL OR assigned_date = '') AND deadline >= ? AND deadline < ?",
		startDateStr, endDate.AddDate(0, 0, 1).Format("2006-01-02")).
		Order("priority_score DESC").
		Find(&deadlineTasks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch deadline tasks"))
		return
	}

	// Group tasks by date
	tasksByDate := make(map[string][]models.Task)
	for _, t := range assignedTasks {
		if t.AssignedDate != nil {
			tasksByDate[*t.AssignedDate] = append(tasksByDate[*t.AssignedDate], t)
		}
	}
	for _, t := range deadlineTasks {
		if t.Deadline != nil {
			dateStr := t.Deadline.Format("2006-01-02")
			tasksByDate[dateStr] = append(tasksByDate[dateStr], t)
		}
	}

	// Build response for each day
	days := make([]models.WeeklyDayData, 0, 7)
	for i := 0; i < 7; i++ {
		d := startDate.AddDate(0, 0, i)
		dateStr := d.Format("2006-01-02")
		tasks := tasksByDate[dateStr]
		if tasks == nil {
			tasks = []models.Task{}
		}

		var totalEstimated, totalActual, completedCount int
		for _, t := range tasks {
			if t.EstimatedMinutes != nil {
				totalEstimated += *t.EstimatedMinutes
			}
			if t.ActualMinutes != nil {
				totalActual += *t.ActualMinutes
			}
			if t.Status == models.StatusDone {
				completedCount++
			}
		}

		days = append(days, models.WeeklyDayData{
			Date:                  dateStr,
			DayOfWeek:             japaneseDayOfWeek[d.Weekday()],
			Tasks:                 tasks,
			TotalEstimatedMinutes: totalEstimated,
			TotalActualMinutes:    totalActual,
			CompletedCount:        completedCount,
			TotalCount:            len(tasks),
		})
	}

	c.JSON(http.StatusOK, models.WeeklyViewResponse{
		StartDate: startDateStr,
		EndDate:   endDateStr,
		Days:      days,
	})
}

// GetMonthlyView handles GET /api/tasks/monthly
func GetMonthlyView(c *gin.Context) {
	yearStr := c.Query("year")
	monthStr := c.Query("month")

	if yearStr == "" || monthStr == "" {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "year and month query parameters are required"))
		return
	}

	year, err := strconv.Atoi(yearStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid year"))
		return
	}

	month, err := strconv.Atoi(monthStr)
	if err != nil || month < 1 || month > 12 {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid month"))
		return
	}

	firstDay := time.Date(year, time.Month(month), 1, 0, 0, 0, 0, time.UTC)
	lastDay := firstDay.AddDate(0, 1, -1)
	firstDateStr := firstDay.Format("2006-01-02")
	lastDateStr := lastDay.Format("2006-01-02")
	nextMonthStr := firstDay.AddDate(0, 1, 0).Format("2006-01-02")

	// Tasks with assigned_date in the month
	var assignedTasks []models.Task
	if err := database.DB.Where("assigned_date >= ? AND assigned_date <= ?", firstDateStr, lastDateStr).
		Find(&assignedTasks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch tasks"))
		return
	}

	// Tasks with deadline in the month but no assigned_date
	var deadlineTasks []models.Task
	if err := database.DB.Where("(assigned_date IS NULL OR assigned_date = '') AND deadline >= ? AND deadline < ?",
		firstDateStr, nextMonthStr).
		Find(&deadlineTasks).Error; err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("INTERNAL_ERROR", "Failed to fetch deadline tasks"))
		return
	}

	// Aggregate by date
	type dayAgg struct {
		tasks         []models.Task
		hasDeadline   bool
		categoriesMap map[string]bool
	}
	aggByDate := make(map[string]*dayAgg)

	addTask := func(dateStr string, t models.Task, fromDeadline bool) {
		agg, ok := aggByDate[dateStr]
		if !ok {
			agg = &dayAgg{categoriesMap: make(map[string]bool)}
			aggByDate[dateStr] = agg
		}
		agg.tasks = append(agg.tasks, t)
		if fromDeadline || t.Deadline != nil {
			dlStr := ""
			if t.Deadline != nil {
				dlStr = t.Deadline.Format("2006-01-02")
			}
			if dlStr == dateStr {
				agg.hasDeadline = true
			}
		}
		agg.categoriesMap[string(t.Category)] = true
	}

	for _, t := range assignedTasks {
		if t.AssignedDate != nil {
			hasDeadlineOnDay := false
			if t.Deadline != nil && t.Deadline.Format("2006-01-02") == *t.AssignedDate {
				hasDeadlineOnDay = true
			}
			addTask(*t.AssignedDate, t, hasDeadlineOnDay)
		}
	}
	for _, t := range deadlineTasks {
		if t.Deadline != nil {
			dateStr := t.Deadline.Format("2006-01-02")
			addTask(dateStr, t, true)
		}
	}

	// Build response - only days with tasks
	days := make([]models.MonthlyDayData, 0)
	numDays := lastDay.Day()
	for d := 1; d <= numDays; d++ {
		dateStr := fmt.Sprintf("%04d-%02d-%02d", year, month, d)
		agg, ok := aggByDate[dateStr]
		if !ok {
			continue
		}

		var totalEstimated, completedCount int
		for _, t := range agg.tasks {
			if t.EstimatedMinutes != nil {
				totalEstimated += *t.EstimatedMinutes
			}
			if t.Status == models.StatusDone {
				completedCount++
			}
		}

		categories := make([]string, 0, len(agg.categoriesMap))
		for cat := range agg.categoriesMap {
			categories = append(categories, cat)
		}

		days = append(days, models.MonthlyDayData{
			Date:                  dateStr,
			TaskCount:             len(agg.tasks),
			CompletedCount:        completedCount,
			HasDeadline:           agg.hasDeadline,
			Categories:            categories,
			TotalEstimatedMinutes: totalEstimated,
		})
	}

	c.JSON(http.StatusOK, models.MonthlyViewResponse{
		Year:  year,
		Month: month,
		Days:  days,
	})
}
