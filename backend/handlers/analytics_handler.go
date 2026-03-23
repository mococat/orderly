package handlers

import (
	"math"
	"net/http"
	"sort"
	"strconv"
	"time"

	"orderly-backend/database"
	"orderly-backend/models"

	"github.com/gin-gonic/gin"
)

// periodRange computes start/end dates for day/week/month periods.
func periodRange(period string, date time.Time) (start, end time.Time) {
	switch period {
	case "day":
		start = date
		end = date
	case "month":
		start = time.Date(date.Year(), date.Month(), 1, 0, 0, 0, 0, date.Location())
		end = start.AddDate(0, 1, -1)
	default: // week: Monday-Sunday
		weekday := int(date.Weekday())
		if weekday == 0 {
			weekday = 7
		}
		start = date.AddDate(0, 0, -(weekday - 1))
		end = start.AddDate(0, 0, 6)
	}
	return
}

func parseDate(s string) (time.Time, error) {
	return time.Parse("2006-01-02", s)
}

func formatDate(t time.Time) string {
	return t.Format("2006-01-02")
}

// AnalyticsSummary handles GET /api/analytics/summary
func AnalyticsSummary(c *gin.Context) {
	period := c.DefaultQuery("period", "week")
	dateStr := c.DefaultQuery("date", formatDate(time.Now()))

	date, err := parseDate(dateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid date format"))
		return
	}

	start, end := periodRange(period, date)
	startStr := formatDate(start)
	endStr := formatDate(end)

	var tasks []models.Task
	database.DB.Where(
		"(assigned_date BETWEEN ? AND ?) OR (completed_at BETWEEN ? AND ?)",
		startStr, endStr,
		startStr+" 00:00:00", endStr+" 23:59:59",
	).Find(&tasks)

	totalTasks := len(tasks)
	completedTasks := 0
	totalEstimated := 0
	totalActual := 0
	blockedTasks := 0

	for _, t := range tasks {
		if t.Status == models.StatusDone {
			completedTasks++
		}
		if t.EstimatedMinutes != nil {
			totalEstimated += *t.EstimatedMinutes
		}
		if t.ActualMinutes != nil {
			totalActual += *t.ActualMinutes
		}
		if t.IsBlockingOthers && t.Status != models.StatusDone {
			blockedTasks++
		}
	}

	var completionRate float64
	if totalTasks > 0 {
		completionRate = float64(completedTasks) / float64(totalTasks)
	}

	var estimationAccuracy float64
	if totalEstimated > 0 {
		accuracy := 1.0 - math.Abs(float64(totalActual)-float64(totalEstimated))/float64(totalEstimated)
		estimationAccuracy = math.Max(0, math.Min(1, accuracy))
	}

	days := end.Sub(start).Hours()/24 + 1
	var avgTasksPerDay float64
	if days > 0 {
		avgTasksPerDay = math.Round(float64(totalTasks)/days*100) / 100
	}

	c.JSON(http.StatusOK, models.AnalyticsSummaryResponse{
		Period:                period,
		StartDate:             startStr,
		EndDate:               endStr,
		TotalTasks:            totalTasks,
		CompletedTasks:        completedTasks,
		CompletionRate:        math.Round(completionRate*100) / 100,
		TotalEstimatedMinutes: totalEstimated,
		TotalActualMinutes:    totalActual,
		EstimationAccuracy:    math.Round(estimationAccuracy*100) / 100,
		AvgTasksPerDay:        avgTasksPerDay,
		BlockedTasks:          blockedTasks,
	})
}

// AnalyticsCategoryBreakdown handles GET /api/analytics/category-breakdown
func AnalyticsCategoryBreakdown(c *gin.Context) {
	period := c.DefaultQuery("period", "week")
	dateStr := c.DefaultQuery("date", formatDate(time.Now()))

	date, err := parseDate(dateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid date format"))
		return
	}

	start, end := periodRange(period, date)
	startStr := formatDate(start)
	endStr := formatDate(end)

	var tasks []models.Task
	database.DB.Where(
		"(assigned_date BETWEEN ? AND ?) OR (completed_at BETWEEN ? AND ?)",
		startStr, endStr,
		startStr+" 00:00:00", endStr+" 23:59:59",
	).Find(&tasks)

	type catData struct {
		taskCount      int
		completedCount int
		estimatedMin   int
		actualMin      int
	}

	catMap := make(map[string]*catData)
	totalActualAll := 0

	for _, t := range tasks {
		cat := string(t.Category)
		d, ok := catMap[cat]
		if !ok {
			d = &catData{}
			catMap[cat] = d
		}
		d.taskCount++
		if t.Status == models.StatusDone {
			d.completedCount++
		}
		if t.EstimatedMinutes != nil {
			d.estimatedMin += *t.EstimatedMinutes
		}
		if t.ActualMinutes != nil {
			d.actualMin += *t.ActualMinutes
			totalActualAll += *t.ActualMinutes
		}
	}

	categories := make([]models.CategoryBreakdownItem, 0, len(catMap))
	for cat, d := range catMap {
		var pct float64
		if totalActualAll > 0 {
			pct = math.Round(float64(d.actualMin)/float64(totalActualAll)*100) / 100
		}
		categories = append(categories, models.CategoryBreakdownItem{
			Category:       cat,
			TaskCount:      d.taskCount,
			CompletedCount: d.completedCount,
			EstimatedMin:   d.estimatedMin,
			ActualMin:      d.actualMin,
			Percentage:     pct,
		})
	}

	sort.Slice(categories, func(i, j int) bool {
		return categories[i].ActualMin > categories[j].ActualMin
	})

	c.JSON(http.StatusOK, models.CategoryBreakdownResponse{
		Period:     period,
		Categories: categories,
	})
}

// AnalyticsEstimationTrend handles GET /api/analytics/estimation-trend
func AnalyticsEstimationTrend(c *gin.Context) {
	daysStr := c.DefaultQuery("days", "14")
	days, err := strconv.Atoi(daysStr)
	if err != nil || days <= 0 {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid days parameter"))
		return
	}

	now := time.Now()
	startDate := now.AddDate(0, 0, -(days - 1))
	startStr := formatDate(startDate)
	endStr := formatDate(now)

	var tasks []models.Task
	database.DB.Where(
		"status = ? AND completed_at BETWEEN ? AND ? AND estimated_minutes IS NOT NULL AND actual_minutes IS NOT NULL",
		models.StatusDone,
		startStr+" 00:00:00", endStr+" 23:59:59",
	).Find(&tasks)

	type dayData struct {
		estimated int
		actual    int
		count     int
	}
	dayMap := make(map[string]*dayData)

	for _, t := range tasks {
		if t.CompletedAt == nil || t.EstimatedMinutes == nil || t.ActualMinutes == nil {
			continue
		}
		dateKey := formatDate(*t.CompletedAt)
		d, ok := dayMap[dateKey]
		if !ok {
			d = &dayData{}
			dayMap[dateKey] = d
		}
		d.estimated += *t.EstimatedMinutes
		d.actual += *t.ActualMinutes
		d.count++
	}

	trend := make([]models.EstimationTrendDay, 0, len(dayMap))
	for dateKey, d := range dayMap {
		var accuracy float64
		if d.estimated > 0 {
			accuracy = 1.0 - math.Abs(float64(d.actual)-float64(d.estimated))/float64(d.estimated)
			accuracy = math.Max(0, math.Min(1, accuracy))
		}
		trend = append(trend, models.EstimationTrendDay{
			Date:             dateKey,
			EstimatedMinutes: d.estimated,
			ActualMinutes:    d.actual,
			Accuracy:         math.Round(accuracy*100) / 100,
			TaskCount:        d.count,
		})
	}

	sort.Slice(trend, func(i, j int) bool {
		return trend[i].Date < trend[j].Date
	})

	c.JSON(http.StatusOK, models.EstimationTrendResponse{
		Days:  days,
		Trend: trend,
	})
}

// AnalyticsBottlenecks handles GET /api/analytics/bottlenecks
func AnalyticsBottlenecks(c *gin.Context) {
	period := c.DefaultQuery("period", "week")
	dateStr := c.DefaultQuery("date", formatDate(time.Now()))

	date, err := parseDate(dateStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "Invalid date format"))
		return
	}

	start, end := periodRange(period, date)
	startStr := formatDate(start)
	endStr := formatDate(end)

	var tasks []models.Task
	database.DB.Where(
		"status = ? AND estimated_minutes IS NOT NULL AND actual_minutes IS NOT NULL AND "+
			"((assigned_date BETWEEN ? AND ?) OR (completed_at BETWEEN ? AND ?))",
		models.StatusDone,
		startStr, endStr,
		startStr+" 00:00:00", endStr+" 23:59:59",
	).Find(&tasks)

	bottlenecks := make([]models.BottleneckItem, 0)
	totalOverrun := 0
	categoryOverrun := make(map[string]int)

	for _, t := range tasks {
		if t.EstimatedMinutes == nil || t.ActualMinutes == nil {
			continue
		}
		overrun := *t.ActualMinutes - *t.EstimatedMinutes
		if overrun <= 0 {
			continue
		}

		note := ""
		if t.BottleneckNote != nil {
			note = *t.BottleneckNote
		}

		var overrunPct float64
		if *t.EstimatedMinutes > 0 {
			overrunPct = math.Round(float64(overrun)/float64(*t.EstimatedMinutes)*100) / 100
		}

		bottlenecks = append(bottlenecks, models.BottleneckItem{
			TaskID:            t.ID,
			TaskTitle:         t.Title,
			Category:          string(t.Category),
			EstimatedMinutes:  *t.EstimatedMinutes,
			ActualMinutes:     *t.ActualMinutes,
			OverrunMinutes:    overrun,
			OverrunPercentage: overrunPct,
			BottleneckNote:    note,
		})

		totalOverrun += overrun
		categoryOverrun[string(t.Category)] += overrun
	}

	sort.Slice(bottlenecks, func(i, j int) bool {
		return bottlenecks[i].OverrunMinutes > bottlenecks[j].OverrunMinutes
	})

	mostOverrunCategory := ""
	maxOverrun := 0
	for cat, ov := range categoryOverrun {
		if ov > maxOverrun {
			maxOverrun = ov
			mostOverrunCategory = cat
		}
	}

	c.JSON(http.StatusOK, models.BottlenecksResponse{
		Period:              period,
		Bottlenecks:         bottlenecks,
		TotalOverrunMinutes: totalOverrun,
		MostOverrunCategory: mostOverrunCategory,
	})
}
