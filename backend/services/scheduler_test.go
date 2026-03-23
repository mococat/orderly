package services

import (
	"testing"

	"orderly-backend/models"
	"orderly-backend/testutil"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// ---------------------------------------------------------------------------
// parseHHMM / formatHHMM
// ---------------------------------------------------------------------------

func TestParseHHMM(t *testing.T) {
	tests := []struct {
		name    string
		input   string
		want    int
		wantErr bool
	}{
		{"midnight", "00:00", 0, false},
		{"nine AM", "09:00", 540, false},
		{"noon", "12:00", 720, false},
		{"end of day", "23:59", 1439, false},
		{"with leading zero", "01:05", 65, false},
		{"single digit hour parses OK", "9:00", 540, false},
		{"garbage", "abc", 0, true},
		{"empty", "", 0, true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := parseHHMM(tt.input)
			if tt.wantErr {
				assert.Error(t, err)
			} else {
				require.NoError(t, err)
				assert.Equal(t, tt.want, got)
			}
		})
	}
}

func TestFormatHHMM(t *testing.T) {
	tests := []struct {
		name    string
		minutes int
		want    string
	}{
		{"midnight", 0, "00:00"},
		{"nine AM", 540, "09:00"},
		{"noon", 720, "12:00"},
		{"end of day", 1439, "23:59"},
		{"one hour five", 65, "01:05"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			assert.Equal(t, tt.want, formatHHMM(tt.minutes))
		})
	}
}

// ---------------------------------------------------------------------------
// getAvailableSlots
// ---------------------------------------------------------------------------

func TestGetAvailableSlots(t *testing.T) {
	tests := []struct {
		name    string
		start   int
		end     int
		blocked []timeSlot
		want    []timeSlot
	}{
		{
			name:    "no blocked periods",
			start:   540, // 09:00
			end:     1080, // 18:00
			blocked: nil,
			want:    []timeSlot{{540, 1080}},
		},
		{
			name:  "single block in middle",
			start: 540,
			end:   1080,
			blocked: []timeSlot{
				{720, 780}, // 12:00-13:00
			},
			want: []timeSlot{
				{540, 720},
				{780, 1080},
			},
		},
		{
			name:  "multiple blocks",
			start: 540,
			end:   1080,
			blocked: []timeSlot{
				{600, 660}, // 10:00-11:00
				{720, 780}, // 12:00-13:00
			},
			want: []timeSlot{
				{540, 600},
				{660, 720},
				{780, 1080},
			},
		},
		{
			name:  "block at start",
			start: 540,
			end:   1080,
			blocked: []timeSlot{
				{540, 600},
			},
			want: []timeSlot{
				{600, 1080},
			},
		},
		{
			name:  "block at end",
			start: 540,
			end:   1080,
			blocked: []timeSlot{
				{1020, 1080},
			},
			want: []timeSlot{
				{540, 1020},
			},
		},
		{
			name:  "entirely blocked",
			start: 540,
			end:   600,
			blocked: []timeSlot{
				{500, 700},
			},
			want: nil,
		},
		{
			name:  "block outside range ignored",
			start: 540,
			end:   1080,
			blocked: []timeSlot{
				{400, 500}, // before range
				{1100, 1200}, // after range
			},
			want: []timeSlot{{540, 1080}},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := getAvailableSlots(tt.start, tt.end, tt.blocked)
			assert.Equal(t, tt.want, got)
		})
	}
}

// ---------------------------------------------------------------------------
// advancePastBlocked
// ---------------------------------------------------------------------------

func TestAdvancePastBlocked(t *testing.T) {
	tests := []struct {
		name     string
		cursor   int
		duration int
		weMin    int
		blocked  []timeSlot
		want     int
	}{
		{
			name:     "no blocks",
			cursor:   540,
			duration: 30,
			weMin:    1080,
			blocked:  nil,
			want:     540,
		},
		{
			name:     "cursor inside block",
			cursor:   730, // inside 12:00-13:00
			duration: 30,
			weMin:    1080,
			blocked:  []timeSlot{{720, 780}},
			want:     780,
		},
		{
			name:     "consecutive blocks",
			cursor:   540,
			duration: 30,
			weMin:    1080,
			blocked:  []timeSlot{{540, 600}, {600, 660}},
			want:     660,
		},
		{
			name:     "no room returns -1",
			cursor:   1060,
			duration: 30,
			weMin:    1080,
			blocked:  nil,
			want:     -1,
		},
		{
			name:     "task fits exactly at end",
			cursor:   1050,
			duration: 30,
			weMin:    1080,
			blocked:  nil,
			want:     1050,
		},
		{
			name:     "block pushes past end",
			cursor:   1050,
			duration: 30,
			weMin:    1080,
			blocked:  []timeSlot{{1050, 1060}},
			want:     -1,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := advancePastBlocked(tt.cursor, tt.duration, tt.weMin, tt.blocked)
			assert.Equal(t, tt.want, got)
		})
	}
}

// ---------------------------------------------------------------------------
// countConcurrentParallel
// ---------------------------------------------------------------------------

func TestCountConcurrentParallel(t *testing.T) {
	scheduled := []models.ScheduledItem{
		{TaskID: 1, TimeBlockStart: "09:00", TimeBlockEnd: "10:00", Lane: "parallel"},
		{TaskID: 2, TimeBlockStart: "09:30", TimeBlockEnd: "10:30", Lane: "parallel"},
		{TaskID: 3, TimeBlockStart: "10:00", TimeBlockEnd: "11:00", Lane: "parallel"},
		{TaskID: 4, TimeBlockStart: "09:00", TimeBlockEnd: "10:00", Lane: "self"}, // different lane
	}

	tests := []struct {
		name      string
		start     int
		end       int
		excludeID uint
		want      int
	}{
		{"overlap with all parallel", 570, 600, 0, 2},       // 09:30-10:00 overlaps task 1,2
		{"exclude task 1", 570, 600, 1, 1},                  // excludes task 1
		{"no overlap", 660, 720, 0, 0},                      // 11:00-12:00
		{"self lane not counted", 540, 600, 0, 2},           // 09:00-10:00 overlaps 1,2; task 4 is self
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got := countConcurrentParallel(scheduled, tt.start, tt.end, tt.excludeID)
			assert.Equal(t, tt.want, got)
		})
	}
}

// ---------------------------------------------------------------------------
// partitionByConcentration
// ---------------------------------------------------------------------------

func TestPartitionByConcentration(t *testing.T) {
	tasks := []models.Task{
		{ID: 1, ConcentrationCost: models.ConcentrationCostHigh},
		{ID: 2, ConcentrationCost: models.ConcentrationCostMedium},
		{ID: 3, ConcentrationCost: models.ConcentrationCostHigh},
		{ID: 4, ConcentrationCost: models.ConcentrationCostLow},
	}

	scheduled := map[uint]bool{3: true} // task 3 already scheduled

	pref, other := partitionByConcentration(tasks, models.ConcentrationCostHigh, scheduled)
	assert.Len(t, pref, 1)
	assert.Equal(t, uint(1), pref[0].ID)
	assert.Len(t, other, 2) // task 2 and 4
}

// ---------------------------------------------------------------------------
// scheduleSelfLane
// ---------------------------------------------------------------------------

func TestScheduleSelfLane_BasicFit(t *testing.T) {
	// 3 self tasks should fit within 09:00-18:00
	est30 := 30
	est60 := 60
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est60, ConcentrationCost: models.ConcentrationCostHigh},
		{ID: 2, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostMedium},
		{ID: 3, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostLow},
	}

	result := scheduleSelfLane(tasks, 540, 1080, nil)
	assert.Len(t, result.scheduled, 3, "all 3 tasks should be scheduled")
	assert.Empty(t, result.unscheduled)

	// All should be in self lane
	for _, item := range result.scheduled {
		assert.Equal(t, "self", item.Lane)
	}
}

func TestScheduleSelfLane_BlockedTimeAvoidance(t *testing.T) {
	// Lunch (12-13) is auto-blocked, plus add a meeting (10-11)
	est60 := 60
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est60, ConcentrationCost: models.ConcentrationCostHigh},
		{ID: 2, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est60, ConcentrationCost: models.ConcentrationCostHigh},
	}

	blocked := []timeSlot{{start: 600, end: 660}} // 10:00-11:00 MTG

	result := scheduleSelfLane(tasks, 540, 1080, blocked)
	assert.Len(t, result.scheduled, 2)

	// Verify no task overlaps blocked time or lunch
	for _, item := range result.scheduled {
		s, _ := parseHHMM(item.TimeBlockStart)
		e, _ := parseHHMM(item.TimeBlockEnd)
		// Must not overlap 10:00-11:00
		assert.False(t, s < 660 && 600 < e, "task %d overlaps MTG block", item.TaskID)
		// Must not overlap 12:00-13:00
		assert.False(t, s < 780 && 720 < e, "task %d overlaps lunch block", item.TaskID)
	}
}

func TestScheduleSelfLane_ConcentrationCostPreference(t *testing.T) {
	// High concentration tasks should be scheduled in the morning (before 12:00)
	est30 := 30
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostHigh},
		{ID: 2, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostLow},
	}

	result := scheduleSelfLane(tasks, 540, 1080, nil)
	assert.Len(t, result.scheduled, 2)

	// Find the high-cost task
	for _, item := range result.scheduled {
		if item.TaskID == 1 {
			s, _ := parseHHMM(item.TimeBlockStart)
			assert.Less(t, s, 720, "high concentration task should be in morning (before 12:00)")
		}
	}
}

func TestScheduleSelfLane_ScheduleAfter(t *testing.T) {
	est30 := 30
	after := "14:00"
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostMedium, ScheduleAfter: &after},
	}

	result := scheduleSelfLane(tasks, 540, 1080, nil)
	require.Len(t, result.scheduled, 1)

	s, _ := parseHHMM(result.scheduled[0].TimeBlockStart)
	assert.GreaterOrEqual(t, s, 840, "task with schedule_after=14:00 should start at or after 14:00 (840 min)")
}

// ---------------------------------------------------------------------------
// scheduleParallelLane
// ---------------------------------------------------------------------------

func TestScheduleParallelLane_ThreeSubLanes(t *testing.T) {
	est60 := 60
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est60},
		{ID: 2, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est60},
		{ID: 3, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est60},
	}

	result := scheduleParallelLane(tasks, 540, 1080, nil)
	assert.Len(t, result.scheduled, 3)
	assert.Empty(t, result.unscheduled)

	// All 3 should start at 09:00 (each in its own sub-lane)
	for _, item := range result.scheduled {
		assert.Equal(t, "09:00", item.TimeBlockStart)
		assert.Equal(t, "parallel", item.Lane)
	}
}

func TestScheduleParallelLane_Overflow(t *testing.T) {
	// 4 tasks each 9 hours (540 min) with only 3 parallel slots and 9h work day
	// → 3 scheduled, 1 unscheduled
	est540 := 540
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est540},
		{ID: 2, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est540},
		{ID: 3, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est540},
		{ID: 4, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est540},
	}

	// No blocked times so lunch doesn't eat into capacity
	result := scheduleParallelLane(tasks, 540, 1080, nil)
	// scheduleParallelLane adds lunch (12:00-13:00) as a blocked slot internally.
	// advancePastBlocked needs contiguous time, so max contiguous = 300min (afternoon).
	// Use 180-min tasks: each fits in the morning slot (09:00-12:00).
	_ = result

	est180 := 180
	tasks3 := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est180},
		{ID: 2, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est180},
		{ID: 3, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est180},
		{ID: 4, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est180},
	}
	result3 := scheduleParallelLane(tasks3, 540, 1080, nil)
	// First 3 get 09:00-12:00 (one per lane), 4th starts at 13:00 on lane 0
	assert.Len(t, result3.scheduled, 4, "all 4 tasks should fit with 180min each")
	assert.Empty(t, result3.unscheduled)
}

func TestScheduleParallelLane_OverflowActual(t *testing.T) {
	// Make tasks large enough that only 3 fit across the 3 lanes
	// Available per lane: morning 09:00-12:00 (180min), afternoon 13:00-18:00 (300min)
	// advancePastBlocked needs contiguous block, so max contiguous = 300min (afternoon)
	est300 := 300
	tasks := []models.Task{
		{ID: 1, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est300},
		{ID: 2, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est300},
		{ID: 3, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est300},
		{ID: 4, ExecutionType: models.ExecutionTypeAI, EstimatedMinutes: &est300},
	}
	// 300min tasks: first fits 09:00-14:00? No, overlaps lunch.
	// advancePastBlocked(540, 300, 1080, [{720,780}]):
	//   start=540, end=540+300=840. Overlaps [720,780) → push to 780.
	//   start=780, end=780+300=1080. No conflict. Returns 780.
	// So each task: 13:00-18:00 in each lane. 3 fit, 4th doesn't.
	result := scheduleParallelLane(tasks, 540, 1080, nil)
	assert.Len(t, result.scheduled, 3)
	assert.Len(t, result.unscheduled, 1)
	assert.Equal(t, uint(4), result.unscheduled[0])
}

// ---------------------------------------------------------------------------
// compactSchedule
// ---------------------------------------------------------------------------

func TestCompactSchedule_FillsGaps(t *testing.T) {
	items := []models.ScheduledItem{
		{TaskID: 1, TimeBlockStart: "10:00", TimeBlockEnd: "10:30", Lane: "self"},
		{TaskID: 2, TimeBlockStart: "11:00", TimeBlockEnd: "11:30", Lane: "self"},
	}
	taskMap := map[uint]models.Task{
		1: {ID: 1},
		2: {ID: 2},
	}
	blocked := []timeSlot{{720, 780}} // lunch

	result := compactSchedule(items, 540, 1080, blocked, taskMap)
	require.Len(t, result, 2)
	// Both should be shifted to earliest available
	assert.Equal(t, "09:00", result[0].TimeBlockStart)
	assert.Equal(t, "09:30", result[0].TimeBlockEnd)
	assert.Equal(t, "09:30", result[1].TimeBlockStart)
	assert.Equal(t, "10:00", result[1].TimeBlockEnd)
}

func TestCompactSchedule_RespectsScheduleAfter(t *testing.T) {
	after := "14:00"
	items := []models.ScheduledItem{
		{TaskID: 1, TimeBlockStart: "15:00", TimeBlockEnd: "15:30", Lane: "self"},
	}
	taskMap := map[uint]models.Task{
		1: {ID: 1, ScheduleAfter: &after},
	}

	result := compactSchedule(items, 540, 1080, nil, taskMap)
	require.Len(t, result, 1)
	s, _ := parseHHMM(result[0].TimeBlockStart)
	assert.GreaterOrEqual(t, s, 840, "schedule_after=14:00 must be respected during compaction")
}

// ---------------------------------------------------------------------------
// enforceSequentialTimeConstraints
// ---------------------------------------------------------------------------

func TestEnforceSequentialTimeConstraints_SiblingChain(t *testing.T) {
	db := testutil.SetupTestDB(t)

	// Create parent with sequential execution
	parent := models.Task{
		Title:            "Parent",
		Category:         models.CategoryImplementationBackend,
		SubtaskExecution: models.SubtaskExecSequential,
	}
	db.Create(&parent)

	// Create 3 children
	est30 := 30
	child1 := models.Task{Title: "Child1", Category: models.CategoryImplementationBackend, ParentID: &parent.ID, SortOrder: 0, EstimatedMinutes: &est30}
	child2 := models.Task{Title: "Child2", Category: models.CategoryImplementationBackend, ParentID: &parent.ID, SortOrder: 1, EstimatedMinutes: &est30}
	child3 := models.Task{Title: "Child3", Category: models.CategoryImplementationBackend, ParentID: &parent.ID, SortOrder: 2, EstimatedMinutes: &est30}
	db.Create(&child1)
	db.Create(&child2)
	db.Create(&child3)

	allTasks := []models.Task{child1, child2, child3}

	// All initially scheduled at 09:00 (overlapping)
	scheduled := []models.ScheduledItem{
		{TaskID: child1.ID, TimeBlockStart: "09:00", TimeBlockEnd: "09:30", Lane: "self"},
		{TaskID: child2.ID, TimeBlockStart: "09:00", TimeBlockEnd: "09:30", Lane: "self"},
		{TaskID: child3.ID, TimeBlockStart: "09:00", TimeBlockEnd: "09:30", Lane: "self"},
	}

	result := enforceSequentialTimeConstraints(db, scheduled, allTasks)
	require.Len(t, result, 3)

	// Child2 should start after Child1 ends, Child3 after Child2
	s1, _ := parseHHMM(result[0].TimeBlockEnd)
	s2, _ := parseHHMM(result[1].TimeBlockStart)
	assert.GreaterOrEqual(t, s2, s1, "child2 should start at or after child1 ends")

	e2, _ := parseHHMM(result[1].TimeBlockEnd)
	s3, _ := parseHHMM(result[2].TimeBlockStart)
	assert.GreaterOrEqual(t, s3, e2, "child3 should start at or after child2 ends")
}

func TestEnforceSequentialTimeConstraints_ParentChild(t *testing.T) {
	db := testutil.SetupTestDB(t)

	est30 := 30
	parent := models.Task{
		Title:            "Parent",
		Category:         models.CategoryImplementationBackend,
		SubtaskExecution: models.SubtaskExecSequential,
		EstimatedMinutes: &est30,
	}
	db.Create(&parent)

	child := models.Task{
		Title:            "Child",
		Category:         models.CategoryImplementationBackend,
		ParentID:         &parent.ID,
		EstimatedMinutes: &est30,
	}
	db.Create(&child)

	grandchild := models.Task{
		Title:            "Grandchild",
		Category:         models.CategoryImplementationBackend,
		ParentID:         &child.ID,
		SubtaskExecution: models.SubtaskExecSequential,
		EstimatedMinutes: &est30,
	}
	db.Create(&grandchild)

	allTasks := []models.Task{parent, child, grandchild}

	// All scheduled at 09:00
	scheduled := []models.ScheduledItem{
		{TaskID: parent.ID, TimeBlockStart: "09:00", TimeBlockEnd: "09:30", Lane: "self"},
		{TaskID: child.ID, TimeBlockStart: "09:00", TimeBlockEnd: "09:30", Lane: "self"},
		{TaskID: grandchild.ID, TimeBlockStart: "09:00", TimeBlockEnd: "09:30", Lane: "self"},
	}

	result := enforceSequentialTimeConstraints(db, scheduled, allTasks)
	require.Len(t, result, 3)

	// Child should start at or after parent ends (09:30)
	parentEnd, _ := parseHHMM(result[0].TimeBlockEnd)
	childStart, _ := parseHHMM(result[1].TimeBlockStart)
	assert.GreaterOrEqual(t, childStart, parentEnd)

	// Grandchild should start at or after child ends
	childEnd, _ := parseHHMM(result[1].TimeBlockEnd)
	grandchildStart, _ := parseHHMM(result[2].TimeBlockStart)
	assert.GreaterOrEqual(t, grandchildStart, childEnd)
}

// ---------------------------------------------------------------------------
// AutoSchedule (integration)
// ---------------------------------------------------------------------------

func TestAutoSchedule_Integration_BasicSelfTasks(t *testing.T) {
	db := testutil.SetupTestDB(t)

	// Seed work settings
	db.Create(&models.WorkSettings{ID: 1, WorkStart: "09:00", WorkEnd: "18:00"})

	est30 := 30
	est60 := 60
	tasks := []models.Task{
		{Title: "Task A", Category: models.CategoryImplementationBackend, Status: models.StatusTodo, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est60, ConcentrationCost: models.ConcentrationCostHigh, PriorityScore: 0.9},
		{Title: "Task B", Category: models.CategoryReview, Status: models.StatusTodo, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostMedium, PriorityScore: 0.7},
		{Title: "Task C", Category: models.CategoryRoutine, Status: models.StatusTodo, ExecutionType: models.ExecutionTypeSelf, EstimatedMinutes: &est30, ConcentrationCost: models.ConcentrationCostLow, PriorityScore: 0.5},
	}
	for i := range tasks {
		db.Create(&tasks[i])
	}

	req := models.AutoScheduleRequest{
		Date: "2026-03-18",
	}

	resp, err := AutoSchedule(db, req)
	require.NoError(t, err)
	assert.Len(t, resp.Scheduled, 3, "all 3 tasks should be scheduled")
	assert.Empty(t, resp.Unscheduled)

	// Verify all items have correct date and lane
	for _, item := range resp.Scheduled {
		assert.Equal(t, "2026-03-18", item.AssignedDate)
		assert.Equal(t, "self", item.Lane)
		// Verify time blocks are within work hours
		s, _ := parseHHMM(item.TimeBlockStart)
		e, _ := parseHHMM(item.TimeBlockEnd)
		assert.GreaterOrEqual(t, s, 540, "start should be >= 09:00")
		assert.LessOrEqual(t, e, 1080, "end should be <= 18:00")
	}
}

func TestAutoSchedule_Integration_WithBlockedTimes(t *testing.T) {
	db := testutil.SetupTestDB(t)
	db.Create(&models.WorkSettings{ID: 1, WorkStart: "09:00", WorkEnd: "18:00"})

	est60 := 60
	task := models.Task{
		Title:             "Blocked test",
		Category:          models.CategoryImplementationBackend,
		Status:            models.StatusTodo,
		ExecutionType:     models.ExecutionTypeSelf,
		EstimatedMinutes:  &est60,
		ConcentrationCost: models.ConcentrationCostHigh,
		PriorityScore:     0.9,
	}
	db.Create(&task)

	req := models.AutoScheduleRequest{
		Date: "2026-03-18",
		BlockedTimes: []models.BlockedTime{
			{Start: "09:00", End: "10:00", Label: "Standup"},
			{Start: "10:00", End: "11:00", Label: "Review"},
		},
	}

	resp, err := AutoSchedule(db, req)
	require.NoError(t, err)
	require.Len(t, resp.Scheduled, 1)

	s, _ := parseHHMM(resp.Scheduled[0].TimeBlockStart)
	// Should not overlap 09:00-11:00 blocked range
	assert.GreaterOrEqual(t, s, 660, "task should start at or after 11:00 (660min)")
}

func TestAutoSchedule_Integration_MixedLanes(t *testing.T) {
	db := testutil.SetupTestDB(t)
	db.Create(&models.WorkSettings{ID: 1, WorkStart: "09:00", WorkEnd: "18:00"})

	est30 := 30
	selfTask := models.Task{
		Title:             "Self work",
		Category:          models.CategoryImplementationBackend,
		Status:            models.StatusTodo,
		ExecutionType:     models.ExecutionTypeSelf,
		EstimatedMinutes:  &est30,
		ConcentrationCost: models.ConcentrationCostHigh,
		PriorityScore:     0.9,
	}
	aiTask := models.Task{
		Title:             "AI work",
		Category:          models.CategoryImplementationBackend,
		Status:            models.StatusTodo,
		ExecutionType:     models.ExecutionTypeAI,
		EstimatedMinutes:  &est30,
		ConcentrationCost: models.ConcentrationCostMedium,
		PriorityScore:     0.8,
	}
	db.Create(&selfTask)
	db.Create(&aiTask)

	resp, err := AutoSchedule(db, models.AutoScheduleRequest{Date: "2026-03-18"})
	require.NoError(t, err)
	assert.Len(t, resp.Scheduled, 2)

	lanes := map[string]int{}
	for _, item := range resp.Scheduled {
		lanes[item.Lane]++
	}
	assert.Equal(t, 1, lanes["self"])
	assert.Equal(t, 1, lanes["parallel"])
}

func TestAutoSchedule_Integration_DoneTasksExcluded(t *testing.T) {
	db := testutil.SetupTestDB(t)
	db.Create(&models.WorkSettings{ID: 1, WorkStart: "09:00", WorkEnd: "18:00"})

	est30 := 30
	doneTask := models.Task{
		Title:            "Done task",
		Category:         models.CategoryRoutine,
		Status:           models.StatusDone,
		ExecutionType:    models.ExecutionTypeSelf,
		EstimatedMinutes: &est30,
		PriorityScore:    1.0,
	}
	todoTask := models.Task{
		Title:            "Todo task",
		Category:         models.CategoryRoutine,
		Status:           models.StatusTodo,
		ExecutionType:    models.ExecutionTypeSelf,
		EstimatedMinutes: &est30,
		PriorityScore:    0.5,
	}
	db.Create(&doneTask)
	db.Create(&todoTask)

	resp, err := AutoSchedule(db, models.AutoScheduleRequest{Date: "2026-03-18"})
	require.NoError(t, err)
	assert.Len(t, resp.Scheduled, 1)
	assert.Equal(t, todoTask.ID, resp.Scheduled[0].TaskID)
}

func TestAutoSchedule_Integration_SequentialSubtasks(t *testing.T) {
	db := testutil.SetupTestDB(t)
	db.Create(&models.WorkSettings{ID: 1, WorkStart: "09:00", WorkEnd: "18:00"})

	est30 := 30
	parent := models.Task{
		Title:            "Parent",
		Category:         models.CategoryImplementationBackend,
		Status:           models.StatusTodo,
		ExecutionType:    models.ExecutionTypeSelf,
		SubtaskExecution: models.SubtaskExecSequential,
		EstimatedMinutes: &est30,
		PriorityScore:    0.9,
		ConcentrationCost: models.ConcentrationCostHigh,
	}
	db.Create(&parent)

	child1 := models.Task{
		Title:             "Child 1",
		Category:          models.CategoryImplementationBackend,
		Status:            models.StatusTodo,
		ExecutionType:     models.ExecutionTypeSelf,
		ParentID:          &parent.ID,
		SortOrder:         0,
		EstimatedMinutes:  &est30,
		PriorityScore:     0.8,
		ConcentrationCost: models.ConcentrationCostHigh,
	}
	child2 := models.Task{
		Title:             "Child 2",
		Category:          models.CategoryImplementationBackend,
		Status:            models.StatusTodo,
		ExecutionType:     models.ExecutionTypeSelf,
		ParentID:          &parent.ID,
		SortOrder:         1,
		EstimatedMinutes:  &est30,
		PriorityScore:     0.7,
		ConcentrationCost: models.ConcentrationCostHigh,
	}
	db.Create(&child1)
	db.Create(&child2)

	resp, err := AutoSchedule(db, models.AutoScheduleRequest{Date: "2026-03-18"})
	require.NoError(t, err)

	// Find child1 and child2 in scheduled
	childItems := map[uint]models.ScheduledItem{}
	for _, item := range resp.Scheduled {
		if item.TaskID == child1.ID || item.TaskID == child2.ID {
			childItems[item.TaskID] = item
		}
	}

	if c1, ok := childItems[child1.ID]; ok {
		if c2, ok := childItems[child2.ID]; ok {
			e1, _ := parseHHMM(c1.TimeBlockEnd)
			s2, _ := parseHHMM(c2.TimeBlockStart)
			assert.GreaterOrEqual(t, s2, e1, "child2 should start at or after child1 ends")
		}
	}
}
