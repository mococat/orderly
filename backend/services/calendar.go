package services

import (
	"fmt"
	"net/http"
	"os"
	"strings"
	"time"

	ics "github.com/arran4/golang-ical"
	"github.com/teambition/rrule-go"

	"orderly-backend/database"
	"orderly-backend/models"
)

const icalURLFile = "calendar_ical_url.txt"

// SaveICalURL saves the iCal URL to a file.
func SaveICalURL(url string) error {
	return os.WriteFile(icalURLFile, []byte(url), 0600)
}

// GetICalURL reads the saved iCal URL, returning empty string if not set.
func GetICalURL() string {
	data, err := os.ReadFile(icalURLFile)
	if err != nil {
		return ""
	}
	return strings.TrimSpace(string(data))
}

// IsAuthenticated returns true if the iCal URL file exists and is non-empty.
func IsAuthenticated() bool {
	return GetICalURL() != ""
}

// GetEvents returns events for the given date.
// It first checks the DB cache; if cached events exist for that date, return them.
// Otherwise, fetches from the iCal feed, caches to DB, and returns.
func GetEvents(date string) ([]models.CalendarEvent, error) {
	icalURL := GetICalURL()
	if icalURL == "" {
		return nil, nil
	}

	// Check DB cache first
	var cached []models.CachedCalendarEvent
	if err := database.DB.Where("date = ?", date).Find(&cached).Error; err == nil && len(cached) > 0 {
		result := make([]models.CalendarEvent, len(cached))
		for i, c := range cached {
			result[i] = models.CalendarEvent{
				ID:       c.EventID,
				Title:    c.Title,
				Start:    c.Start,
				End:      c.End,
				AllDay:   c.AllDay,
				Location: c.Location,
			}
		}
		return result, nil
	}

	// Fetch from iCal feed
	events, err := FetchAndCacheEvents(date, icalURL)
	if err != nil {
		return nil, err
	}
	return events, nil
}

// FetchAndCacheEvents fetches the iCal feed, filters for the given date,
// caches to DB, and returns the events. Supports recurring events (RRULE).
func FetchAndCacheEvents(date string, icalURL string) ([]models.CalendarEvent, error) {
	loc := time.Now().Location()
	dayStart, err := time.ParseInLocation("2006-01-02", date, loc)
	if err != nil {
		return nil, fmt.Errorf("invalid date format: %w", err)
	}
	dayEnd := dayStart.Add(24 * time.Hour)

	resp, err := http.Get(icalURL)
	if err != nil {
		return nil, fmt.Errorf("failed to fetch iCal feed: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("iCal feed returned status %d", resp.StatusCode)
	}

	cal, err := ics.ParseCalendar(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to parse iCal data: %w", err)
	}

	var result []models.CalendarEvent
	var toCache []models.CachedCalendarEvent
	nowTime := time.Now()

	for _, component := range cal.Events() {
		uid := component.GetProperty(ics.ComponentPropertyUniqueId)
		summary := component.GetProperty(ics.ComponentPropertySummary)
		location := component.GetProperty(ics.ComponentPropertyLocation)

		uidStr := ""
		if uid != nil {
			uidStr = uid.Value
		}
		summaryStr := ""
		if summary != nil {
			summaryStr = summary.Value
		}
		locationStr := ""
		if location != nil {
			locationStr = location.Value
		}

		// Parse start/end times
		dtStartProp := component.GetProperty(ics.ComponentPropertyDtStart)
		dtEndProp := component.GetProperty(ics.ComponentPropertyDtEnd)
		if dtStartProp == nil {
			continue
		}

		isAllDay := false
		if v := dtStartProp.ICalParameters["VALUE"]; len(v) > 0 && strings.ToUpper(v[0]) == "DATE" {
			isAllDay = true
		}

		dtStart, err := parseICSPropTime(dtStartProp, loc)
		if err != nil {
			continue
		}
		var dtEnd time.Time
		if dtEndProp != nil {
			dtEnd, _ = parseICSPropTime(dtEndProp, loc)
		} else if isAllDay {
			dtEnd = dtStart.Add(24 * time.Hour)
		} else {
			dtEnd = dtStart.Add(time.Hour)
		}
		duration := dtEnd.Sub(dtStart)

		// Check for RRULE
		rruleProp := component.GetProperty(ics.ComponentPropertyRrule)

		// Collect all occurrences that overlap [dayStart, dayEnd)
		var occurrences []time.Time

		if rruleProp != nil {
			// Parse RRULE and expand occurrences
			ruleStr := fmt.Sprintf("DTSTART:%s\nRRULE:%s", dtStart.UTC().Format("20060102T150405Z"), rruleProp.Value)
			rOption, err := rrule.StrToROption(ruleStr)
			if err == nil {
				rule, err := rrule.NewRRule(*rOption)
				if err == nil {
					// Get occurrences in the date range (with some margin for timezone)
					occ := rule.Between(dayStart.Add(-24*time.Hour), dayEnd.Add(24*time.Hour), true)
					for _, o := range occ {
						oLocal := o.In(loc)
						if oLocal.Before(dayEnd) && oLocal.Add(duration).After(dayStart) {
							occurrences = append(occurrences, oLocal)
						}
					}
				}
			}
		} else {
			// Single event - check if it overlaps the target date
			if dtEnd.In(loc).After(dayStart) && dtStart.In(loc).Before(dayEnd) {
				occurrences = append(occurrences, dtStart.In(loc))
			}
		}

		for i, occ := range occurrences {
			occEnd := occ.Add(duration)
			calEvt := models.CalendarEvent{
				ID:       fmt.Sprintf("%s_%d", uidStr, i),
				Title:    summaryStr,
				Location: locationStr,
			}

			if isAllDay {
				calEvt.AllDay = true
				calEvt.Start = "00:00"
				calEvt.End = "23:59"
			} else {
				calEvt.AllDay = false
				calEvt.Start = occ.Format("15:04")
				calEvt.End = occEnd.Format("15:04")
			}

			result = append(result, calEvt)
			toCache = append(toCache, models.CachedCalendarEvent{
				EventID:   calEvt.ID,
				Date:      date,
				Title:     calEvt.Title,
				Start:     calEvt.Start,
				End:       calEvt.End,
				AllDay:    calEvt.AllDay,
				Location:  calEvt.Location,
				FetchedAt: nowTime,
			})
		}
	}

	// Clear old cache for this date and save new
	database.DB.Where("date = ?", date).Delete(&models.CachedCalendarEvent{})
	if len(toCache) > 0 {
		database.DB.Create(&toCache)
	}

	return result, nil
}

// parseICSPropTime parses a time from an ics property.
func parseICSPropTime(prop *ics.IANAProperty, defaultLoc *time.Location) (time.Time, error) {
	value := prop.Value

	// Check for TZID parameter
	if tzids := prop.ICalParameters["TZID"]; len(tzids) > 0 {
		loc, err := time.LoadLocation(tzids[0])
		if err == nil {
			t, err := time.ParseInLocation("20060102T150405", value, loc)
			if err == nil {
				return t, nil
			}
		}
	}

	// Check VALUE=DATE (all-day)
	if v := prop.ICalParameters["VALUE"]; len(v) > 0 && strings.ToUpper(v[0]) == "DATE" {
		t, err := time.ParseInLocation("20060102", value, defaultLoc)
		if err == nil {
			return t, nil
		}
	}

	// UTC format
	if strings.HasSuffix(value, "Z") {
		t, err := time.Parse("20060102T150405Z", value)
		if err == nil {
			return t, nil
		}
	}

	// Local time
	t, err := time.ParseInLocation("20060102T150405", value, defaultLoc)
	if err == nil {
		return t, nil
	}

	// Date only fallback
	t, err = time.ParseInLocation("20060102", value, defaultLoc)
	if err == nil {
		return t, nil
	}

	return time.Time{}, fmt.Errorf("cannot parse time: %s", value)
}

// RefreshEvents forces a re-fetch from iCal for the given date, updating the cache.
func RefreshEvents(date string) ([]models.CalendarEvent, error) {
	icalURL := GetICalURL()
	if icalURL == "" {
		return nil, nil
	}
	return FetchAndCacheEvents(date, icalURL)
}

// DisconnectCalendar removes the stored iCal URL file and clears all cached events.
func DisconnectCalendar() error {
	if err := os.Remove(icalURLFile); err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("failed to remove iCal URL file: %w", err)
	}
	// Clear all cached events
	database.DB.Where("1 = 1").Delete(&models.CachedCalendarEvent{})
	return nil
}

// CalendarEventsToBlockedTimes converts calendar events to blocked times.
func CalendarEventsToBlockedTimes(events []models.CalendarEvent) []models.BlockedTime {
	var blocked []models.BlockedTime
	for _, evt := range events {
		if evt.AllDay {
			continue // Skip all-day events for blocking
		}
		// Skip events with no valid time
		if evt.Start == "" || evt.End == "" {
			continue
		}
		// Skip events where start == end (zero duration)
		if evt.Start == evt.End {
			continue
		}
		label := evt.Title
		if label == "" {
			label = "Calendar Event"
		}
		// Trim long labels
		if len(label) > 50 {
			label = label[:50]
		}
		blocked = append(blocked, models.BlockedTime{
			Start: evt.Start,
			End:   evt.End,
			Label: label,
		})
	}
	return blocked
}

