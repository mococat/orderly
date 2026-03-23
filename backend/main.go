package main

import (
	"log"

	"orderly-backend/database"
	"orderly-backend/routes"
)

func main() {
	// Initialize database
	database.InitDB()

	// Set up routes
	r := routes.SetupRouter()

	// Start server
	log.Println("Starting Orderly API server on :8081")
	if err := r.Run(":8081"); err != nil {
		log.Fatal("Failed to start server:", err)
	}
}
