package services

import (
	"math"
	"testing"
	"time"

	"orderly-backend/models"
	"orderly-backend/testutil"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ---------------------------------------------------------------------------
// calcDeadlineUrgency
// ---------------------------------------------------------------------------

func TestCalcDeadlineUrgency(t *testing.T) {
	now := time.Now()

	tests := []struct {
		name     string
		deadline *time.Time
		wantMin  float64
		wantMax  float64
	}{
		{"nil deadline", nil, 0.3, 0.3},
		{"overdue by 5 days", timePtr(now.Add(-5 * 24 * time.Hour)), 1.0, 1.0},
		{"due today", timePtr(now.Add(1 * time.Hour)), 0.95, 1.0},
		{"due in 15 days", timePtr(now.Add(15 * 24 * time.Hour)), 0.45, 0.55},
		{"due in 30+ days", timePtr(now.Add(35 * 24 * time.Hour)), 0.0, 0.0},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			task := &models.Task{Deadline: tt.deadline}
			got := calcDeadlineUrgency(task)
			assert.GreaterOrEqual(t, got, tt.wantMin, "score should be >= %f", tt.wantMin)
			assert.LessOrEqual(t, got, tt.wantMax, "score should be <= %f", tt.wantMax)
		})
	}
}

// ---------------------------------------------------------------------------
// calcBlockingScore
// ---------------------------------------------------------------------------

func TestCalcBlockingScore(t *testing.T) {
	assert.Equal(t, 1.0, calcBlockingScore(&models.Task{IsBlockingOthers: true}))
	assert.Equal(t, 0.0, calcBlockingScore(&models.Task{IsBlockingOthers: false}))
}

// ---------------------------------------------------------------------------
// calcVolumeFit
// ---------------------------------------------------------------------------

func TestCalcVolumeFit(t *testing.T) {
	tests := []struct {
		cost models.ConcentrationCost
		want float64
	}{
		{models.ConcentrationCostLow, 1.0},
		{models.ConcentrationCostMedium, 0.6},
		{models.ConcentrationCostHigh, 0.3},
		{"unknown", 0.6}, // default
	}
	for _, tt := range tests {
		t.Run(string(tt.cost), func(t *testing.T) {
			task := &models.Task{ConcentrationCost: tt.cost}
			assert.Equal(t, tt.want, calcVolumeFit(task))
		})
	}
}

// ---------------------------------------------------------------------------
// calcDependencyScore
// ---------------------------------------------------------------------------

func TestCalcDependencyScore(t *testing.T) {
	db := testutil.SetupTestDB(t)

	// Create a task with no dependents
	task := models.Task{Title: "Base", Category: models.CategoryImplementationBackend}
	db.Create(&task)
	assert.Equal(t, 0.0, calcDependencyScore(db, &task))

	// Create 1 dependent
	dep1 := models.Task{Title: "Dep1", Category: models.CategoryImplementationBackend, DependencyTaskID: &task.ID}
	db.Create(&dep1)
	score1 := calcDependencyScore(db, &task)
	assert.InDelta(t, 0.5, score1, 0.001) // 1/(1+1)

	// Create 4 more dependents (total 5)
	for i := 2; i <= 5; i++ {
		db.Create(&models.Task{
			Title:            "Dep",
			Category:         models.CategoryImplementationBackend,
			DependencyTaskID: &task.ID,
		})
	}
	score5 := calcDependencyScore(db, &task)
	assert.InDelta(t, 5.0/6.0, score5, 0.001) // 5/(5+1)
}

// ---------------------------------------------------------------------------
// CalculatePriorityScore (integration)
// ---------------------------------------------------------------------------

func TestCalculatePriorityScore(t *testing.T) {
	db := testutil.SetupTestDB(t)

	now := time.Now()
	deadline := now.Add(7 * 24 * time.Hour)

	task := &models.Task{
		Title:             "Priority test",
		Category:          models.CategoryImplementationBackend,
		Deadline:          &deadline,
		IsBlockingOthers:  true,
		ConcentrationCost: models.ConcentrationCostHigh,
	}
	db.Create(task)

	// Create 2 dependents
	db.Create(&models.Task{Title: "Dep1", Category: models.CategoryImplementationBackend, DependencyTaskID: &task.ID})
	db.Create(&models.Task{Title: "Dep2", Category: models.CategoryImplementationBackend, DependencyTaskID: &task.ID})

	score := CalculatePriorityScore(db, task)

	// Manually compute expected:
	// deadlineUrgency ≈ 1.0 - (7/30) ≈ 0.7667
	// blockingScore = 1.0
	// dependencyScore = 2/(2+1) ≈ 0.6667
	// volumeFit = 0.3
	// weighted = 0.7667*0.35 + 1.0*0.30 + 0.6667*0.20 + 0.3*0.15
	//          ≈ 0.2683 + 0.30 + 0.1333 + 0.045
	//          ≈ 0.7466
	require.Greater(t, score, 0.0)
	require.Less(t, score, 1.0)

	// Verify rounding to 4 decimal places
	assert.Equal(t, score, math.Round(score*10000)/10000)
}

func TestRecalculateAllPriorities(t *testing.T) {
	db := testutil.SetupTestDB(t)

	// Create 3 tasks: 2 todo, 1 done
	db.Create(&models.Task{Title: "T1", Category: models.CategoryRoutine, Status: models.StatusTodo})
	db.Create(&models.Task{Title: "T2", Category: models.CategoryRoutine, Status: models.StatusTodo})
	db.Create(&models.Task{Title: "T3", Category: models.CategoryRoutine, Status: models.StatusDone})

	count, err := RecalculateAllPriorities(db)
	require.NoError(t, err)
	assert.Equal(t, int64(2), count, "should only recalculate non-done tasks")
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

func timePtr(t time.Time) *time.Time {
	return &t
}
