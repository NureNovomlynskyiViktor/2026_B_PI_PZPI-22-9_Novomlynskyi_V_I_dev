package auth

import (
	"context"
	"errors"
	"testing"
	"time"
)

const (
	testUserID = "22222222-2222-2222-2222-222222222222"
	testRoleID = "00000000-0000-0000-0000-000000000001"
)

type repositoryStub struct {
	role           Role
	user           User
	userWithPass   UserWithPassword
	errRole        error
	errCreate      error
	errEmailLookup error
	errIDLookup    error
	createRoleID   string
	createEmail    string
	createFullName string
	createHash     string
	lookupEmail    string
	roleCode       string
}

func (r *repositoryStub) GetRoleByCode(_ context.Context, code string) (Role, error) {
	r.roleCode = code
	if r.errRole != nil {
		return Role{}, r.errRole
	}
	return r.role, nil
}

func (r *repositoryStub) CreateUser(
	_ context.Context,
	roleID string,
	email string,
	passwordHash string,
	fullName string,
) (User, error) {
	r.createRoleID = roleID
	r.createEmail = email
	r.createFullName = fullName
	r.createHash = passwordHash
	if r.errCreate != nil {
		return User{}, r.errCreate
	}
	return r.user, nil
}

func (r *repositoryStub) GetUserByEmail(_ context.Context, email string) (UserWithPassword, error) {
	r.lookupEmail = email
	if r.errEmailLookup != nil {
		return UserWithPassword{}, r.errEmailLookup
	}
	return r.userWithPass, nil
}

func (r *repositoryStub) GetUserByID(context.Context, string) (User, error) {
	if r.errIDLookup != nil {
		return User{}, r.errIDLookup
	}
	return r.user, nil
}

type hasherStub struct {
	hash     string
	valid    bool
	hashErr  error
	rawValue string
}

func (h *hasherStub) Hash(password string) (string, error) {
	h.rawValue = password
	return h.hash, h.hashErr
}

func (h *hasherStub) Verify(string, string) bool {
	return h.valid
}

type tokenManagerStub struct {
	token     string
	expiresAt time.Time
	claims    TokenClaims
	errGen    error
	errVal    error
}

func (t tokenManagerStub) Generate(User) (string, time.Time, error) {
	return t.token, t.expiresAt, t.errGen
}

func (t tokenManagerStub) Validate(string) (TokenClaims, error) {
	return t.claims, t.errVal
}

func TestServiceRegisterCreatesVehicleOwner(t *testing.T) {
	repository := &repositoryStub{
		role: Role{ID: testRoleID, Code: DefaultRoleCode},
		user: User{
			ID:       testUserID,
			RoleID:   testRoleID,
			Role:     DefaultRoleCode,
			Email:    "user@example.com",
			FullName: "Viktor Novomlynskyi",
			IsActive: true,
		},
	}
	hasher := &hasherStub{hash: "hashed-password"}
	service := NewService(
		repository,
		hasher,
		tokenManagerStub{token: "jwt", expiresAt: time.Unix(100, 0)},
	)

	result, err := service.Register(context.Background(), RegisterRequest{
		Email:     "USER@example.com",
		Password:  "StrongPassword123!",
		FirstName: "Viktor",
		LastName:  "Novomlynskyi",
	})
	if err != nil {
		t.Fatalf("Register() returned an error: %v", err)
	}
	if repository.createRoleID != testRoleID {
		t.Fatalf("expected vehicle_owner role ID, got %s", repository.createRoleID)
	}
	if repository.roleCode != DefaultRoleCode {
		t.Fatalf("expected vehicle_owner role lookup, got %s", repository.roleCode)
	}
	if repository.createEmail != "user@example.com" {
		t.Fatalf("expected normalized email, got %s", repository.createEmail)
	}
	if repository.createFullName != "Viktor Novomlynskyi" {
		t.Fatalf("expected full name to be built from first and last name, got %s", repository.createFullName)
	}
	if hasher.rawValue != "StrongPassword123!" {
		t.Fatal("password was not passed to hasher")
	}
	if repository.createHash != "hashed-password" {
		t.Fatalf("expected hashed password to be stored, got %q", repository.createHash)
	}
	if repository.createHash == hasher.rawValue {
		t.Fatal("plaintext password was stored")
	}
	if result.AccessToken != "jwt" || result.TokenType != "Bearer" {
		t.Fatalf("unexpected auth response: %#v", result)
	}
	if result.User.Role != DefaultRoleCode {
		t.Fatalf("expected registered user role vehicle_owner, got %s", result.User.Role)
	}
}

func TestServiceRegisterValidationAndDuplicateEmail(t *testing.T) {
	service := NewService(&repositoryStub{}, &hasherStub{}, tokenManagerStub{})
	if _, err := service.Register(context.Background(), RegisterRequest{
		Email:     "bad",
		Password:  "weak",
		FirstName: "Viktor",
	}); !errors.Is(err, ErrInvalidInput) {
		t.Fatalf("expected ErrInvalidInput, got %v", err)
	}

	duplicateRepository := &repositoryStub{
		role:      Role{ID: testRoleID, Code: DefaultRoleCode},
		errCreate: ErrEmailAlreadyExists,
	}
	service = NewService(
		duplicateRepository,
		&hasherStub{hash: "hashed-password"},
		tokenManagerStub{},
	)
	if _, err := service.Register(context.Background(), RegisterRequest{
		Email:    "USER@example.com",
		Password: "StrongPassword123!",
		FullName: "Viktor Novomlynskyi",
	}); !errors.Is(err, ErrEmailAlreadyExists) {
		t.Fatalf("expected ErrEmailAlreadyExists, got %v", err)
	}
	if duplicateRepository.createEmail != "user@example.com" {
		t.Fatalf("expected duplicate check to use normalized email, got %s", duplicateRepository.createEmail)
	}
}

func TestServiceRegisterReturnsUsableJWTForCurrentUser(t *testing.T) {
	user := User{
		ID:       testUserID,
		RoleID:   testRoleID,
		Role:     DefaultRoleCode,
		Email:    "owner2@example.com",
		FullName: "New Vehicle Owner",
		IsActive: true,
	}
	repository := &repositoryStub{
		role: Role{ID: testRoleID, Code: DefaultRoleCode},
		user: user,
	}
	tokens := NewJWTManager("test-secret", time.Hour)
	service := NewService(
		repository,
		&hasherStub{hash: "hashed-password"},
		tokens,
	)

	result, err := service.Register(context.Background(), RegisterRequest{
		FullName: "New Vehicle Owner",
		Email:    "Owner2@Example.com",
		Password: "SecurePass123!",
	})
	if err != nil {
		t.Fatalf("Register() returned an error: %v", err)
	}

	current, err := service.CurrentUser(context.Background(), result.AccessToken)
	if err != nil {
		t.Fatalf("CurrentUser() with returned token failed: %v", err)
	}
	if current.ID != testUserID || current.Role != DefaultRoleCode {
		t.Fatalf("unexpected current user from returned token: %#v", current)
	}
}

func TestServiceLogin(t *testing.T) {
	hash := "hashed-password"
	repository := &repositoryStub{
		userWithPass: UserWithPassword{
			User: User{
				ID:       testUserID,
				Role:     DefaultRoleCode,
				Email:    "user@example.com",
				IsActive: true,
			},
			PasswordHash: &hash,
		},
	}
	service := NewService(
		repository,
		&hasherStub{valid: true},
		tokenManagerStub{token: "jwt"},
	)

	result, err := service.Login(context.Background(), LoginRequest{
		Email:    "user@example.com",
		Password: "StrongPassword123!",
	})
	if err != nil {
		t.Fatalf("Login() returned an error: %v", err)
	}
	if result.AccessToken != "jwt" {
		t.Fatalf("expected token jwt, got %s", result.AccessToken)
	}
	if repository.lookupEmail != "user@example.com" {
		t.Fatalf("expected normalized login email, got %s", repository.lookupEmail)
	}
}

func TestServiceLoginRejectsInvalidCredentials(t *testing.T) {
	service := NewService(
		&repositoryStub{errEmailLookup: ErrUserNotFound},
		&hasherStub{},
		tokenManagerStub{},
	)
	if _, err := service.Login(context.Background(), LoginRequest{
		Email:    "missing@example.com",
		Password: "StrongPassword123!",
	}); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("expected ErrInvalidCredentials for missing user, got %v", err)
	}

	service = NewService(
		&repositoryStub{userWithPass: UserWithPassword{User: User{IsActive: true}}},
		&hasherStub{valid: false},
		tokenManagerStub{},
	)
	if _, err := service.Login(context.Background(), LoginRequest{
		Email:    "user@example.com",
		Password: "WrongPassword123!",
	}); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("expected ErrInvalidCredentials for invalid password, got %v", err)
	}
}

func TestServiceLoginRejectsInactiveUserAndAllowsReactivatedUser(t *testing.T) {
	hash := "hashed-password"
	service := NewService(
		&repositoryStub{userWithPass: UserWithPassword{
			User:         User{Email: "user@example.com", IsActive: false},
			PasswordHash: &hash,
		}},
		&hasherStub{valid: true},
		tokenManagerStub{},
	)
	if _, err := service.Login(context.Background(), LoginRequest{
		Email:    "user@example.com",
		Password: "StrongPassword123!",
	}); !errors.Is(err, ErrInvalidCredentials) {
		t.Fatalf("expected ErrInvalidCredentials for inactive user, got %v", err)
	}

	service = NewService(
		&repositoryStub{userWithPass: UserWithPassword{
			User:         User{ID: testUserID, Email: "user@example.com", IsActive: true},
			PasswordHash: &hash,
		}},
		&hasherStub{valid: true},
		tokenManagerStub{token: "jwt"},
	)
	result, err := service.Login(context.Background(), LoginRequest{
		Email:    "user@example.com",
		Password: "StrongPassword123!",
	})
	if err != nil {
		t.Fatalf("expected reactivated user to login, got %v", err)
	}
	if result.AccessToken != "jwt" {
		t.Fatalf("expected jwt token, got %q", result.AccessToken)
	}
}

func TestServiceCurrentUser(t *testing.T) {
	service := NewService(
		&repositoryStub{user: User{ID: testUserID, Email: "user@example.com", IsActive: true}},
		&hasherStub{},
		tokenManagerStub{claims: TokenClaims{Subject: testUserID}},
	)

	user, err := service.CurrentUser(context.Background(), "jwt")
	if err != nil {
		t.Fatalf("CurrentUser() returned an error: %v", err)
	}
	if user.ID != testUserID {
		t.Fatalf("expected user ID %s, got %s", testUserID, user.ID)
	}

	service = NewService(
		&repositoryStub{},
		&hasherStub{},
		tokenManagerStub{errVal: ErrInvalidToken},
	)
	if _, err := service.CurrentUser(context.Background(), "bad"); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized, got %v", err)
	}
}

func TestServiceCurrentUserRejectsExistingTokenForInactiveUser(t *testing.T) {
	service := NewService(
		&repositoryStub{user: User{ID: testUserID, Email: "user@example.com", IsActive: false}},
		&hasherStub{},
		tokenManagerStub{claims: TokenClaims{Subject: testUserID}},
	)

	if _, err := service.CurrentUser(context.Background(), "previously-issued-token"); !errors.Is(err, ErrUnauthorized) {
		t.Fatalf("expected ErrUnauthorized for inactive user token, got %v", err)
	}
}
