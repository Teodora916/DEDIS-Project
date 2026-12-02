# Sequence diagram – registration and login

Use case: a guest creates an account and logs in (FR-05).
LaTeX version for the report: [`diagrams/sequence-register-login.tex`](diagrams/sequence-register-login.tex).

```mermaid
sequenceDiagram
    autonumber
    actor G as Guest
    participant UI as React client
    participant AC as AuthController
    participant AS as AuthService
    participant UM as UserManager (Identity)
    participant DB as PostgreSQL

    G->>UI: fill in name, email, password
    UI->>AC: POST /api/auth/register {dto}
    Note over AC: FluentValidation<br/>RegisterRequestValidator
    AC->>AS: RegisterAsync(dto)
    AS->>UM: FindByEmailAsync(email)
    UM->>DB: SELECT AspNetUsers
    DB-->>UM: none
    AS->>UM: CreateAsync(user, password)
    Note over UM: random 128-bit salt<br/>PBKDF2-SHA512, 100k iterations
    UM->>DB: INSERT AspNetUsers (PasswordHash)
    AS->>UM: AddToRoleAsync(user, "CUSTOMER")
    UM->>DB: INSERT AspNetUserRoles
    AS->>AS: create JWT + refresh token
    AS->>UM: UpdateAsync(user) (refresh token hash)
    AS-->>AC: AuthResponseDto
    AC-->>UI: 200 OK {accessToken, refreshToken, user}
    UI->>UI: authStore.login() (persisted)

    Note over G,DB: later: login
    G->>UI: email + password
    UI->>AC: POST /api/auth/login
    AC->>AS: LoginAsync(dto)
    AS->>UM: FindByEmailAsync + CheckPasswordSignInAsync
    Note over UM: read salt from PasswordHash,<br/>re-hash, constant-time compare
    alt password correct
        AS-->>AC: AuthResponseDto
        AC-->>UI: 200 OK {tokens}
    else wrong password
        AS-->>AC: UnauthorizedException
        AC-->>UI: 401 {message}
    end
```
