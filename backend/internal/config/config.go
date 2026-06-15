package config

import (
	"fmt"
	"net"
	"net/url"
	"os"
	"strconv"
)

const (
	defaultAppEnv           = "local"
	defaultHTTPHost         = "0.0.0.0"
	defaultHTTPPort         = 8080
	defaultPostgresHost     = "localhost"
	defaultPostgresPort     = 5432
	defaultPostgresDatabase = "vehicle_monitoring"
	defaultPostgresUser     = "vehicle_monitoring"
	defaultPostgresPassword = "change_me"
	defaultPostgresSSLMode  = "disable"
)

type Config struct {
	AppEnv   string
	HTTP     HTTPConfig
	Database DatabaseConfig
}

type HTTPConfig struct {
	Host string
	Port int
}

func (c HTTPConfig) Address() string {
	return net.JoinHostPort(c.Host, strconv.Itoa(c.Port))
}

type DatabaseConfig struct {
	Host     string
	Port     int
	Name     string
	User     string
	Password string
	SSLMode  string
}

func (c DatabaseConfig) DSN() string {
	dsn := &url.URL{
		Scheme: "postgres",
		User:   url.UserPassword(c.User, c.Password),
		Host:   net.JoinHostPort(c.Host, strconv.Itoa(c.Port)),
		Path:   c.Name,
	}

	query := dsn.Query()
	query.Set("sslmode", c.SSLMode)
	dsn.RawQuery = query.Encode()

	return dsn.String()
}

func Load() (Config, error) {
	httpPort, err := envPort("HTTP_PORT", defaultHTTPPort)
	if err != nil {
		return Config{}, err
	}

	postgresPort, err := envPort("POSTGRES_PORT", defaultPostgresPort)
	if err != nil {
		return Config{}, err
	}

	cfg := Config{
		AppEnv: envOrDefault("APP_ENV", defaultAppEnv),
		HTTP: HTTPConfig{
			Host: envOrDefault("HTTP_HOST", defaultHTTPHost),
			Port: httpPort,
		},
		Database: DatabaseConfig{
			Host:     envOrDefault("POSTGRES_HOST", defaultPostgresHost),
			Port:     postgresPort,
			Name:     envOrDefault("POSTGRES_DB", defaultPostgresDatabase),
			User:     envOrDefault("POSTGRES_USER", defaultPostgresUser),
			Password: envOrDefault("POSTGRES_PASSWORD", defaultPostgresPassword),
			SSLMode:  envOrDefault("POSTGRES_SSLMODE", defaultPostgresSSLMode),
		},
	}

	if cfg.HTTP.Host == "" {
		return Config{}, fmt.Errorf("HTTP_HOST must not be empty")
	}
	if cfg.Database.Host == "" {
		return Config{}, fmt.Errorf("POSTGRES_HOST must not be empty")
	}
	if cfg.Database.Name == "" {
		return Config{}, fmt.Errorf("POSTGRES_DB must not be empty")
	}
	if cfg.Database.User == "" {
		return Config{}, fmt.Errorf("POSTGRES_USER must not be empty")
	}

	return cfg, nil
}

func envOrDefault(key, fallback string) string {
	if value, ok := os.LookupEnv(key); ok {
		return value
	}

	return fallback
}

func envPort(key string, fallback int) (int, error) {
	value, ok := os.LookupEnv(key)
	if !ok {
		return fallback, nil
	}

	port, err := strconv.Atoi(value)
	if err != nil || port < 1 || port > 65535 {
		return 0, fmt.Errorf("%s must be a number between 1 and 65535", key)
	}

	return port, nil
}
