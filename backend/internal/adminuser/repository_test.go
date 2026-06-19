package adminuser

import (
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

	if metadata["target_email"] != "owner@example.com" {
		t.Fatalf("unexpected target email: %#v", metadata["target_email"])
	}
	if metadata["target_role"] != auth.DefaultRoleCode {
		t.Fatalf("unexpected target role: %#v", metadata["target_role"])
	}
	if metadata["previous_active_state"] != true || metadata["new_active_state"] != false {
		t.Fatalf("unexpected active-state metadata: %#v", metadata)
	}
	if metadata["reason"] != reason {
		t.Fatalf("unexpected reason: %#v", metadata["reason"])
	}
}

func TestAuditMetadataOmitsBlankReason(t *testing.T) {
	metadata := auditMetadata(
		User{Email: "admin@example.com", Role: auth.AdministratorRoleCode, IsActive: false},
		User{Email: "admin@example.com", Role: auth.AdministratorRoleCode, IsActive: true},
		nil,
	)

	if _, ok := metadata["reason"]; ok {
		t.Fatalf("reason should be omitted when absent: %#v", metadata)
	}
}
