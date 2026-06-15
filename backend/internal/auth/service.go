package auth

import (
	"context"
	"errors"
	"net/mail"
	"strings"
	"unicode"

	"github.com/NureNovomlynskyiViktor/2026_B_PI_PZPI-22-9_Novomlynskyi_V_I/backend/internal/identifier"
)

var (
	ErrInvalidInput       = errors.New("invalid auth input")
	ErrInvalidCredentials = errors.New("invalid credentials")
	ErrUnauthorized       = errors.New("unauthorized")
)

type Service interface {
	Register(ctx context.Context, request RegisterRequest) (AuthResponse, error)
	Login(ctx context.Context, request LoginRequest) (AuthResponse, error)
	CurrentUser(ctx context.Context, token string) (User, error)
}

type service struct {
	repository Repository
	hasher     PasswordHasher
	tokens     TokenManager
}

func NewService(
	repository Repository,
	hasher PasswordHasher,
	tokens TokenManager,
) Service {
	return &service{
		repository: repository,
		hasher:     hasher,
		tokens:     tokens,
	}
}

func (s *service) Register(
	ctx context.Context,
	request RegisterRequest,
) (AuthResponse, error) {
	email := normalizeEmail(request.Email)
	fullName := normalizeFullName(request)
	if !isEmail(email) || fullName == "" || !isStrongPassword(request.Password) {
		return AuthResponse{}, ErrInvalidInput
	}

	role, err := s.repository.GetRoleByCode(ctx, DefaultRoleCode)
	if err != nil {
		return AuthResponse{}, err
	}

	passwordHash, err := s.hasher.Hash(request.Password)
	if err != nil {
		return AuthResponse{}, err
	}

	user, err := s.repository.CreateUser(ctx, role.ID, email, passwordHash, fullName)
	if err != nil {
		return AuthResponse{}, err
	}

	return s.authResponse(user)
}

func (s *service) Login(
	ctx context.Context,
	request LoginRequest,
) (AuthResponse, error) {
	email := normalizeEmail(request.Email)
	if !isEmail(email) || request.Password == "" {
		return AuthResponse{}, ErrInvalidCredentials
	}

	user, err := s.repository.GetUserByEmail(ctx, email)
	if errors.Is(err, ErrUserNotFound) {
		return AuthResponse{}, ErrInvalidCredentials
	}
	if err != nil {
		return AuthResponse{}, err
	}
	if !user.IsActive || user.PasswordHash == nil {
		return AuthResponse{}, ErrInvalidCredentials
	}
	if !s.hasher.Verify(*user.PasswordHash, request.Password) {
		return AuthResponse{}, ErrInvalidCredentials
	}

	return s.authResponse(user.User)
}

func (s *service) CurrentUser(ctx context.Context, token string) (User, error) {
	claims, err := s.tokens.Validate(token)
	if err != nil {
		return User{}, ErrUnauthorized
	}
	if !identifier.IsUUID(claims.Subject) {
		return User{}, ErrUnauthorized
	}

	user, err := s.repository.GetUserByID(ctx, claims.Subject)
	if errors.Is(err, ErrUserNotFound) {
		return User{}, ErrUnauthorized
	}
	if err != nil {
		return User{}, err
	}
	if !user.IsActive {
		return User{}, ErrUnauthorized
	}

	return user, nil
}

func (s *service) authResponse(user User) (AuthResponse, error) {
	token, expiresAt, err := s.tokens.Generate(user)
	if err != nil {
		return AuthResponse{}, err
	}

	return AuthResponse{
		User:        user,
		AccessToken: token,
		TokenType:   "Bearer",
		ExpiresAt:   expiresAt.Unix(),
	}, nil
}

func normalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

func normalizeFullName(request RegisterRequest) string {
	if strings.TrimSpace(request.FullName) != "" {
		return strings.TrimSpace(request.FullName)
	}

	return strings.TrimSpace(
		strings.TrimSpace(request.FirstName) + " " + strings.TrimSpace(request.LastName),
	)
}

func isEmail(email string) bool {
	address, err := mail.ParseAddress(email)
	return err == nil && address.Address == email
}

func isStrongPassword(password string) bool {
	if len(password) < 8 {
		return false
	}

	var hasUpper, hasLower, hasDigit, hasSpecial bool
	for _, character := range password {
		switch {
		case unicode.IsUpper(character):
			hasUpper = true
		case unicode.IsLower(character):
			hasLower = true
		case unicode.IsDigit(character):
			hasDigit = true
		case unicode.IsPunct(character) || unicode.IsSymbol(character):
			hasSpecial = true
		}
	}

	return hasUpper && hasLower && hasDigit && hasSpecial
}
