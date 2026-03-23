package handlers

import (
	"net/http"

	"orderly-backend/database"
	"orderly-backend/models"

	"github.com/gin-gonic/gin"
)

func GetWorkSettings(c *gin.Context) {
	var settings models.WorkSettings
	result := database.DB.First(&settings, 1)
	if result.Error != nil {
		// Return defaults if no row exists
		settings = models.WorkSettings{WorkStart: "09:00", WorkEnd: "18:00"}
	}
	c.JSON(http.StatusOK, settings)
}

func UpdateWorkSettings(c *gin.Context) {
	var req struct {
		WorkStart string `json:"work_start" binding:"required"`
		WorkEnd   string `json:"work_end" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, models.NewErrorResponse("VALIDATION_ERROR", err.Error()))
		return
	}

	var settings models.WorkSettings
	result := database.DB.First(&settings, 1)
	if result.Error != nil {
		// Create first row
		settings = models.WorkSettings{ID: 1, WorkStart: req.WorkStart, WorkEnd: req.WorkEnd}
		database.DB.Create(&settings)
	} else {
		database.DB.Model(&settings).Updates(map[string]interface{}{
			"work_start": req.WorkStart,
			"work_end":   req.WorkEnd,
		})
	}

	c.JSON(http.StatusOK, models.WorkSettings{ID: 1, WorkStart: req.WorkStart, WorkEnd: req.WorkEnd})
}
