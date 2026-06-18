package adminuser

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/auth"
)

func TestAuditMetadataIncludesLifecycleContextAndReason(t *testing.T) {
	reason := "Administrative decision"
	deactivatedAt := time.Date(2026, 6, 18, 12, 0, 0, 0, time.UTC)
	metadata := auditMetadata(
		User{
			Email:    "owner@example.com",
			Role:     auth.DefaultRoleCode,
			IsActive: true,
		},
		User{
			Email:         "owner@example.com",
			Role:          auth.DefaultRoleCode,
			IsActive:      false,
			DeactivatedAt: &deactivatedAt,
		},
		&reason,
	)

	var payload map[string]any
	if err := json.Unmarshal(metadata, &payload); err != nil {
		t.Fatalf("metadata was not valid JSON: %v", err)
	}
	if payload["target_email"] != "owner@example.com" {
		t.Fatalf("unexpected target email: %#v", payload["target_email"])
	}
	if payload["target_role"] != auth.DefaultRoleCode {
		t.Fatalf("unexpected target role: %#v", payload["target_role"])
	}
	if payload["previous_active_state"] != true || payload["new_active_state"] != false {
		t.Fatalf("unexpected active-state metadata: %#v", payload)
	}
	if payload["reason"] != reason {
		t.Fatalf("unexpected reason: %#v", payload["reason"])
	}
}

func TestAuditMetadataOmitsBlankReason(t *testing.T) {
	metadata := auditMetadata(
		User{Email: "admin@example.com", Role: auth.AdministratorRoleCode, IsActive: false},
		User{Email: "admin@example.com", Role: auth.AdministratorRoleCode, IsActive: true},
		nil,
	)

	var payload map[string]any
	if err := json.Unmarshal(metadata, &payload); err != nil {
		t.Fatalf("metadata was not valid JSON: %v", err)
	}
	if _, ok := payload["reason"]; ok {
		t.Fatalf("reason should be omitted when absent: %#v", payload)
	}
}
