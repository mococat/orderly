package services

import (
	"math"
	"time"

	"orderly-backend/models"

	"gorm.io/gorm"
)

const (
	WeightDeadline   = 0.35
	WeightBlocking   = 0.30
	WeightDependency = 0.20
	WeightVolumeFit  = 0.15
)

// CalculatePriorityScore computes the priority score for a single task.
func CalculatePriorityScore(db *gorm.DB, task *models.Task) float64 {
	deadlineUrgency := calcDeadlineUrgency(task)
	blockingScore := calcBlockingScore(task)
	dependencyScore := calcDependencyScore(db, task)
	volumeFit := calcVolumeFit(task)

	score := deadlineUrgency*WeightDeadline +
		blockingScore*WeightBlocking +
		dependencyScore*WeightDependency +
		volumeFit*WeightVolumeFit

	// Round to 4 decimal places
	return math.Round(score*10000) / 10000
}

// RecalculateAllPriorities recalculates priority scores for all non-done tasks.
func RecalculateAllPriorities(db *gorm.DB) (int64, error) {
	var tasks []models.Task
	result := db.Where("status != ?", models.StatusDone).Find(&tasks)
	if result.Error != nil {
		return 0, result.Error
	}

	var updatedCount int64
	for _, task := range tasks {
		newScore := CalculatePriorityScore(db, &task)
		if err := db.Model(&task).Update("priority_score", newScore).Error; err != nil {
			return updatedCount, err
		}
		updatedCount++
	}

	return updatedCount, nil
}

// calcDeadlineUrgency returns 0.0-1.0 based on how close the deadline is.
// 1.0 if overdue, scales linearly from 1.0 (0 days) to 0.0 (30+ days).
// If no deadline, returns 0.3.
func calcDeadlineUrgency(task *models.Task) float64 {
	if task.Deadline == nil {
		return 0.3
	}

	now := time.Now()
	daysUntil := task.Deadline.Sub(now).Hours() / 24.0

	if daysUntil <= 0 {
		return 1.0
	}
	if daysUntil >= 30 {
		return 0.0
	}

	return 1.0 - (daysUntil / 30.0)
}

// calcBlockingScore returns 1.0 if the task is blocking others, else 0.0.
func calcBlockingScore(task *models.Task) float64 {
	if task.IsBlockingOthers {
		return 1.0
	}
	return 0.0
}

// calcDependencyScore returns a normalized count of tasks that depend on this task.
// Normalized: count / (count + 1) to keep in 0.0-1.0 range.
func calcDependencyScore(db *gorm.DB, task *models.Task) float64 {
	var count int64
	db.Model(&models.Task{}).Where("dependency_task_id = ?", task.ID).Count(&count)

	if count == 0 {
		return 0.0
	}

	return float64(count) / (float64(count) + 1.0)
}

// calcVolumeFit returns an inverse of concentration_cost.
// low=1.0, medium=0.6, high=0.3
func calcVolumeFit(task *models.Task) float64 {
	switch task.ConcentrationCost {
	case models.ConcentrationCostLow:
		return 1.0
	case models.ConcentrationCostMedium:
		return 0.6
	case models.ConcentrationCostHigh:
		return 0.3
	default:
		return 0.6
	}
}
