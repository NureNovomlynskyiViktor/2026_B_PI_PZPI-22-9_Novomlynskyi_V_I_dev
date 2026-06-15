package logger

import (
	"log/slog"
	"os"
	"strings"
)

func New(appEnv string) *slog.Logger {
	level := slog.LevelInfo
	if strings.EqualFold(appEnv, "local") || strings.EqualFold(appEnv, "development") {
		level = slog.LevelDebug
	}

	handler := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: level,
	})

	return slog.New(handler).With(
		"service", "autonexis-backend",
		"environment", appEnv,
	)
}
