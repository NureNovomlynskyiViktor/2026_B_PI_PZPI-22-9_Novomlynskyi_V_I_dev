package auth

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"strings"
)

var (
	ErrUserNotFound       = errors.New("user not found")
	ErrRoleNotFound       = errors.New("role not found")
	ErrEmailAlreadyExists = errors.New("email already exists")
)

type Repository interface {
	GetRoleByCode(ctx context.Context, code string) (Role, error)
	CreateUser(
		ctx context.Context,
		roleID string,
		email string,
		passwordHash string,
		fullName string,
	) (User, error)
	GetUserByEmail(ctx context.Context, email string) (UserWithPassword, error)
	GetUserByID(ctx context.Context, id string) (User, error)
}

type PostgresRepository struct {
	db *sql.DB
}

func NewPostgresRepository(db *sql.DB) *PostgresRepository {
	return &PostgresRepository{db: db}
}

func (r *PostgresRepository) GetRoleByCode(
	ctx context.Context,
	code string,
) (Role, error) {
	const query = `
		SELECT id, code
		FROM roles
		WHERE code = $1
	`

	var role Role
	if err := r.db.QueryRowContext(ctx, query, code).Scan(
		&role.ID,
		&role.Code,
	); errors.Is(err, sql.ErrNoRows) {
		return Role{}, ErrRoleNotFound
	} else if err != nil {
		return Role{}, fmt.Errorf("query role by code: %w", err)
	}

	return role, nil
}

func (r *PostgresRepository) CreateUser(
	ctx context.Context,
	roleID string,
	email string,
	passwordHash string,
	fullName string,
) (User, error) {
	const query = `
		INSERT INTO users (
			role_id,
			email,
			password_hash,
			full_name
		)
		VALUES ($1, $2, $3, $4)
		RETURNING
			id,
			role_id,
			$5::varchar,
			email,
			full_name,
			is_active,
			created_at,
			updated_at
	`

	user, err := scanUser(r.db.QueryRowContext(
		ctx,
		query,
		roleID,
		email,
		passwordHash,
		fullName,
		DefaultRoleCode,
	))
	if err != nil {
		if isUniqueEmailError(err) {
			return User{}, ErrEmailAlreadyExists
		}
		return User{}, fmt.Errorf("insert user: %w", err)
	}

	return user, nil
}

func (r *PostgresRepository) GetUserByEmail(
	ctx context.Context,
	email string,
) (UserWithPassword, error) {
	const query = `
		SELECT
			users.id,
			users.role_id,
			roles.code,
			users.email,
			users.full_name,
			users.is_active,
			users.created_at,
			users.updated_at,
			users.password_hash
		FROM users
		INNER JOIN roles ON roles.id = users.role_id
		WHERE lower(users.email) = lower($1)
	`

	user, err := scanUserWithPassword(r.db.QueryRowContext(ctx, query, email))
	if errors.Is(err, sql.ErrNoRows) {
		return UserWithPassword{}, ErrUserNotFound
	}
	if err != nil {
		return UserWithPassword{}, fmt.Errorf("query user by email: %w", err)
	}

	return user, nil
}

func (r *PostgresRepository) GetUserByID(
	ctx context.Context,
	id string,
) (User, error) {
	const query = `
		SELECT
			users.id,
			users.role_id,
			roles.code,
			users.email,
			users.full_name,
			users.is_active,
			users.created_at,
			users.updated_at
		FROM users
		INNER JOIN roles ON roles.id = users.role_id
		WHERE users.id = $1
	`

	user, err := scanUser(r.db.QueryRowContext(ctx, query, id))
	if errors.Is(err, sql.ErrNoRows) {
		return User{}, ErrUserNotFound
	}
	if err != nil {
		return User{}, fmt.Errorf("query user by ID: %w", err)
	}

	return user, nil
}

type scanner interface {
	Scan(dest ...any) error
}

func scanUser(row scanner) (User, error) {
	var user User
	if err := row.Scan(
		&user.ID,
		&user.RoleID,
		&user.Role,
		&user.Email,
		&user.FullName,
		&user.IsActive,
		&user.CreatedAt,
		&user.UpdatedAt,
	); err != nil {
		return User{}, err
	}

	return user, nil
}

func scanUserWithPassword(row scanner) (UserWithPassword, error) {
	var (
		user         UserWithPassword
		passwordHash sql.NullString
	)
	if err := row.Scan(
		&user.ID,
		&user.RoleID,
		&user.Role,
		&user.Email,
		&user.FullName,
		&user.IsActive,
		&user.CreatedAt,
		&user.UpdatedAt,
		&passwordHash,
	); err != nil {
		return UserWithPassword{}, err
	}
	if passwordHash.Valid {
		user.PasswordHash = &passwordHash.String
	}

	return user, nil
}

func isUniqueEmailError(err error) bool {
	message := err.Error()
	return strings.Contains(message, "users_email_key") ||
		strings.Contains(message, "duplicate key")
}
