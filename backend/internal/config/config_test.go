package config

import (
	"strings"
	"testing"
)

func TestLoadFromEnvironment(t *testing.T) {
	t.Setenv("APP_ENV", "test")
	t.Setenv("HTTP_HOST", "127.0.0.1")
	t.Setenv("HTTP_PORT", "9090")
	t.Setenv("POSTGRES_HOST", "postgres")
	t.Setenv("POSTGRES_PORT", "5433")
	t.Setenv("POSTGRES_DB", "autonexis_test")
	t.Setenv("POSTGRES_USER", "autonexis")
	t.Setenv("POSTGRES_PASSWORD", "secret")
	t.Setenv("POSTGRES_SSLMODE", "require")

	cfg, err := Load()
	if err != nil {
		t.Fatalf("Load() returned an error: %v", err)
	}

	if cfg.AppEnv != "test" {
		t.Fatalf("expected APP_ENV test, got %s", cfg.AppEnv)
	}
	if cfg.HTTP.Address() != "127.0.0.1:9090" {
		t.Fatalf("expected HTTP address 127.0.0.1:9090, got %s", cfg.HTTP.Address())
	}
	if cfg.Database.Host != "postgres" || cfg.Database.Port != 5433 {
		t.Fatalf(
			"expected PostgreSQL address postgres:5433, got %s:%d",
			cfg.Database.Host,
			cfg.Database.Port,
		)
	}
	if !strings.Contains(cfg.Database.DSN(), "autonexis_test") {
		t.Fatalf("expected database name in DSN, got %s", cfg.Database.DSN())
	}
	if !strings.Contains(cfg.Database.DSN(), "sslmode=require") {
		t.Fatalf("expected SSL mode in DSN, got %s", cfg.Database.DSN())
	}
}

func TestLoadRejectsInvalidPort(t *testing.T) {
	t.Setenv("HTTP_PORT", "invalid")

	if _, err := Load(); err == nil {
		t.Fatal("expected an error for invalid HTTP_PORT")
	}
}
