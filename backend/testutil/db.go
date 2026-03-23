package testutil

import (
	"fmt"
	"sync/atomic"
	"testing"

	"orderly-backend/models"

	"gorm.io/driver/sqlite"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

var dbCounter uint64

// SetupTestDB creates a fresh in-memory SQLite database for testing.
// Each call returns an isolated DB instance; no cleanup is needed.
func SetupTestDB(t *testing.T) *gorm.DB {
	t.Helper()
	n := atomic.AddUint64(&dbCounter, 1)
	dsn := fmt.Sprintf("file:testdb%d?mode=memory&cache=shared", n)
	db, err := gorm.Open(sqlite.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatalf("failed to open test database: %v", err)
	}

	err = db.AutoMigrate(&models.Task{}, &models.WorkSettings{})
	if err != nil {
		t.Fatalf("failed to migrate test database: %v", err)
	}

	return db
}
