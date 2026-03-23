package services

import (
	"fmt"
	"sort"
	"time"

	"orderly-backend/models"

	"gorm.io/gorm"
)

const defaultEstimatedMinutes = 30

// timeSlot represents a time range as minutes from midnight.
type timeSlot struct {
	start int // minutes from midnight
	end   int // minutes from midnight
}

// parseHHMM parses "HH:MM" into minutes from midnight.
func parseHHMM(s string) (int, error) {
	t, err := time.Parse("15:04", s)
	if err != nil {
		return 0, fmt.Errorf("invalid time format %q: %w", s, err)
	}
	return t.Hour()*60 + t.Minute(), nil
}

// formatHHMM converts minutes from midnight to "HH:MM".
func formatHHMM(minutes int) string {
	return fmt.Sprintf("%02d:%02d", minutes/60, minutes%60)
}

// AutoSchedule performs auto-scheduling of tasks for a given date.
func AutoSchedule(db *gorm.DB, req models.AutoScheduleRequest) (*models.AutoScheduleResponse, error) {
	// Load system-wide work hours as defaults
	var settings models.WorkSettings
	if err := db.First(&settings, 1).Error; err != nil {
		settings = models.WorkSettings{WorkStart: "09:00", WorkEnd: "18:00"}
	}
	workStart := settings.WorkStart
	workEnd := settings.WorkEnd
	if req.WorkStart != "" {
		workStart = req.WorkStart
	}
	if req.WorkEnd != "" {
		workEnd = req.WorkEnd
	}

	wsMin, err := parseHHMM(workStart)
	if err != nil {
		return nil, fmt.Errorf("invalid work_start: %w", err)
	}
	weMin, err := parseHHMM(workEnd)
	if err != nil {
		return nil, fmt.Errorf("invalid work_end: %w", err)
	}

	// Parse blocked times
	blocked := make([]timeSlot, 0, len(req.BlockedTimes))
	for _, bt := range req.BlockedTimes {
		s, err := parseHHMM(bt.Start)
		if err != nil {
			return nil, fmt.Errorf("invalid blocked time start: %w", err)
		}
		e, err := parseHHMM(bt.End)
		if err != nil {
			return nil, fmt.Errorf("invalid blocked time end: %w", err)
		}
		blocked = append(blocked, timeSlot{start: s, end: e})
	}

	scheduled := []models.ScheduledItem{}

	// Clear existing schedule for this date (done tasks are untouched)
	db.Model(&models.Task{}).Where(
		"assigned_date = ? AND status != ?", req.Date, models.StatusDone,
	).Updates(map[string]interface{}{
		"time_block_start": nil,
		"time_block_end":   nil,
	})

	// Fetch candidate tasks: status != done, (assigned_date is null OR == date), time_block_start is null
	var tasks []models.Task
	result := db.Where(
		"status != ? AND (assigned_date IS NULL OR assigned_date = ?) AND time_block_start IS NULL",
		models.StatusDone, req.Date,
	).Order("priority_score DESC").Find(&tasks)
	if result.Error != nil {
		return nil, result.Error
	}

	// Enforce sequential ordering: for tasks whose parent has subtask_execution="sequential",
	// sort them by sort_order so they are scheduled in the correct sequence.
	tasks = enforceSequentialOrder(db, tasks)

	// Split into self and parallel lane tasks
	// Split into self and parallel lane tasks
	// Delegate tasks go to self lane (they represent actions the user performs)
	var selfTasks, parallelTasks []models.Task
	for _, t := range tasks {
		if t.ExecutionType == models.ExecutionTypeSelf || t.ExecutionType == models.ExecutionTypeDelegate {
			selfTasks = append(selfTasks, t)
		} else {
			parallelTasks = append(parallelTasks, t)
		}
	}

	unscheduled := []uint{}

	// Schedule SELF lane tasks with concentration-cost-aware time preferences
	scheduledSelf := scheduleSelfLane(selfTasks, wsMin, weMin, blocked)
	for _, item := range scheduledSelf.scheduled {
		item.AssignedDate = req.Date
		scheduled = append(scheduled, item)
	}
	unscheduled = append(unscheduled, scheduledSelf.unscheduled...)

	// Schedule PARALLEL lane tasks sequentially from work_start
	scheduledParallel := scheduleParallelLane(parallelTasks, wsMin, weMin, blocked)
	for _, item := range scheduledParallel.scheduled {
		item.AssignedDate = req.Date
		scheduled = append(scheduled, item)
	}
	unscheduled = append(unscheduled, scheduledParallel.unscheduled...)

	// Post-process: enforce sequential parent-child time constraints.
	// If a child's parent (or the child itself) has subtask_execution="sequential",
	// shift the child's time block to start after the parent's time block ends.
	scheduled = enforceSequentialTimeConstraints(db, scheduled, tasks)

	// Filter out items marked as "unscheduled" by enforceSequentialTimeConstraints
	{
		filtered := make([]models.ScheduledItem, 0, len(scheduled))
		for _, item := range scheduled {
			if item.Lane == "unscheduled" {
				unscheduled = append(unscheduled, item.TaskID)
			} else {
				filtered = append(filtered, item)
			}
		}
		scheduled = filtered
	}

	// Persist schedule to DB
	savedIDs := make(map[uint]bool)
	for _, item := range scheduled {
		if savedIDs[item.TaskID] {
			continue
		}
		db.Model(&models.Task{}).Where("id = ?", item.TaskID).Updates(map[string]interface{}{
			"assigned_date":    item.AssignedDate,
			"time_block_start": item.TimeBlockStart,
			"time_block_end":   item.TimeBlockEnd,
		})
		savedIDs[item.TaskID] = true
	}

	resp := &models.AutoScheduleResponse{
		Scheduled:   scheduled,
		Unscheduled: unscheduled,
	}
	// Ensure non-nil slices for JSON
	if resp.Scheduled == nil {
		resp.Scheduled = []models.ScheduledItem{}
	}
	if resp.Unscheduled == nil {
		resp.Unscheduled = []uint{}
	}

	return resp, nil
}

type scheduleResult struct {
	scheduled   []models.ScheduledItem
	unscheduled []uint
}

// scheduleSelfLane schedules self-lane tasks using concentration-cost time preferences.
// Morning (work_start to 12:00): prefer high concentration cost
// After lunch (13:00 to 15:00): prefer medium
// Afternoon (15:00 to work_end): prefer low or remaining
func scheduleSelfLane(tasks []models.Task, wsMin, weMin int, blocked []timeSlot) scheduleResult {
	// Build available slots by subtracting blocked times and lunch (12:00-13:00)
	lunchSlot := timeSlot{start: 12 * 60, end: 13 * 60}
	allBlocked := append(blocked, lunchSlot)

	// Sort blocked by start time
	sort.Slice(allBlocked, func(i, j int) bool {
		return allBlocked[i].start < allBlocked[j].start
	})

	// Define time zones with concentration preferences
	type timeZone struct {
		start           int
		end             int
		preferredCost   models.ConcentrationCost
		isLowPreference bool // for the afternoon zone that prefers low + remaining
	}

	zones := []timeZone{
		{start: wsMin, end: min(12*60, weMin), preferredCost: models.ConcentrationCostHigh},
		{start: max(13*60, wsMin), end: min(15*60, weMin), preferredCost: models.ConcentrationCostMedium},
		{start: max(15*60, wsMin), end: weMin, preferredCost: models.ConcentrationCostLow, isLowPreference: true},
	}

	// Track which tasks have been scheduled
	scheduledMap := make(map[uint]bool)
	var result scheduleResult

	// For each time zone, try to schedule preferred tasks first, then remaining
	for _, zone := range zones {
		if zone.start >= zone.end {
			continue
		}

		// Get available slots in this zone
		slots := getAvailableSlots(zone.start, zone.end, allBlocked)

		// Sort tasks: preferred concentration cost first, then by priority (already sorted)
		preferred, others := partitionByConcentration(tasks, zone.preferredCost, scheduledMap)
		orderedTasks := append(preferred, others...)

		for _, task := range orderedTasks {
			if scheduledMap[task.ID] {
				continue
			}

			duration := defaultEstimatedMinutes
			if task.EstimatedMinutes != nil {
				duration = *task.EstimatedMinutes
			}

			// Determine earliest allowed start time
			earliestStart := 0
			if task.ScheduleAfter != nil {
				if sa, err := parseHHMM(*task.ScheduleAfter); err == nil {
					earliestStart = sa
				}
			}

			// Try to fit in available slots
			placed := false
			for i, slot := range slots {
				// Adjust slot start for schedule_after constraint
				slotStart := slot.start
				if slotStart < earliestStart {
					slotStart = earliestStart
				}
				if slotStart >= slot.end {
					continue
				}
				if slot.end-slotStart >= duration {
					item := models.ScheduledItem{
						TaskID:         task.ID,
						TimeBlockStart: formatHHMM(slotStart),
						TimeBlockEnd:   formatHHMM(slotStart + duration),
						Lane:           "self",
					}
					result.scheduled = append(result.scheduled, item)
					scheduledMap[task.ID] = true

					// Shrink the slot
					slots[i] = timeSlot{start: slotStart + duration, end: slot.end}
					placed = true
					break
				}
			}
			_ = placed
		}
	}

	// Collect unscheduled
	for _, task := range tasks {
		if !scheduledMap[task.ID] {
			result.unscheduled = append(result.unscheduled, task.ID)
		}
	}

	// Compact: remove gaps by shifting tasks forward into available slots
	// Build task lookup for schedule_after constraints
	taskMap := make(map[uint]models.Task, len(tasks))
	for _, t := range tasks {
		taskMap[t.ID] = t
	}
	result.scheduled = compactSchedule(result.scheduled, wsMin, weMin, allBlocked, taskMap)

	return result
}

// compactSchedule shifts scheduled items forward to fill gaps, respecting blocked times
// and schedule_after constraints.
func compactSchedule(items []models.ScheduledItem, wsMin, weMin int, blocked []timeSlot, taskMap map[uint]models.Task) []models.ScheduledItem {
	if len(items) == 0 {
		return items
	}

	// Sort items by their current start time
	sort.SliceStable(items, func(i, j int) bool {
		si, _ := parseHHMM(items[i].TimeBlockStart)
		sj, _ := parseHHMM(items[j].TimeBlockStart)
		return si < sj
	})

	// Get all available slots across the full work day
	slots := getAvailableSlots(wsMin, weMin, blocked)

	// Re-place each task into the earliest available slot, respecting schedule_after
	for i, item := range items {
		startMin, err1 := parseHHMM(item.TimeBlockStart)
		endMin, err2 := parseHHMM(item.TimeBlockEnd)
		if err1 != nil || err2 != nil {
			continue
		}
		duration := endMin - startMin

		// Determine earliest allowed start time
		earliestStart := 0
		if t, ok := taskMap[item.TaskID]; ok && t.ScheduleAfter != nil {
			if sa, err := parseHHMM(*t.ScheduleAfter); err == nil {
				earliestStart = sa
			}
		}

		for j, slot := range slots {
			slotStart := slot.start
			if slotStart < earliestStart {
				slotStart = earliestStart
			}
			if slotStart >= slot.end {
				continue
			}
			if slot.end-slotStart >= duration {
				items[i].TimeBlockStart = formatHHMM(slotStart)
				items[i].TimeBlockEnd = formatHHMM(slotStart + duration)
				// Shrink the slot
				slots[j] = timeSlot{start: slotStart + duration, end: slot.end}
				break
			}
		}
	}

	return items
}

// advancePastBlocked returns the earliest start time >= cursor where a contiguous
// block of `duration` minutes is available without overlapping any blocked period.
// Returns -1 if no valid slot exists before weMin.
func advancePastBlocked(cursor, duration, weMin int, blocked []timeSlot) int {
	start := cursor
	for {
		if start+duration > weMin {
			return -1
		}
		end := start + duration
		conflict := false
		for _, b := range blocked {
			// Check if [start, end) overlaps [b.start, b.end)
			if start < b.end && b.start < end {
				// Push start past this blocked period
				start = b.end
				conflict = true
				break
			}
		}
		if !conflict {
			return start
		}
	}
}

// maxParallelSlots is the maximum number of tasks that can run concurrently in the parallel lane.
const maxParallelSlots = 3

// scheduleParallelLane schedules parallel (ai/delegate) tasks across up to maxParallelSlots
// concurrent sub-lanes. Tasks are placed in the sub-lane with the earliest available time.
func scheduleParallelLane(tasks []models.Task, wsMin, weMin int, blocked []timeSlot) scheduleResult {
	var result scheduleResult

	lunchSlot := timeSlot{start: 12 * 60, end: 13 * 60}
	allBlocked := append(blocked, lunchSlot)
	sort.Slice(allBlocked, func(i, j int) bool {
		return allBlocked[i].start < allBlocked[j].start
	})

	// Track the cursor (next available time) for each sub-lane
	cursors := make([]int, maxParallelSlots)
	for i := range cursors {
		cursors[i] = wsMin
	}

	for _, task := range tasks {
		duration := defaultEstimatedMinutes
		if task.EstimatedMinutes != nil {
			duration = *task.EstimatedMinutes
		}

		// Determine earliest allowed start time for this task
		earliestStart := 0
		if task.ScheduleAfter != nil {
			if sa, err := parseHHMM(*task.ScheduleAfter); err == nil {
				earliestStart = sa
			}
		}

		// Find the sub-lane where the task can start earliest (respecting blocked times)
		bestLane := -1
		bestStart := weMin + 1
		for i, c := range cursors {
			cursor := c
			if cursor < earliestStart {
				cursor = earliestStart
			}
			s := advancePastBlocked(cursor, duration, weMin, allBlocked)
			if s >= 0 && s < bestStart {
				bestStart = s
				bestLane = i
			}
		}

		if bestLane < 0 || bestStart+duration > weMin {
			result.unscheduled = append(result.unscheduled, task.ID)
			continue
		}

		item := models.ScheduledItem{
			TaskID:         task.ID,
			TimeBlockStart: formatHHMM(bestStart),
			TimeBlockEnd:   formatHHMM(bestStart + duration),
			Lane:           "parallel",
		}
		result.scheduled = append(result.scheduled, item)
		cursors[bestLane] = bestStart + duration
	}

	return result
}

// getAvailableSlots returns free time slots within [start, end) avoiding blocked periods.
func getAvailableSlots(start, end int, blocked []timeSlot) []timeSlot {
	var slots []timeSlot
	cursor := start

	for _, b := range blocked {
		if b.end <= cursor {
			continue
		}
		if b.start >= end {
			break
		}

		// Add free slot before this blocked period
		blockStart := max(b.start, cursor)
		if blockStart > cursor {
			slots = append(slots, timeSlot{start: cursor, end: blockStart})
		}
		cursor = max(cursor, b.end)
	}

	// Add remaining slot after all blocked periods
	if cursor < end {
		slots = append(slots, timeSlot{start: cursor, end: end})
	}

	return slots
}

// partitionByConcentration splits unscheduled tasks into preferred and others,
// maintaining priority order within each group.
func partitionByConcentration(tasks []models.Task, preferred models.ConcentrationCost, scheduled map[uint]bool) ([]models.Task, []models.Task) {
	var pref, other []models.Task
	for _, t := range tasks {
		if scheduled[t.ID] {
			continue
		}
		if t.ConcentrationCost == preferred {
			pref = append(pref, t)
		} else {
			other = append(other, t)
		}
	}
	return pref, other
}

// GetDailyTasks retrieves tasks for a specific date split into lanes.
func GetDailyTasks(db *gorm.DB, date string) (*models.DailyViewResponse, error) {
	var allTasks []models.Task
	result := db.Where("assigned_date = ?", date).Order("time_block_start ASC").Find(&allTasks)
	if result.Error != nil {
		return nil, result.Error
	}

	resp := &models.DailyViewResponse{
		Date:         date,
		SelfLane:     []models.Task{},
		ParallelLane: []models.Task{},
		Unscheduled:  []models.Task{},
	}

	for _, t := range allTasks {
		if t.TimeBlockStart == nil || t.TimeBlockEnd == nil {
			resp.Unscheduled = append(resp.Unscheduled, t)
		} else if t.ExecutionType == models.ExecutionTypeSelf || t.ExecutionType == models.ExecutionTypeDelegate {
			resp.SelfLane = append(resp.SelfLane, t)
		} else {
			resp.ParallelLane = append(resp.ParallelLane, t)
		}
	}

	return resp, nil
}

func min(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func max(a, b int) int {
	if a > b {
		return a
	}
	return b
}

// countConcurrentParallel counts how many parallel-lane items overlap with the
// given [start, end) time range, excluding the task with excludeTaskID.
func countConcurrentParallel(scheduled []models.ScheduledItem, start, end int, excludeTaskID uint) int {
	count := 0
	for _, item := range scheduled {
		if item.Lane != "parallel" || item.TaskID == excludeTaskID {
			continue
		}
		iStart, err1 := parseHHMM(item.TimeBlockStart)
		iEnd, err2 := parseHHMM(item.TimeBlockEnd)
		if err1 != nil || err2 != nil {
			continue
		}
		// Overlap check: start < iEnd && iStart < end
		if start < iEnd && iStart < end {
			count++
		}
	}
	return count
}

// enforceSequentialOrder reorders tasks so that children of sequential parents
// appear in sort_order, grouped together. This ensures the scheduler places them
// in the correct sequence. Tasks without sequential parents retain their priority-based order.
func enforceSequentialOrder(db *gorm.DB, tasks []models.Task) []models.Task {
	if len(tasks) == 0 {
		return tasks
	}

	// Collect unique parent IDs
	parentIDs := make(map[uint]bool)
	for _, t := range tasks {
		if t.ParentID != nil {
			parentIDs[*t.ParentID] = true
		}
	}

	if len(parentIDs) == 0 {
		return tasks
	}

	// Load parents to check subtask_execution
	ids := make([]uint, 0, len(parentIDs))
	for id := range parentIDs {
		ids = append(ids, id)
	}

	var parents []models.Task
	db.Where("id IN ?", ids).Find(&parents)

	sequentialParents := make(map[uint]bool)
	for _, p := range parents {
		if p.SubtaskExecution == models.SubtaskExecSequential {
			sequentialParents[p.ID] = true
		}
	}
	// Also check children: if any child has sequential, treat the parent as sequential
	for _, t := range tasks {
		if t.ParentID != nil && t.SubtaskExecution == models.SubtaskExecSequential {
			sequentialParents[*t.ParentID] = true
		}
	}

	if len(sequentialParents) == 0 {
		return tasks
	}

	// Separate: tasks with sequential parents vs others
	var seqTasks, otherTasks []models.Task
	for _, t := range tasks {
		if t.ParentID != nil && sequentialParents[*t.ParentID] {
			seqTasks = append(seqTasks, t)
		} else {
			otherTasks = append(otherTasks, t)
		}
	}

	// Sort sequential tasks by sort_order (ascending), then by ID for stability
	sort.SliceStable(seqTasks, func(i, j int) bool {
		if seqTasks[i].SortOrder != seqTasks[j].SortOrder {
			return seqTasks[i].SortOrder < seqTasks[j].SortOrder
		}
		return seqTasks[i].ID < seqTasks[j].ID
	})

	// Interleave: put sequential tasks at positions that respect their order
	// Strategy: place sequential tasks in order among other tasks
	result := make([]models.Task, 0, len(tasks))
	result = append(result, otherTasks...)
	result = append(result, seqTasks...)

	return result
}

// enforceSequentialTimeConstraints ensures sequential ordering at all hierarchy levels:
// 1. Siblings under a sequential parent run one after another (by sort_order)
// 2. A child task starts after its parent ends (if the relationship is sequential)
// This handles arbitrary nesting depth (parent → child → grandchild).
func enforceSequentialTimeConstraints(db *gorm.DB, scheduled []models.ScheduledItem, allTasks []models.Task) []models.ScheduledItem {
	if len(scheduled) == 0 {
		return scheduled
	}

	// Build task lookup from allTasks
	taskMap := make(map[uint]models.Task)
	for _, t := range allTasks {
		taskMap[t.ID] = t
	}

	// Load all parent tasks referenced by allTasks (they may not be in allTasks if done)
	parentIDs := make(map[uint]bool)
	for _, t := range allTasks {
		if t.ParentID != nil {
			parentIDs[*t.ParentID] = true
		}
	}
	if len(parentIDs) == 0 {
		return scheduled
	}
	ids := make([]uint, 0, len(parentIDs))
	for id := range parentIDs {
		ids = append(ids, id)
	}
	var parents []models.Task
	db.Where("id IN ?", ids).Find(&parents)
	for _, p := range parents {
		if _, exists := taskMap[p.ID]; !exists {
			taskMap[p.ID] = p
		}
	}

	// Determine which parent-child relationships are sequential:
	// A relationship is sequential if the parent OR the child has subtask_execution=sequential
	isSequentialRelation := func(parentID uint, child models.Task) bool {
		if child.SubtaskExecution == models.SubtaskExecSequential {
			return true
		}
		if parent, ok := taskMap[parentID]; ok {
			return parent.SubtaskExecution == models.SubtaskExecSequential
		}
		return false
	}

	// Build scheduled end time lookup
	scheduledEnd := make(map[uint]int)
	for _, item := range scheduled {
		endMin, err := parseHHMM(item.TimeBlockEnd)
		if err == nil {
			if existing, ok := scheduledEnd[item.TaskID]; !ok || endMin > existing {
				scheduledEnd[item.TaskID] = endMin
			}
		}
	}

	// Build scheduled item index
	itemIndex := make(map[uint]int)
	for i, item := range scheduled {
		itemIndex[item.TaskID] = i
	}

	// --- Phase 1: Sibling chaining ---
	// Group children by parent, enforce sort_order chaining for sequential parents
	type siblingInfo struct {
		taskID    uint
		sortOrder int
		id        uint
	}
	siblingsByParent := make(map[uint][]siblingInfo)
	for _, item := range scheduled {
		task, ok := taskMap[item.TaskID]
		if !ok || task.ParentID == nil {
			continue
		}
		if !isSequentialRelation(*task.ParentID, task) {
			continue
		}
		siblingsByParent[*task.ParentID] = append(siblingsByParent[*task.ParentID], siblingInfo{
			taskID:    item.TaskID,
			sortOrder: task.SortOrder,
			id:        task.ID,
		})
	}

	for _, siblings := range siblingsByParent {
		sort.Slice(siblings, func(i, j int) bool {
			if siblings[i].sortOrder != siblings[j].sortOrder {
				return siblings[i].sortOrder < siblings[j].sortOrder
			}
			return siblings[i].id < siblings[j].id
		})

		prevEnd := 0
		for _, sib := range siblings {
			idx, ok := itemIndex[sib.taskID]
			if !ok {
				continue
			}
			item := scheduled[idx]
			itemStart, err1 := parseHHMM(item.TimeBlockStart)
			itemEnd, err2 := parseHHMM(item.TimeBlockEnd)
			if err1 != nil || err2 != nil {
				continue
			}
			duration := itemEnd - itemStart

			if prevEnd > 0 && itemStart < prevEnd {
				newStart := prevEnd
				newEnd := newStart + duration
				scheduled[idx].TimeBlockStart = formatHHMM(newStart)
				scheduled[idx].TimeBlockEnd = formatHHMM(newEnd)
				// Update lookup
				scheduledEnd[sib.taskID] = newEnd
				prevEnd = newEnd
			} else {
				prevEnd = itemEnd
			}
		}
	}

	// --- Phase 2: Parent-child chaining ---
	// For each scheduled child with a sequential relationship to its parent,
	// ensure the child starts after the parent ends.
	// Process in topological order (parents before children) by sorting by depth.
	type depthItem struct {
		idx   int
		depth int
	}
	var depthItems []depthItem
	for i, item := range scheduled {
		task, ok := taskMap[item.TaskID]
		if !ok || task.ParentID == nil {
			continue
		}
		if !isSequentialRelation(*task.ParentID, task) {
			continue
		}
		// Calculate depth
		depth := 0
		cur := task
		for cur.ParentID != nil {
			depth++
			if p, ok := taskMap[*cur.ParentID]; ok {
				cur = p
			} else {
				break
			}
		}
		depthItems = append(depthItems, depthItem{idx: i, depth: depth})
	}
	sort.Slice(depthItems, func(i, j int) bool {
		return depthItems[i].depth < depthItems[j].depth
	})

	for _, di := range depthItems {
		item := scheduled[di.idx]
		task := taskMap[item.TaskID]

		parentEnd, ok := scheduledEnd[*task.ParentID]
		if !ok {
			continue
		}

		itemStart, err1 := parseHHMM(item.TimeBlockStart)
		itemEnd, err2 := parseHHMM(item.TimeBlockEnd)
		if err1 != nil || err2 != nil {
			continue
		}
		duration := itemEnd - itemStart

		if itemStart < parentEnd {
			newStart := parentEnd
			newEnd := newStart + duration
			scheduled[di.idx].TimeBlockStart = formatHHMM(newStart)
			scheduled[di.idx].TimeBlockEnd = formatHHMM(newEnd)
			scheduledEnd[item.TaskID] = newEnd

			if item.Lane == "parallel" {
				concurrent := countConcurrentParallel(scheduled, newStart, newEnd, item.TaskID)
				if concurrent >= maxParallelSlots {
					scheduled[di.idx].Lane = "unscheduled"
				}
			}
		}
	}

	return scheduled
}
