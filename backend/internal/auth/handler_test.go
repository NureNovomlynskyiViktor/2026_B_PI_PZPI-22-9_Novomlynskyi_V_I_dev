package auth

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

type serviceStub struct {
	response AuthResponse
	user     User
	register RegisterRequest
	err      error
	token    string
}

func (s *serviceStub) Register(_ context.Context, request RegisterRequest) (AuthResponse, error) {
	s.register = request
	return s.response, s.err
}

func (s *serviceStub) Login(context.Context, LoginRequest) (AuthResponse, error) {
	return s.response, s.err
}

func (s *serviceStub) CurrentUser(_ context.Context, token string) (User, error) {
	s.token = token
	return s.user, s.err
}

func TestHandlerRegisterSuccess(t *testing.T) {
	service := &serviceStub{response: AuthResponse{AccessToken: "jwt"}}
	handler := NewHandler(
		service,
		testLogger(),
	)
	request := httptest.NewRequest(
		http.MethodPost,
		"/api/v1/auth/register",
		strings.NewReader(`{"full_name":"New Vehicle Owner","email":"user@example.com","password":"StrongPassword123!"}`),
	)
	recorder := httptest.NewRecorder()

	handler.Register(recorder, request)

	if recorder.Code != http.StatusCreated {
		t.Fatalf("expected status %d, got %d", http.StatusCreated, recorder.Code)
	}
	if !strings.Contains(recorder.Body.String(), `"access_token":"jwt"`) {
		t.Fatalf("expected auth response, got %s", recorder.Body.String())
	}
	if service.register.FullName != "New Vehicle Owner" {
		t.Fatalf("expected full_name to be decoded, got %#v", service.register)
	}
}

func TestHandlerRegisterDuplicateEmail(t *testing.T) {
	handler := NewHandler(&serviceStub{err: ErrEmailAlreadyExists}, testLogger())
	request := httptest.NewRequest(
		http.MethodPost,
		"/api/v1/auth/register",
		strings.NewReader(`{"email":"user@example.com","password":"StrongPassword123!","first_name":"Viktor"}`),
	)
	recorder := httptest.NewRecorder()

	handler.Register(recorder, request)

	if recorder.Code != http.StatusConflict {
		t.Fatalf("expected status %d, got %d", http.StatusConflict, recorder.Code)
	}
}

func TestHandlerRegisterRejectsClientRole(t *testing.T) {
	handler := NewHandler(&serviceStub{}, testLogger())
	request := httptest.NewRequest(
		http.MethodPost,
		"/api/v1/auth/register",
		strings.NewReader(`{
			"full_name":"New Vehicle Owner",
			"email":"user@example.com",
			"password":"StrongPassword123!",
			"role":"administrator"
		}`),
	)
	recorder := httptest.NewRecorder()

	handler.Register(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func TestHandlerLoginInvalidCredentials(t *testing.T) {
	handler := NewHandler(&serviceStub{err: ErrInvalidCredentials}, testLogger())
	request := httptest.NewRequest(
		http.MethodPost,
		"/api/v1/auth/login",
		strings.NewReader(`{"email":"user@example.com","password":"WrongPassword123!"}`),
	)
	recorder := httptest.NewRecorder()

	handler.Login(recorder, request)

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected status %d, got %d", http.StatusUnauthorized, recorder.Code)
	}
}

func TestHandlerMe(t *testing.T) {
	service := &serviceStub{user: User{ID: testUserID, Email: "user@example.com"}}
	handler := NewHandler(service, testLogger())
	request := httptest.NewRequest(http.MethodGet, "/api/v1/auth/me", nil)
	request.Header.Set("Authorization", "Bearer jwt")
	recorder := httptest.NewRecorder()

	handler.Me(recorder, request)

	if recorder.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, recorder.Code)
	}
	if service.token != "jwt" {
		t.Fatalf("expected token jwt, got %s", service.token)
	}
	if strings.Contains(recorder.Body.String(), "password_hash") {
		t.Fatal("response exposed password_hash")
	}
}

func TestHandlerMeRequiresToken(t *testing.T) {
	handler := NewHandler(&serviceStub{}, testLogger())
	request := httptest.NewRequest(http.MethodGet, "/api/v1/auth/me", nil)
	recorder := httptest.NewRecorder()

	handler.Me(recorder, request)

	if recorder.Code != http.StatusUnauthorized {
		t.Fatalf("expected status %d, got %d", http.StatusUnauthorized, recorder.Code)
	}
}

func TestHandlerDoesNotExposeInternalErrors(t *testing.T) {
	handler := NewHandler(&serviceStub{err: errors.New("database details")}, testLogger())
	request := httptest.NewRequest(
		http.MethodPost,
		"/api/v1/auth/login",
		strings.NewReader(`{"email":"user@example.com","password":"StrongPassword123!"}`),
	)
	recorder := httptest.NewRecorder()

	handler.Login(recorder, request)

	if recorder.Code != http.StatusInternalServerError {
		t.Fatalf("expected status %d, got %d", http.StatusInternalServerError, recorder.Code)
	}
	if strings.Contains(recorder.Body.String(), "database details") {
		t.Fatal("response exposed an internal error")
	}
}

func TestHandlerRejectsMalformedJSON(t *testing.T) {
	handler := NewHandler(&serviceStub{}, testLogger())
	request := httptest.NewRequest(
		http.MethodPost,
		"/api/v1/auth/login",
		strings.NewReader(`{"email":`),
	)
	recorder := httptest.NewRecorder()

	handler.Login(recorder, request)

	if recorder.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, recorder.Code)
	}
}

func testLogger() *slog.Logger {
	return slog.New(slog.NewTextHandler(io.Discard, nil))
}
