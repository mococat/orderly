package models

// WorkSettings stores system-wide working hours.
// This is a single-row table (ID is always 1).
type WorkSettings struct {
	ID        uint   `json:"-" gorm:"primaryKey"`
	WorkStart string `json:"work_start" gorm:"not null;default:09:00"`
	WorkEnd   string `json:"work_end" gorm:"not null;default:18:00"`
}
