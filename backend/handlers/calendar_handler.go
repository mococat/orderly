package handlers

import (
	"net/http"
	"strings"

	"orderly-backend/models"
	"orderly-backend/services"

	"github.com/gin-gonic/gin"
)

// CalendarStatus handles GET /api/calendar/status
func CalendarStatus(c *gin.Context) {
	connected := services.IsAuthenticated()
	icalURL := services.GetICalURL()

	// Mask the URL for display
	maskedURL := ""
	if icalURL != "" {
		if len(icalURL) > 40 {
			maskedURL = icalURL[:40] + "..."
		} else {
			maskedURL = icalURL
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"connected": connected,
		"ical_url":  maskedURL,
	})
}

// CalendarSetURL handles POST /api/calendar/connect
func CalendarSetURL(c *gin.Context) {
	var req struct {
		ICalURL string `json:"ical_url" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "ical_url is required"))
		return
	}

	if !strings.HasPrefix(req.ICalURL, "https://") && !strings.HasPrefix(req.ICalURL, "http://") {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "ical_url must start with http:// or https://"))
		return
	}

	if err := services.SaveICalURL(req.ICalURL); err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("CALENDAR_ERROR", err.Error()))
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message":   "connected",
		"connected": true,
	})
}

// CalendarEvents handles GET /api/calendar/events?date=2026-03-17
func CalendarEvents(c *gin.Context) {
	if !services.IsAuthenticated() {
		c.JSON(http.StatusOK, models.CalendarEventsResponse{
			Events:        []models.CalendarEvent{},
			Authenticated: false,
		})
		return
	}

	date := c.Query("date")
	if date == "" {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "date query parameter is required"))
		return
	}

	events, err := services.GetEvents(date)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("CALENDAR_ERROR", err.Error()))
		return
	}

	if events == nil {
		events = []models.CalendarEvent{}
	}

	c.JSON(http.StatusOK, models.CalendarEventsResponse{
		Events:        events,
		Authenticated: true,
	})
}

// CalendarRefresh handles POST /api/calendar/refresh?date=2026-03-17
// Forces a re-fetch from the iCal feed, updating the cache.
func CalendarRefresh(c *gin.Context) {
	if !services.IsAuthenticated() {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("CALENDAR_ERROR", "Calendar not connected"))
		return
	}

	date := c.Query("date")
	if date == "" {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", "date query parameter is required"))
		return
	}

	events, err := services.RefreshEvents(date)
	if err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("CALENDAR_ERROR", err.Error()))
		return
	}

	if events == nil {
		events = []models.CalendarEvent{}
	}

	c.JSON(http.StatusOK, models.CalendarEventsResponse{
		Events:        events,
		Authenticated: true,
	})
}

// CalendarDisconnect handles DELETE /api/calendar/disconnect
func CalendarDisconnect(c *gin.Context) {
	if err := services.DisconnectCalendar(); err != nil {
		c.JSON(http.StatusInternalServerError, models.NewErrorResponse("CALENDAR_ERROR", err.Error()))
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "disconnected",
	})
}
