# Sequence diagram – registration

Use case FR-05: a guest creates an account. The diagram covers registration only and shows the
alternative flow for an email that is already registered.

* Rendered: [`diagrams/sequence-register-login.png`](diagrams/sequence-register-login.png)
* TikZ source used in the report: [`diagrams/sequence-register-login.tex`](diagrams/sequence-register-login.tex)

The raw password exists only in the browser form, inside TLS, in the request object of
`AuthController` and in `AuthService`. `AuthService` hashes it with `IPasswordHasher`
(PBKDF2-HMAC-SHA512, 220,000 iterations, random 128-bit salt) before calling anything else, so
`UserManager`, the EF Core store and PostgreSQL only ever see the hash.

```mermaid
sequenceDiagram
    autonumber
    participant UI as RegisterPage (React)
    participant AC as AuthController (API)
    participant V as RegisterRequestValidator
    participant AS as AuthService (Application)
    participant PH as PasswordHasher (Identity)
    participant UM as UserManager (Identity + EF store)
    participant DB as PostgreSQL

    UI->>UI: Zod check (email format, password rules, passwords match)
    UI->>AC: POST /api/auth/register over HTTPS<br/>{firstName, lastName, email, password, confirmPassword}
    AC->>V: Validate(request) (before the action runs)
    V-->>AC: valid (invalid → 400 with errors)
    AC->>AS: RegisterAsync(firstName, lastName, email, password)
    AS->>UM: FindByEmailAsync(email)
    UM->>DB: SELECT … WHERE NormalizedEmail = @email
    DB-->>UM: row or nothing
    UM-->>AS: existing user or null
    alt user != null (email already registered)
        AS-->>AC: throw ConflictException("Email already in use")
        AC-->>UI: 409 Conflict {statusCode, message} (ExceptionMiddleware)
        UI->>UI: show error under the email field; nothing stored
    else new email
        AS->>PH: HashPassword(user, password)
        PH->>PH: salt ← 16 random bytes; key ← PBKDF2-HMAC-SHA512(password, salt, 220 000)
        PH-->>AS: passwordHash = Base64(v3 | PRF | iterations | salt | key)
        Note over AS: raw password dropped; only the hash goes further
        AS->>UM: CreateAsync(user {email, firstName, lastName, passwordHash})
        UM->>DB: INSERT INTO AspNetUsers (…, PasswordHash)
        AS->>UM: AddToRoleAsync(user, "CUSTOMER")
        UM->>DB: INSERT INTO AspNetUserRoles
        AS->>AS: create JWT (60 min) + 512-bit refresh token (7 days)
        AS->>UM: UpdateAsync(user {SHA-256(refreshToken)})
        UM->>DB: UPDATE AspNetUsers
        AS-->>AC: AuthResponseDto
        AC-->>UI: 200 OK {accessToken, refreshToken, expiresAt, userId, email, firstName, lastName, role}
        UI->>UI: authStore.login(); navigate home
    end
```
