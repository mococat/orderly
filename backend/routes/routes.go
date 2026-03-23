package routes

import (
	"orderly-backend/handlers"

	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func SetupRouter() *gin.Engine {
	r := gin.Default()

	// CORS configuration
	config := cors.DefaultConfig()
	config.AllowOrigins = []string{"http://localhost:5173"}
	config.AllowMethods = []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"}
	config.AllowHeaders = []string{"Origin", "Content-Type", "Accept", "Authorization"}
	r.Use(cors.New(config))

	// API routes
	api := r.Group("/api")
	{
		// Task routes - static paths must come before :id to avoid route conflict
		api.POST("/tasks/calculate-priority", handlers.CalculatePriority)
		api.POST("/tasks/auto-schedule", handlers.AutoSchedule)
		api.GET("/tasks/daily", handlers.GetDailyView)
		api.GET("/tasks/weekly", handlers.GetWeeklyView)
		api.GET("/tasks/monthly", handlers.GetMonthlyView)

		api.GET("/tasks", handlers.ListTasks)
		api.GET("/tasks/:id", handlers.GetTask)
		api.POST("/tasks", handlers.CreateTask)
		api.PUT("/tasks/:id", handlers.UpdateTask)
		api.DELETE("/tasks/:id", handlers.DeleteTask)
		api.PATCH("/tasks/:id/status", handlers.UpdateTaskStatus)
		api.PATCH("/tasks/:id/time", handlers.UpdateTaskTime)
		api.PATCH("/tasks/:id/schedule", handlers.UpdateTaskSchedule)

		// Settings routes
		api.GET("/settings/work-hours", handlers.GetWorkSettings)
		api.PUT("/settings/work-hours", handlers.UpdateWorkSettings)

		// Analytics routes
		analytics := api.Group("/analytics")
		{
			analytics.GET("/summary", handlers.AnalyticsSummary)
			analytics.GET("/category-breakdown", handlers.AnalyticsCategoryBreakdown)
			analytics.GET("/estimation-trend", handlers.AnalyticsEstimationTrend)
			analytics.GET("/bottlenecks", handlers.AnalyticsBottlenecks)
		}

		// Calendar routes
		calendar := api.Group("/calendar")
		{
			calendar.GET("/status", handlers.CalendarStatus)
			calendar.POST("/connect", handlers.CalendarSetURL)
			calendar.GET("/events", handlers.CalendarEvents)
			calendar.POST("/refresh", handlers.CalendarRefresh)
			calendar.DELETE("/disconnect", handlers.CalendarDisconnect)
		}
	}

	return r
}
