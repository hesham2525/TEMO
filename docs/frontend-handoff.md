# ICON.EG Store: Frontend Developer Handoff

Generated: 2026-11-09. 37 operations. OpenAPI 3.0.4.

## How to use this handoff

Upload this Markdown file and openapi.json to ChatGPT together. The PDF is a readable copy. Import openapi.json into an API client or a generator for request/response types. The OpenAPI document describes the current implemented contract; the business chapters explain workflows and constraints. Do not invent endpoints, fields, roles, refresh tokens or unsupported features. Ask about product/UI choices that the backend does not define.

Deployment hostname: temo.runasp.net. Use an HTTPS base URL after the host's TLS binding is working. TLS failed during an earlier deployment check; this handoff does not certify deployment health. Keep the base URL configurable. The exported specification intentionally has no fixed production server URL.

Live documentation, when Swagger__Enabled=true: /swagger/index.html. Live OpenAPI: /swagger/v1/swagger.json. The root / has no frontend homepage.

## Business and UI overview

This is a mobile-phone shop management API. Each product is one physical phone, not a SKU with a quantity. Owners manage staff, inventory, acquisitions, sales, receipts, cancellations, standalone commissions, expenses and financial reporting. Employees read available inventory, customer requests and matches. Customers can submit a request anonymously and receive safe product matches. Matching recommends candidates; it never sells, reserves or fulfills automatically.

Suggested screens: username login; available inventory and product details; customer requests and matches; Owner-only staff, inventory editor, acquisition details, sale/payment/cancellation screens, commissions, expenses and financial reports. Hide Owner-only actions from Employees and still handle server 403 responses. Do not display sensitive fields merely because a shared client type contains them.

POST /api/auth/login takes userName and password. Use the returned accessToken as Authorization: Bearer <token>. Swagger Authorize takes only the raw token. Tokens expire after 15 minutes; there is no refresh endpoint. A 401 requires a new login; a 403 means insufficient access. Avoid infinite retry loops. Logout clears client credentials. Disabled accounts and security-stamp changes revoke existing tokens. Owner password change revokes existing tokens, including the current one. Never put account passwords, signing keys or deployment credentials in frontend code or this documentation.

Only Owner and Employee exist. There is no public account signup or role-management API. Initial Owner creation is an operator task, not a frontend flow. Username login does not accept email. A username change endpoint is not provided. There is no /me endpoint; do not invent one. Decoding JWT claims may guide UI visibility but server authorization is authoritative.

Use named enum strings rather than numbers. Preserve decimal money values to two places and avoid floating-point arithmetic for totals. Use server totals for financial reports. Calendar-date inputs use YYYY-MM-DD and business reports use Africa/Cairo; do not substitute the browser timezone. UTC timestamps and business dates have different meanings. Handle validation-problem responses, 404, conflict 409 and rate-limit 429 where documented. Unknown request fields can be rejected, so send only contract fields. Confirm cancellation/refund actions explicitly and do not blindly retry writes after an uncertain network result.

## Authentication, permissions and setup reference

## HTTP contract

Use HTTPS and `Authorization: Bearer <accessToken>` on internal requests.

| Method and route | Access | Request |
| --- | --- | --- |
| `POST /api/auth/login` | Anonymous, including Owner/Employee login | `{ "userName": "...", "password": "..." }` |
| `POST /api/auth/change-password` | Owner | `{ "currentPassword": "...", "newPassword": "..." }` |
| `POST /api/employees` | Owner | `{ "userName": "...", "password": "..." }` |
| `GET /api/employees` | Owner | None |
| `PATCH /api/employees/{id}/status` | Owner | `{ "isEnabled": false }` or `true` |

Login returns `{ accessToken, tokenType: "Bearer", expiresAt }` with a 15-minute JWT and `Cache-Control: no-store`. Invalid credentials, disabled/locked accounts, invalid/expired/revoked tokens return 401. Valid Employee credentials on Owner-only endpoints return 403. Five failed password attempts lock an account for 15 minutes. No refresh tokens are issued; log in again after expiry. Account enabled state, lockout, security stamp and exact current role are validated against the database on every authenticated request. Disabling or re-enabling rotates the stamp, so old tokens stay revoked after re-enabling.

Employee creation always assigns `Employee`; client-supplied roles/permissions are ignored. It returns 201 with `{ id, userName, isEnabled }`; listing returns an array of that same DTO; status updates return that DTO or 404 when the ID does not belong exclusively to an Employee. Invalid account data or weak/duplicate credentials return 400. No endpoint can modify an Owner's status, change roles, or register a public account. Passwords are never logged by this application; do not enable request-body logging on these routes at a proxy or middleware layer.

## Authorization policies

Unannotated endpoints and bare `RequireAuthorization()`/`[Authorize]` default to **Owner-only**. Login and public customer-request submission are the only shipped anonymous endpoints. Assign named policies through `RequireAuthorization(Policies.X)` or `[Authorize(Policy = Policies.X)]`.

| Policy | Owner | Employee | Use |
| --- | --- | --- | --- |
| `ReadInventory` | Yes | Yes | GET available products, with an explicit safe DTO |
| `ReadRequests` | Yes | Yes | GET customer requests, with an explicit safe DTO |
| `ReadMatching` | Yes | Yes | GET smart matching, with an explicit safe DTO |
| `ManageInventory` | Yes | No | Product create/update/delete |
| `ManageRequests` | Yes | No | Customer request changes |
| `Finance` | Yes | No | Acquisition details, sales, commissions, expenses, recorded payments/refunds and financial reports; future financial modules must also use Owner-only policies |
| `ChangeOwnPassword` | Yes | No | Change the signed-in Owner password using the current password |
| `ManageEmployees` | Yes | No | Employee accounts |

Do not apply a read policy to an entire route group containing writes. Employee-readable routes must project only approved fields, including nested matching objects; never serialize database entities or include purchase costs, margins, commission amounts, financial balances, payment details or financial aggregates. Separate Owner-only financial projections/endpoints. Employees see available products, including catalog selling price, but never free-text Owner inventory notes. Authenticated Employees may read complete customer request details, including customer contact information and the customer's desired budget. Public submission returns requestId, confirmation, and the top 10 safe product matches. Smart Matching is available to Owner and Employee through ReadMatching; Commissions are Owner-only through Finance; expense management and combined financial reports are also Owner-only. Balances and reconciliation are outside the current scope.

Deploy behind HTTPS with SQL Server and a secret provider for the signing key. The server fails startup if the key is absent or too short. Key rotation revokes all existing tokens. For Internet exposure, configure login rate limiting at the trusted ingress in addition to per-account lockout. Do not cache or log tokens.



## Endpoint index

| Method | Route | Summary | Access |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Log in as Owner or Employee | Anonymous |
| POST | `/api/auth/change-password` | Change the signed-in Owner's password | Owner |
| POST | `/api/commissions` | Record an independent, fully received commission | Owner |
| GET | `/api/commissions` | List commissions, newest first | Owner |
| GET | `/api/commissions/{id}` | Get commission details with original payments and reversals | Owner |
| POST | `/api/commissions/{id}/cancel` | Cancel an Active commission after confirming the refund | Owner |
| GET | `/api/customer-requests` | List and filter saved customer requests | Owner / Employee |
| GET | `/api/customer-requests/{id}` | Get complete customer request details | Owner / Employee |
| PATCH | `/api/customer-requests/{id}/status` | Change customer request status | Owner |
| GET | `/api/financials/daily-collections` | Get net sales collections by payment method | Owner |
| POST | `/api/employees` | Create an Employee account | Owner |
| GET | `/api/employees` | List Employee accounts | Owner |
| PATCH | `/api/employees/{id}/status` | Enable or disable an Employee account | Owner |
| POST | `/api/expenses` | Record a manual single-method expense | Owner |
| GET | `/api/expenses` | List expenses by spending date, method and status | Owner |
| GET | `/api/expenses/{id}` | Get an expense and its correction reversal | Owner |
| POST | `/api/expenses/{id}/cancel` | Cancel an Active expense with a confirmed correction | Owner |
| GET | `/api/financials/overview` | Get financial totals for a required custom date range | Owner |
| GET | `/api/financials/daily` | Get daily combined sales, commissions and expense totals | Owner |
| GET | `/api/financials/monthly` | Get financial totals for a calendar month | Owner |
| GET | `/api/financials/collections-breakdown` | Get per-sale and per-commission collections with separate negative refunds | Owner |
| GET | `/api/financials/transactions` | Get individual financial events with positive amounts and explicit direction | Owner |
| GET | `/api/financials/expenses-breakdown` | Get expense outflows and separate correction events | Owner |
| GET | `/api/products/{id}/acquisition` | Get private acquisition details | Owner |
| PUT | `/api/products/{id}/acquisition` | Set acquisition seller details | Owner |
| POST | `/api/products` | Register one physical phone | Owner |
| GET | `/api/products` | List and filter inventory | Owner / Employee |
| GET | `/api/products/{id}` | Get a phone's details | Owner / Employee |
| PUT | `/api/products/{id}` | Update an Available phone | Owner |
| DELETE | `/api/products/{id}` | Soft-delete an Available phone | Owner |
| POST | `/api/public/customer-requests` | Submit a customer's phone requirements | Anonymous |
| POST | `/api/sales` | Sell an Available phone with full split payment | Owner |
| GET | `/api/sales` | List historical sales | Owner |
| GET | `/api/sales/{id}` | Get a sale with buyer, payment and reversal details | Owner |
| POST | `/api/sales/{id}/cancel` | Cancel a Completed sale after confirming the refund | Owner |
| GET | `/api/customer-requests/{id}/matches` | Rank available phones for a saved customer request | Owner / Employee |
| GET | `/api/products/{id}/matching-requests` | Rank interested Active requests for an Available phone | Owner / Employee |

## Detailed endpoint contracts

Schemas referenced below are included in the schema appendix. Required fields are listed in each schema. Optional properties may still have business validation rules in the module chapters.

### POST /api/auth/login

Log in as Owner or Employee

Owner and Employee both log in with userName and password only. Email is not accepted. Returns a 15-minute access token. Invalid, disabled or locked accounts return 401. Five failed attempts lock an account for 15 minutes.

Anonymous access.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/LoginRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/TokenResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request"
    },
    "401": {
      "description": "Unauthorized"
    }
  },
  "security": []
}
```

### POST /api/auth/change-password

Change the signed-in Owner's password

Requires currentPassword and newPassword (12 to 256 characters, upper/lowercase, digit and symbol). Changes only the authenticated account. Revokes all old tokens; log in again. Five incorrect current-password attempts lock the account.

Owner access only.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/ChangePasswordRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "204": {
      "description": "No Content"
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/commissions

Record an independent, fully received commission

No inventory or sale relationship. Supply 1 to 100 positive payments totaling Amount exactly; repeated payment methods are allowed.

Owner access only.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CreateCommissionRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "201": {
      "description": "Created",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CommissionResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/commissions

List commissions, newest first

Optional status, original payment method and inclusive shop-local creation StartDate/EndDate (YYYY-MM-DD). Defaults page 1/20, maximum page size 100. Missing date bounds are unbounded.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "Status",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/CommissionStatus"
      }
    },
    {
      "name": "StartDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "EndDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "PaymentMethod",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/PaymentMethod"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CommissionPage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/commissions/{id}

Get commission details with original payments and reversals

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CommissionResponse"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/commissions/{id}/cancel

Cancel an Active commission after confirming the refund

Requires cancellationReason and refundConfirmed=true. Preserves original payments and records one reversal per payment at cancellation time atomically. Does not transfer money.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CancelCommissionRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CommissionResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    },
    "409": {
      "description": "Conflict",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/customer-requests

List and filter saved customer requests

Includes contact information. Filter by status, brand, acceptable model or condition. All statuses remain saved. Newest first; page defaults to 1/20, maximum size 100.

Owner or Employee access.

```json
{
  "parameters": [
    {
      "name": "Status",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/CustomerRequestStatus"
      }
    },
    {
      "name": "Brand",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "Model",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "Condition",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/ProductCondition"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CustomerRequestPage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/customer-requests/{id}

Get complete customer request details

Includes customer name, phone, acceptable models and requested specifications. Not accessible anonymously.

Owner or Employee access.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CustomerRequestResponse"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### PATCH /api/customer-requests/{id}/status

Change customer request status

Set Active, Fulfilled or Cancelled. Only an Owner can change status; no automatic matching or fulfillment occurs.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/SetCustomerRequestStatus"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CustomerRequestResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/daily-collections

Get net sales collections by payment method

Uses Africa/Cairo today unless date is supplied. Groups original payments on collection date and subtracts confirmed reversals on refund date. Always includes all three methods, including zero/negative totals.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "date",
      "in": "query",
      "schema": {
        "type": "string"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/DailyCollectionsResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/employees

Create an Employee account

Creates a username-only account and always assigns Employee. Password must contain 12–256 characters, including upper/lowercase letters, a digit and a symbol.

Owner access only.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CreateEmployeeRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "201": {
      "description": "Created",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/EmployeeResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request"
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/employees

List Employee accounts

Owner access only.

```json
{
  "parameters": [],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "type": "array",
            "items": {
              "$ref": "#/components/schemas/EmployeeResponse"
            }
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### PATCH /api/employees/{id}/status

Enable or disable an Employee account

Rotates the security stamp to revoke existing tokens. Does not modify Owner accounts or roles.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/SetEmployeeStatusRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/EmployeeResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/expenses

Record a manual single-method expense

ExpenseDate is a Cairo calendar date YYYY-MM-DD, default today; stored as its UTC start. No update/delete or purchase payment support.

Owner access only.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CreateExpenseRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "201": {
      "description": "Created",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ExpenseResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/expenses

List expenses by spending date, method and status

Inclusive local dates; omitted bounds are unbounded. Newest spending date first, defaults page 1/20, maximum 100.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "StartDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "EndDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "PaymentMethod",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/PaymentMethod"
      }
    },
    {
      "name": "Status",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/ExpenseStatus"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ExpensePage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/expenses/{id}

Get an expense and its correction reversal

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ExpenseResponse"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/expenses/{id}/cancel

Cancel an Active expense with a confirmed correction

Requires reason and reversalConfirmed=true. Preserves the original spending entry; adds an equal method-specific reversal at correction time atomically. Does not transfer money.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CancelExpenseRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ExpenseResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    },
    "409": {
      "description": "Conflict",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/overview

Get financial totals for a required custom date range

Both inclusive Cairo-local dates are required. Original receipts/outflows and dated reversals are counted exactly once. This is recorded movement, not cash balance or profit.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "startDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "endDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/FinancialSummary"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/daily

Get daily combined sales, commissions and expense totals

Date is YYYY-MM-DD, default today in Africa/Cairo. Includes each payment method and separate refund/correction amounts. Existing daily-collections remains sales-only.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "date",
      "in": "query",
      "schema": {
        "type": "string"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/FinancialSummary"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/monthly

Get financial totals for a calendar month

Required year 1900..9998 and month 1..12. Response startDate/endDate identify the reporting month; uses the same calculations as daily and overview.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "year",
      "in": "query",
      "required": true,
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "month",
      "in": "query",
      "required": true,
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/FinancialSummary"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/collections-breakdown

Get per-sale and per-commission collections with separate negative refunds

Defaults to Cairo today; a custom range requires both dates. Groups repeated payment methods per source/event. Totals cover the full period regardless of page. Newest events first, then source type and ID. No buyer/contact data.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "StartDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "EndDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CollectionsBreakdown"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/transactions

Get individual financial events with positive amounts and explicit direction

Defaults to Cairo today; custom range requires both dates. Optional method/type filters; stable newest-first pagination. SourceId links each payment/refund/correction to its original sale, commission or expense. No personal contact data.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "StartDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "EndDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "PaymentMethod",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/PaymentMethod"
      }
    },
    {
      "name": "TransactionType",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/TransactionType"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/TransactionPage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/financials/expenses-breakdown

Get expense outflows and separate correction events

Defaults to Cairo today; custom range requires both dates. Original totals are gross expenses; reversalTotals and netExpenses are separate. All amounts are positive per row; transactionType indicates direction. Totals cover the full period, not the page.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "StartDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "EndDate",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ExpensesBreakdown"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/products/{id}/acquisition

Get private acquisition details

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/AcquisitionResponse"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### PUT /api/products/{id}/acquisition

Set acquisition seller details

Creates missing acquisition details for an existing non-deleted phone, or replaces optional seller fields. Keeps original acquisition time on updates.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/AcquisitionRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/AcquisitionResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/products

Register one physical phone

Generates a unique ID and Available status. Optional acquisition contains sellerName, sellerPhone and sellerNationalId; product and acquisition save atomically. Seller information is never returned here. Color and battery health are optional. No purchase price or acquisition payment is recorded.

Owner access only.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/ProductWriteRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "201": {
      "description": "Created",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ProductResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/products

List and filter inventory

Filters combine with AND. Inclusive min/max price. Newest first; page defaults to 1/20, maximum size 100. Employees see only Available phones and no private notes.

Owner or Employee access.

```json
{
  "parameters": [
    {
      "name": "Brand",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "Model",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "Condition",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/ProductCondition"
      }
    },
    {
      "name": "StorageGB",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "Status",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/ProductStatus"
      }
    },
    {
      "name": "MinSellingPrice",
      "in": "query",
      "schema": {
        "type": "number",
        "format": "double"
      }
    },
    {
      "name": "MaxSellingPrice",
      "in": "query",
      "schema": {
        "type": "number",
        "format": "double"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ProductPage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/products/{id}

Get a phone's details

Employees receive 404 for Sold phones and never receive private notes. Deleted items return 404.

Owner or Employee access.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ProductResponse"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### PUT /api/products/{id}

Update an Available phone

Replaces editable specifications. Optional acquisition upserts seller details atomically, preserving existing acquisition ID/time; omit or null it to keep seller details unchanged. Seller details remain accessible only through the Owner acquisition endpoint. Cannot change status. Sold phones return 409.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/ProductWriteRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ProductResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    },
    "409": {
      "description": "Conflict",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### DELETE /api/products/{id}

Soft-delete an Available phone

Retains the database row but removes it from normal inventory access. Sold phones return 409.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "204": {
      "description": "No Content"
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    },
    "409": {
      "description": "Conflict",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/public/customer-requests

Submit a customer's phone requirements

Only customerName, customerPhone, brand and at least one model are required. All preferences and notes may be omitted or null. For unspecified storage and budgets, use null rather than 0. Saves an Active request and returns requestId, confirmation and the top 10 eligible available phones ranked by optional preferences. No customer details or private notes are returned. Limited to 10 attempts per IP per minute.

Anonymous access.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/SubmitCustomerRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "201": {
      "description": "Created",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CustomerRequestConfirmation"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "429": {
      "description": "Too Many Requests",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": []
}
```

### POST /api/sales

Sell an Available phone with full split payment

ActualSalePrice is independent of the advertised SellingPrice. All payments must sum exactly to the actual price. Records payments and Sold status atomically. No installments or gateway transfers.

Owner access only.

```json
{
  "parameters": [],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CreateSaleRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "201": {
      "description": "Created",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/SaleResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    },
    "409": {
      "description": "Conflict",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/sales

List historical sales

Optional status and Cairo-local sale date (YYYY-MM-DD). Defaults to page 1/20, maximum 100. Includes cancelled records.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "Status",
      "in": "query",
      "schema": {
        "$ref": "#/components/schemas/SaleStatus"
      }
    },
    {
      "name": "Date",
      "in": "query",
      "schema": {
        "type": "string"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/SalePage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/sales/{id}

Get a sale with buyer, payment and reversal details

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/SaleResponse"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### POST /api/sales/{id}/cancel

Cancel a Completed sale after confirming the refund

Requires cancellationReason and refundConfirmed=true. Restores availability and records method-specific refund reversals atomically; original payments remain unchanged. This does not transfer money.

Owner access only.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    }
  ],
  "requestBody": {
    "content": {
      "application/json": {
        "schema": {
          "$ref": "#/components/schemas/CancelSaleRequest"
        }
      }
    },
    "required": true
  },
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/SaleResponse"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    },
    "409": {
      "description": "Conflict",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/ProblemDetails"
          }
        }
      }
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/customer-requests/{id}/matches

Rank available phones for a saved customer request

Exact normalized brand/model eligibility; preferences affect score only. Sorted by score, price, creation date, ID. All request statuses may be inspected.

Owner or Employee access.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/ProductMatchMatchPage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

### GET /api/products/{id}/matching-requests

Rank interested Active requests for an Available phone

Includes customer contact details for the shop team. Sold phones have no matches; deleted/missing phones return 404. Sorted by score, newest request, ID.

Owner or Employee access.

```json
{
  "parameters": [
    {
      "name": "id",
      "in": "path",
      "required": true,
      "schema": {
        "type": "string",
        "format": "uuid"
      }
    },
    {
      "name": "PageNumber",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    },
    {
      "name": "PageSize",
      "in": "query",
      "schema": {
        "type": "integer",
        "format": "int32"
      }
    }
  ],
  "requestBody": null,
  "responses": {
    "200": {
      "description": "OK",
      "content": {
        "application/json": {
          "schema": {
            "$ref": "#/components/schemas/CustomerRequestMatchMatchPage"
          }
        }
      }
    },
    "400": {
      "description": "Bad Request",
      "content": {
        "application/problem+json": {
          "schema": {
            "$ref": "#/components/schemas/HttpValidationProblemDetails"
          }
        }
      }
    },
    "401": {
      "description": "Missing, invalid, expired or revoked access token."
    },
    "403": {
      "description": "The account does not satisfy the required authorization policy."
    },
    "404": {
      "description": "Not Found"
    }
  },
  "security": [
    {
      "Bearer": []
    }
  ]
}
```

## Business module chapters

These maintained repository guides include detailed validation, workflow examples and backend constraints. Implementation/migration sections are background information, not frontend actions.

## Products & Inventory

This module reuses the existing .NET 10 minimal API, `AuthDbContext`, EF Core SQL Server provider, named authorization policies, migrations and integration-test host. No dependencies or other business modules were added.

### API

All routes require a valid bearer token. Owners have full inventory access; Employees can only read available, non-deleted products. Unauthenticated calls return 401 and Employee writes return 403.

| Method | Route | Success | Access |
| --- | --- | --- | --- |
| POST | `/api/products` | 201, product DTO and Location header | Owner |
| GET | `/api/products` | 200, paginated DTO | Owner/Employee |
| GET | `/api/products/{id}` | 200, product DTO | Owner/Employee |
| PUT | `/api/products/{id}` | 200, updated product DTO | Owner |
| DELETE | `/api/products/{id}` | 204 | Owner |

POST and PUT use the same body; PUT replaces all editable fields (omitted optional battery health/notes become null):

```json
{
  "brand": "Apple",
  "model": "iPhone 17 Pro Max",
  "condition": "New",
  "color": "Black",
  "storageGB": 256,
  "batteryHealth": null,
  "sellingPrice": 1200.50,
  "notes": "Optional Owner-only note"
}
```

Required fields are brand, model, condition, storageGB and sellingPrice. Color is optional, trimmed, and limited to 50 nonblank characters when provided. Brand/model are trimmed, nonblank and limited to 100/150 characters; notes are limited to 2000. Storage must be positive. Battery health is optional for both New and Used, inclusive 0–100 when supplied. Selling price must be positive, at most `9999999999999999.99`, and have at most two decimal places; values are rejected rather than rounded. Enum JSON values are names (`New`/`Used`, `Available`/`Sold`); numeric JSON enum values are rejected. Unknown write fields, including status, ID, timestamps, quantity and purchasePrice, return 400. Validation returns HTTP validation-problem responses.

The product DTO contains id, brand, model, color, condition, storageGB, batteryHealth, sellingPrice, status, createdAtUtc and updatedAtUtc. Owners additionally receive notes when non-null. Employee DTOs never contain notes, because arbitrary free text could reveal private financial information. Catalog selling price is intentionally visible to Employees; no cost, payment, commission or margin information exists in this module.

List parameters: `brand`, `model`, `condition`, `storageGB`, `status`, `minSellingPrice`, `maxSellingPrice`, `pageNumber` (default 1) and `pageSize` (default 20, maximum 100). All filters combine with AND; brand/model use exact matching with SQL Server's Latin1_General_100_CI_AS collation (case-insensitive, accent-sensitive). Price boundaries are inclusive, non-negative, within the same two-decimal range, and minimum cannot exceed maximum. Invalid filters/paging return 400. Ordering is createdAtUtc descending, then ID descending for deterministic ties. Response:

```json
{ "items": [], "totalCount": 0, "pageNumber": 1, "pageSize": 20 }
```

Example: `GET /api/products?brand=Apple&condition=Used&storageGB=256&status=Available&minSellingPrice=500&maxSellingPrice=1500&pageNumber=1&pageSize=20`.

Owner lists include available and sold products unless filtered. Employee lists always add `Available`, so requesting `status=Sold` produces an empty page and never leaks sold totals. Employees receive 404 for sold product details. Missing or deleted items return 404. Sold updates/deletions return 409. Concurrent status changes are guarded in the actual SQL write predicate, so an item sold after loading cannot be overwritten or deleted. This is not a general optimistic concurrency API; concurrent edits to an available product use the last successful write.

### Entity and persistence

Each row represents one physical phone, with an automatically generated Guid and UTC creation timestamp; identical specifications produce separate IDs. No IMEI, quantity, or purchase price fields exist. Brand and model remain separate. New products are always Available; status is absent from write DTOs and is never updated by the inventory service. A future Sales module must own the transition to Sold; no sale/status endpoint is supplied here. Sold rows remain stored.

Deletion is soft deletion via internal `IsDeleted`; a global query filter excludes deleted products from lists, details and subsequent updates/deletions. Soft deletion also sets updatedAtUtc. Normal edits update updatedAtUtc and preserve createdAtUtc. UTC kinds are restored when SQL Server materializes datetime2 timestamps.

Database configuration includes a Guid primary key, required fields/string limits, check constraints, enum integers, price precision (18,2), a deletion/status/creation/ID index, brand/model index, condition/storage index and selling-price index. Selling price uses native SQL Server decimal(18,2), with no conversion to integer minor units or floating point. A future currency model is deferred; one shop currency and two fractional digits are assumed. See [Microsoft's SQL Server provider documentation](https://learn.microsoft.com/en-us/ef/core/providers/sql-server/).

Apply the InitialSqlServer migration to a fresh SQL Server database using the configured connection string:

```powershell
dotnet tool restore
dotnet ef database update --project src/MobileShop.Api
```

DefaultConnection in appsettings.json selects the database for both HTTP and EF tooling; ConnectionStrings__DefaultConnection can override it. SQLite-specific migrations were replaced and existing SQLite data is not migrated automatically. Back up production data before applying migrations. Fresh installations use the documented Owner bootstrap, which applies all migrations. Normal API startup does not apply migrations automatically.

### Files and validation

- Modified `src/MobileShop.Api/Program.cs`: module registration, enum JSON conversion, product routes and readable binding-error responses for product requests.
- Modified `src/MobileShop.Api/AuthModel.cs`: adds Products to the existing context and applies its configuration.
- Added `Inventory/Product.cs`: entity, enums and EF configuration.
- Added `Inventory/ProductContracts.cs`: write/read/paging DTOs, filters and operation outcomes.
- Added `Inventory/ProductRepository.cs`: async database queries and guarded writes.
- Added `Inventory/ProductService.cs`: validation, inventory rules, timestamps and safe DTO mapping.
- Added `Inventory/ProductEndpoints.cs`: thin HTTP handlers using existing policies.
- Added `Data/Migrations/*_InitialSqlServer.cs` and its designer; updated context model snapshot.
- Added `tests/MobileShop.Api.Tests/ProductTests.cs`: real HTTP/SQL Server tests for creation, duplicate specifications, validation, filters/paging, updates, sold protection, soft deletion, guarded concurrent-sale writes and real Employee/anonymous access.
- Modified root `README.md` and added this document.

Run `dotnet build` and `dotnet test` from the solution directory. Tests create isolated temporary SQL Server databases (server prerequisites are in the root README) and apply real migrations. No commits or pushes are part of this implementation.

Verified after the SQL Server switch: build succeeded with 0 warnings and 0 errors; all 91 tests passed against SQL Server (54 inventory tests and the existing 37 authentication/bootstrap tests). `dotnet ef migrations has-pending-model-changes --project src/MobileShop.Api` reported no pending model changes. The dependency scan reported no known vulnerable packages.

Product updates may include the same optional `acquisition` object used on creation (`sellerName`, `sellerPhone`, `sellerNationalId`). For Available phones, seller details and product edits save in one transaction. Omitted/null acquisition preserves the existing seller record. A supplied object replaces seller fields (omitted optional fields become null), upserting if needed and preserving existing acquisition ID/time. Seller fields are validated before any write and remain private to the Owner acquisition endpoint; product responses do not include them. Sold phones still return 409. Database failures roll back both changes.


## Customer Requests

This module uses the existing .NET 10 minimal endpoints, SQL Server EF Core context, service/repository separation, DTOs, enum JSON convention, and `ReadRequests` / `ManageRequests` policies. The current preferences and Smart Matching extension is documented in [Smart Matching](matching.md). No external matching services, frontend, notifications or financial modules are included.

> Contract update: the old condition/storageGB body fields are replaced by optional preferredCondition/preferredStorageGB. Product color, budget ranges, scoring formulas, migration preservation and updated response samples are in [matching.md](matching.md).

### Endpoints

| Method and route | Access | Success |
| --- | --- | --- |
| `POST /api/public/customer-requests` | Anonymous; rate-limited | 201 with `{ requestId, message, matches }` |
| `GET /api/customer-requests` | Owner or Employee | 200 paginated request DTOs |
| `GET /api/customer-requests/{id}` | Owner or Employee | 200 complete request DTO, including contact details |
| `PATCH /api/customer-requests/{id}/status` | Owner | 200 updated complete request DTO |

Submission body:

```json
{
  "customerName": "Customer Name",
  "customerPhone": "+20 (100) 123-4567",
  "brand": "Apple",
  "models": ["iPhone 17 Pro", "iPhone 17 Pro Max"],
  "preferredCondition": "Used",
  "preferredStorageGB": 256,
  "minimumBatteryHealth": 85,
  "maximumBudget": 1500.50,
  "notes": "Please call after 5"
}
```

Every successful submission creates a separate Guid, even for identical requirements or repeated phone numbers. It starts Active with a server-generated UTC timestamp. Models are separate related rows with individual Guids. Available inventory is matched after saving, without automatically changing any status. Saved requests are not deleted or expired by this module; fulfilled/cancelled requests and their models remain stored and visible internally.

The public response now includes the top 10 safe available-product matches (empty when none exist):

```json
{ "requestId": "<generated-guid>", "message": "Your request was submitted successfully.", "matches": [] }
```

It does not echo contact information or link to an anonymously accessible resource. There are no anonymous list/detail/status endpoints. Internal requests require a bearer token; anonymous access returns 401, Employee status changes return 403, and authorized access to a missing ID returns 404. Responses containing customer data and submission confirmations use `Cache-Control: no-store`. The application does not log submission bodies or contact values; preserve that behavior in proxies and request-logging configuration.

Internal response fields: id, customerName, customerPhone, brand, models (array of names), preferredCondition, preferredStorageGB, preferredColor, minimumBatteryHealth, minimumBudget, maximumBudget, notes, status, createdAtUtc and updatedAtUtc. Both roles receive complete request details as requested. The customer's optional desired budget is part of the request specification; this module exposes no shop costs, balances, payments or other internal financial records.

Status patch body: `{ "status": "Fulfilled" }`. Allowed names are Active, Fulfilled and Cancelled; numeric JSON values, undefined names, missing/null status and extra fields return 400. An Owner may explicitly move between any of these states, including reopening a request. Updates preserve the customer details, models and createdAtUtc, and set updatedAtUtc. There is no product-dependent transition, employee write endpoint, general edit endpoint, or delete endpoint. Concurrent status updates use the last successful write.

### Filtering and validation

List parameters: `status`, `brand`, `model`, `condition`, `pageNumber` (default 1) and `pageSize` (default 20, range 1–100). Filters combine with AND. Brand/model use exact case-insensitive, accent-sensitive SQL Server matching via Latin1_General_100_CI_AS. Model filtering matches any acceptable model and returns each request once, with its complete model list. Sort is createdAtUtc descending, then ID descending. Response is `{ items, totalCount, pageNumber, pageSize }`; totals count requests, not models. Without a status filter, all statuses are included.

Validation returns 400 validation-problem responses with field errors and no reflected customer data:

- CustomerName: required, trimmed, 1–150 characters.
- CustomerPhone: required, trimmed, at most 40 characters; 7–20 ASCII digits with optional spaces, parentheses, dots, hyphens and a single leading `+`. This is a format sanity check, not a country-specific validity check, E.164 normalization, or ownership verification. Multiple requests may use the same number.
- Brand: required, trimmed, 1–100 characters.
- Models: 1–20 trimmed nonblank names, each at most 150 characters, no duplicates after trimming and case-insensitive comparison. Null entries and empty lists are rejected. The database also enforces uniqueness under its case-insensitive collation.
- PreferredCondition: optional, using the existing ProductCondition enum (New, Used or null).
- PreferredStorageGB: optional, greater than zero when supplied.
- MinimumBatteryHealth: optional for either condition, inclusive 0–100.
- MinimumBudget and MaximumBudget: optional (minimum cannot exceed maximum); when supplied, positive, at most 9999999999999999.99, with at most two decimal places, consistent with inventory prices. No rounding is performed.
- Notes: optional, trimmed, at most 2000 characters.
- Unknown submission fields, including status, IDs and timestamps, are rejected rather than silently applied.

Assumptions: one shop currency with two fractional digits, at most 20 acceptable models per request, and the broad phone-format bounds above. Product/model dictionaries and country-specific phone rules are deferred. No unresolved implementation blockers remain.

### Public submission rate limit

The built-in ASP.NET Core fixed-window rate limiter allows 10 attempts per minute per remote IP, with no queue. Invalid submissions count too. Excess attempts return 429 with a problem response and Retry-After; rejected attempts are not saved. Only the public POST has this limiter; login, inventory and internal request reads are unaffected. See [Microsoft's rate limiting documentation](https://learn.microsoft.com/en-us/aspnet/core/performance/rate-limit?view=aspnetcore-10.0).

Limits are in process, per application instance, and shared by clients using the same IP. They reset on restart. Untrusted X-Forwarded-For headers do not affect the partition. If deploying behind a reverse proxy, configure trusted forwarded headers before rate limiting so the server sees the actual client IP; without that configuration clients behind the proxy share its allowance. Distributed enforcement for multiple replicas is a deployment concern and no external limiter is introduced here.

### Database and migration

`CustomerRequests` has a Guid primary key, required name/phone/brand columns, optional battery/budget/notes, integer enums, native decimal(18,2) budget, and datetime2 UTC timestamps with UTC Kind restored on reads. There is no uniqueness constraint on phone. `CustomerRequestModels` has its own Guid primary key and required foreign key to CustomerRequests. The one-to-many relationship saves each request and all models atomically. A unique `(CustomerRequestId, ModelName)` index prevents duplicate models within a request while allowing those models on other requests. At least one model is enforced by submission validation; no delete/edit APIs can subsequently empty the collection. FK cascade deletion is configured for database consistency; this module exposes no deletion route.

Indexes cover creation/ID ordering; status/brand/preferred condition/preferred storage; brand; maximum budget; minimum battery health; and model name (plus the per-request unique model index). Smart Matching now queries this structure as described in matching.md. Check constraints cover nonblank required fields, storage, enum ranges, battery health and budget validity. Application validation enforces additional phone, model-list and string-length rules.

The additive `AddCustomerRequests` migration preserves existing Identity and Products schema/data. Apply it to the configured SQL Server database:

```powershell
dotnet tool restore
dotnet ef database update --project src/MobileShop.Api
```

Both EF tooling and the API read DefaultConnection from appsettings.json (or its environment override), as before. HTTP startup does not automatically migrate. Initial Owner bootstrap applies all migrations for fresh installations. The development validation uses isolated generated test databases and does not modify IconEg_DB.

### Files and tests

- Modified `src/MobileShop.Api/AuthModel.cs`: request/model DbSets and EF configurations.
- Modified `src/MobileShop.Api/Program.cs`: registers the module, public rate limiter, request routes and consistent binding-error responses.
- Added `Requests/CustomerRequest.cs`: entities, relationship, indexes and SQL Server configuration.
- Added `Requests/CustomerRequestContracts.cs`: separate submission, confirmation, internal response, paging and status DTOs.
- Added `Requests/CustomerRequestRepository.cs`: async persistence, filter queries and status writes with cancellation tokens.
- Added `Requests/CustomerRequestService.cs`: validation, trimming, submission and response mapping.
- Added `Requests/CustomerRequestEndpoints.cs`: thin handlers and existing policy assignments.
- Added `Requests/CustomerRequestRateLimiting.cs`: built-in IP-partitioned limiter and privacy-safe rejection response.
- Added `Data/Migrations/*_AddCustomerRequests.cs` and designer; updated the context snapshot.
- Added `tests/MobileShop.Api.Tests/CustomerRequestTests.cs`: real HTTP/SQL Server validation, retention, authorization, filtering, privacy, uniqueness and rate-limit tests.
- Modified `tests/MobileShop.Api.Tests/AuthTests.cs`: supports reusing an owned isolated test database and a 120-second SQL command timeout for provisioning/cleanup on busy developer machines; production timeout settings are unchanged.
- Added `tests/MobileShop.Api.Tests/SqlServerTestDatabase.cs`: isolated per-class SQL database with request-row resets for the new module's tests.
- Updated root README and added this document.

Use `dotnet build` and `dotnet test` from the solution directory. Tests require the SQL Server prerequisites documented in the root README. No changes are committed or pushed.

Customer-request tests share one generated test database, clear request rows between cases, and use a fresh HTTP host/rate limiter for every case. The class fixture owns and removes its database; individual test hosts cannot delete it. This reduces SQL Server file provisioning while preserving independent endpoint and rate-limit tests. Existing authentication, inventory and bootstrap test logic is unchanged.

Validation: build succeeded with zero warnings/errors and EF reported no pending model changes. An initial completed focused run passed 55 of 57 request tests; two failed during temporary SQL database creation before endpoint execution. Later attempts were blocked by local SQL Server login/prelogin timeouts, also reproduced using sqlcmd. Full green regression verification remains pending a responsive SQL Server. No application assertion failure was observed in the completed focused run.

Interrupted/failed provisioning attempts may leave generated `MobileShopTests_<guid>` databases until SQL Server responds and cleanup can be confirmed. The application's `IconEg_DB` was not migrated, reset or deleted during validation.

#### Submitting without preferences

Only customerName, customerPhone, brand and at least one model are required. Every preference and Notes is nullable and optional. The following minimal request is valid:

```json
{
  "customerName": "Ahmed",
  "customerPhone": "01012345678",
  "brand": "Apple",
  "models": ["iPhone 16 Pro"]
}
```

You may alternatively include preferredCondition, preferredStorageGB, minimumBatteryHealth, minimumBudget, maximumBudget, preferredColor and notes with JSON `null`. Unknown storage or budgets should be omitted or null, rather than zero. Supplied positive storage/budget values still retain their range/precision validation; this avoids treating a zero maximum budget as an unknown unlimited budget. Swagger's submission example now explicitly uses null for every optional field, instead of autogenerated numeric zeros. No database change is needed; these columns already allow null.

Nullable-preference verification: build succeeded with zero warnings/errors; all 57 customer-request tests and both Swagger tests passed (59 total). New cases verify omitted and explicit-null preferences persist as SQL null and return null in request details. Live Swagger now supplies a valid example with all optional fields null. Existing positive-value validation and required identity/device fields remain in place. No schema migration or application customer-data changes were made.


## Model preferences and bidirectional smart matching

The existing SQL Server, Identity roles, named policies, minimal endpoints and service/repository conventions are retained. This module adds deterministic matching only; it never sells, reserves, fulfills, notifies or changes any status automatically. No packages or external matching services were added.

### Updated structure and migration

Products still represent individual physical phones. `Color` is a nullable nvarchar(50), with trimmed nonblank values when provided. Battery health remains nullable (0–100). No IMEI, quantity or purchase price exists. All inventory DTOs, create/update validation, persistence and responses now support color; Employee responses continue to omit private inventory notes.

CustomerRequests keep their IDs, contacts, acceptable-model relationship, statuses, timestamps and existing optional minimum battery/maximum budget. Their former required `Condition` and `StorageGB` columns are **renamed**, respectively, to nullable `PreferredCondition` and `PreferredStorageGB`; existing values are retained. New nullable fields are `PreferredColor` (50 characters) and `MinimumBudget` (decimal(18,2)). All preferences may be omitted or null. Storage must be positive when supplied, condition must be New/Used/null, and battery remains inclusive 0–100. Budgets are positive with at most two decimal places and the same maximum as inventory prices; minimum cannot exceed maximum. Empty/whitespace colors are rejected. Model names are trimmed and duplicates are rejected case-insensitively, with the existing per-request case-insensitive unique index as a database backstop.

The one-to-many CustomerRequest → CustomerRequestModel foreign key and its existing rows remain unchanged. The preference index is rebuilt around the renamed nullable columns; checks enforce valid nullable preferences and budget range. New fields on old records remain null. The migration preserves products, sold/deleted flags, contacts, model rows and timestamps:

```powershell
dotnet ef database update --project src/MobileShop.Api
```

Apply `AddPreferencesAndMatching` after backing up the configured database. HTTP startup does not migrate automatically. SQL migration tests upgrade legacy rows from AddCustomerRequests and verify retained values. Rollback refuses to restore the old mandatory storage/condition schema if null preferences exist, rather than inventing customer preferences; resolve those values explicitly before attempting rollback. Rolling back also removes the newly added fields.

### Eligibility, scoring and stable ordering

The shared `IMatchingService` uses SQL mandatory filters before materializing candidates: Available, not soft-deleted, exact trimmed case-insensitive brand, and one exact selected model. Reverse matching additionally requires Active requests. A final ordinal normalization check (`Trim().ToUpperInvariant()`) rejects non-exact candidates that SQL's linguistic collation might otherwise equate. There is no fuzzy/model/color similarity, AI, budget exclusion, preference threshold or hidden low-score filtering.

All new submissions and inventory writes already trim brand/model text. SQL candidate comparisons use the existing case-insensitive/accent-sensitive column collation. In-memory scoring/ranking does not depend on database row order. Internal pagination is applied **after** all eligible candidates have been scored and sorted, ensuring the globally best matches appear on page 1. Only mandatory-filter candidates are loaded; an unusually large eligible set still requires memory/CPU proportional to that set. No arbitrary pre-scoring candidate cap is introduced.

Weights are centralized code constants in `MatchingScoringOptions`:

| Preference | Weight | Fraction of its weight awarded |
| --- | --- | --- |
| Storage | 25 | `r / (r + abs(p-r))`, where r is preferred GB and p actual GB |
| Battery | 20 | Unknown actual = 0; known actual with minimum 0 = 1; otherwise `min(1, actual/minimum)` |
| Color | 15 | Exact normalized match = 1; different/missing = 0 |
| Condition | 15 | Exact New/Used = 1; otherwise 0 |
| Budget range | 25 | Within supplied bounds = 1; outside, `b / (b + abs(price-b))`, where b is the nearest violated bound |

Each fraction lies in 0–1 for valid inputs. Storage and budget decay smoothly with distance. An above-minimum battery earns full points, but unknown battery never becomes 100. Minimum-only and maximum-only budgets each activate the single budget weight; two bounds still contribute only 25. Only non-null customer preferences activate weights.

`score = round(100 × sum(active weight × fraction) / sum(active weights), 2, AwayFromZero)`.

No active preferences gives 100 for every eligible phone, including phones missing color/battery. For example, exact storage with missing requested color scores `100 × 25/(25+15) = 62.50`. Storage 128 against preferred 256, with the same missing color, scores 41.67. Battery 60 against minimum 80 earns 0.75 of its weight. Price 400 against maximum 200 earns 0.5 of its budget weight. These formulas are documented in code and exact-value tests.

Forward ties: score descending, selling price ascending, product creation descending, product Guid ascending. Reverse ties: score descending, request creation descending, request Guid ascending. Sorting uses the final rounded score; no score threshold excludes otherwise eligible candidates. Both directions call the same scorer.

### Endpoints and contracts

| Endpoint | Access | Behavior |
| --- | --- | --- |
| `POST /api/public/customer-requests` | Anonymous; existing limiter | Saves Active request first, then returns confirmation plus top 10 matching products |
| `GET /api/customer-requests/{id}/matches` | Owner or Employee, ReadMatching | Paged matching available products |
| `GET /api/products/{id}/matching-requests` | Owner or Employee, ReadMatching | Paged matching Active requests, including contacts |

Both GETs accept pageNumber (default 1) and pageSize (default 20, maximum 100); they return `{ items, totalCount, pageNumber, pageSize }`. Invalid pagination returns 400. Missing source IDs return 404. Deleted phones return 404; Sold phones return an empty reverse page. A saved Fulfilled/Cancelled request may still be inspected in the forward direction, but is excluded from reverse matching. No eligible candidates gives an empty array/page. Responses use no-store. Anonymous internal access returns 401; existing Owner/Employee write permissions are unchanged.

Product matches expose only productId, brand, model, color, condition, storageGB, batteryHealth, sellingPrice and matchScore. They never expose inventory notes, customer data, costs, margins or transaction information. Reverse results are internal-only and expose customerRequestId, customerName, customerPhone, requestedModels, brand, preferredColor, preferredStorageGB, preferredCondition, minimumBatteryHealth, minimumBudget, maximumBudget and matchScore. Customer budget preferences are request specifications, not shop financial records.

The public route is extended in place; it remains limited to 10 attempts per remote IP per minute with 429/Retry-After, including invalid attempts. It saves requests when there are zero matches and returns `matches: []`. No matching lookup or status endpoint becomes anonymous. The public top-10 cap is presentation-only; internal results include all eligible items through pagination.

**Contract changes:** submission JSON `condition` / `storageGB` become `preferredCondition` / `preferredStorageGB`. The old field names are rejected by the existing unknown-member validation; clients should migrate to the new contract. Internal detail responses use the new names too. The public confirmation field `id` becomes `requestId`, with an added `matches` array. The existing internal list query `condition` remains supported, filtering preferredCondition. Swagger documents all 15 endpoints and their current DTOs.

Example public submission (all properties after models are optional):

```json
{
  "customerName": "Customer",
  "customerPhone": "+20 1001234567",
  "brand": "Apple",
  "models": ["iPhone 17", "iPhone 17 Pro"],
  "preferredColor": "Black",
  "preferredStorageGB": 256,
  "preferredCondition": "Used",
  "minimumBatteryHealth": 85,
  "minimumBudget": 900,
  "maximumBudget": 1200
}
```

Example response, when an exact product exists:

```json
{
  "requestId": "11111111-1111-1111-1111-111111111111",
  "message": "Your request was submitted successfully.",
  "matches": [
    {
      "productId": "22222222-2222-2222-2222-222222222222",
      "brand": "Apple",
      "model": "iPhone 17",
      "color": "Black",
      "condition": "Used",
      "storageGB": 256,
      "batteryHealth": 90,
      "sellingPrice": 1000,
      "matchScore": 100
    }
  ]
}
```

Example reverse-page item:

```json
{
  "customerRequestId": "11111111-1111-1111-1111-111111111111",
  "customerName": "Customer",
  "customerPhone": "+20 1001234567",
  "requestedModels": ["iPhone 17", "iPhone 17 Pro"],
  "brand": "Apple",
  "preferredColor": "Black",
  "preferredStorageGB": 256,
  "preferredCondition": "Used",
  "minimumBatteryHealth": 85,
  "minimumBudget": 900,
  "maximumBudget": 1200,
  "matchScore": 100
}
```

### Implementation and validation

Modified: Inventory entity/contracts/service/repository/endpoints; Request entity/contracts/service/repository/endpoints; Program DI/routes; Swagger authorization documentation; existing product, request and Swagger tests; model snapshot; README and module documentation. Added: MatchingScorer (including options), MatchingService (including interface and safe result DTOs), MatchingEndpoints, AddPreferencesAndMatching migration/designer, MatchingScorerTests, MatchingIntegrationTests and MatchingMigrationTests.

Assumptions: top 10 public results; internal 1/20 pagination with 100 maximum; color length 50; existing single-currency two-decimal price limits; exact preferred condition, with no notion that New automatically outranks a requested Used phone. Scoring constants/formulas are an initial deterministic policy, not claims about resale value. Existing phone/model-count validation and public IP-rate-limit deployment assumptions remain in effect. No commits or pushes are made.

Validation: build succeeded with zero warnings/errors; EF reported no pending model changes. 91 relevant tests passed across separate runs: 27 scoring/validation tests, 2 Swagger checks, 3 SQL matching API tests, 1 legacy-data migration test, 55 updated customer-request tests and 3 inventory regression tests covering create/update color persistence and Employee response/access behavior. An initial combined run hit temporary SQL database-creation timeouts; the same database-backed classes passed when run separately. The full authentication/inventory suite was not rerun. Generated upgrade SQL uses sp_rename plus ALTER COLUMN NULL, with no dropped legacy condition/storage columns.


## Module 4: acquisition, sales and daily collections

This module extends the existing .NET 10 minimal API, SQL Server EF Core context, DTO/service/repository architecture and Owner-only `Finance` policy. It introduces no dependencies, payment gateway, purchase prices, acquisition payments, installments, commissions, general expenses, balances or monthly reports. Customer matching algorithms and role permissions are unchanged.

### Entities and relationships

- **ProductAcquisition:** Guid ID, required ProductId, optional SellerName/SellerPhone/SellerNationalId, AcquiredAtUtc. A unique ProductId FK gives Product → zero-or-one acquisition. No money is recorded.
- **Sale:** Guid ID, ProductId FK, ActualSalePrice, optional buyer fields, Completed/Cancelled status, SoldAtUtc, CancelledAtUtc and CancellationReason. Product → many historical sales. A filtered unique ProductId index (`Status = Completed`) allows only one Completed sale per phone, while retaining cancelled sales and enabling resale.
- **SalePayment:** Guid ID, SaleId FK, Cash/ElectronicWallet/InstaPay method, positive decimal Amount and CreatedAtUtc. Sale → many payments. Repeated methods are allowed. There is no payment-edit endpoint.
- **SaleCancellation:** Guid ID, unique SaleId FK, RefundConfirmed=true and CreatedAtUtc. This identifies the one allowed cancellation/refund-confirmation event for a sale; its reason and timestamp are also stored on Sale.
- **SalePaymentReversal:** Guid ID, SaleId, SalePaymentId, CancellationId, original payment method/amount and CreatedAtUtc. Composite FKs require the original payment and cancellation to belong to the same sale. A unique SalePaymentId prevents duplicate reversals. Amounts are positive refund amounts and are subtracted when reporting net collections.

All IDs are generated Guids. Monetary columns use decimal(18,2); amounts must be positive, at most 9999999999999999.99, and have at most two decimal places. Check constraints validate statuses, methods, cancellation metadata, positive amounts and refund confirmation. Date/method indexes include amounts for aggregation; sale status/date/ID indexes support browsing. All timestamps are server-generated UTC, restored as UTC when materialized from SQL datetime2.

Foreign keys restrict physical deletion of related financial history. The EF context also rejects modifications/deletion of recorded payments, cancellations and reversals, and deletion of Sale entities. These application protections are not a substitute for restricting direct SQL administration or bulk-write access; application endpoints never expose such operations. Inventory continues to use soft deletion. Historical sales remain queryable even if an Available phone is soft-deleted after its sale was cancelled.

The additive `AddAcquisitionsSalesAndCollections` migration creates five new tables, constraints and indexes. It does not rewrite existing Product, CustomerRequest, matching, Identity or historical data. Run against the configured DefaultConnection after backup/review:

```powershell
dotnet tool restore
dotnet ef database update --project src/MobileShop.Api
```

HTTP startup still does not automatically apply migrations. Fresh Owner bootstrap applies all migrations. Validation uses generated test databases, never resets the application's IconEg_DB, and adds temporary failure constraints only to those test databases.

### Endpoints

All new routes use the existing Owner-only Finance policy. Product creation retains its existing Owner-only ManageInventory policy. Anonymous requests return 401; Employees return 403. Existing Employee catalog, request and matching DTOs contain no acquisition, buyer, payment or financial data.

| Endpoint | Success | Behavior |
| --- | --- | --- |
| `POST /api/products` | 201 product DTO | Existing route, extended with optional nested acquisition; response remains catalog-only |
| `GET /api/products/{id}/acquisition` | 200 acquisition DTO | 404 for missing/deleted product or absent acquisition |
| `PUT /api/products/{id}/acquisition` | 200 acquisition DTO | Upserts seller details for an existing non-deleted phone, including Sold phones |
| `POST /api/sales` | 201 sale DTO + Location | Sells one Available, non-deleted phone with exact full payment |
| `GET /api/sales` | 200 paginated sale DTOs | Optional status/date filters, newest sale first then ascending ID |
| `GET /api/sales/{id}` | 200 sale DTO | Includes buyer fields, original payment breakdown, cancellation ID and reversals |
| `POST /api/sales/{id}/cancel` | 200 updated sale DTO | Records a confirmed refund and restores availability atomically |
| `GET /api/financials/daily-collections?date=YYYY-MM-DD` | 200 collection DTO | Net sale collections by original payment and refund dates |

Sale lists accept `status=Completed|Cancelled`, `date=YYYY-MM-DD`, `pageNumber` (default 1) and `pageSize` (default 20, max 100). The date filter is the shop-local **sale date**, not cancellation date; no filter includes all historical statuses/dates. Page shape is `{ items, totalCount, pageNumber, pageSize }`. Unknown enum values, malformed dates or invalid paging return 400. Missing resources return 404; already-sold products, repeat cancellation or conflicting concurrent states return 409. Financial and acquisition responses use Cache-Control: no-store.

Contact limits: names 150, phones 40, national IDs 50 characters. These fields are optional, trimmed, and blank values become null; national-ID/phone country formats are not imposed. Cancellation reason is trimmed, required, max 1000. Unknown JSON members are rejected. Buyer/seller IDs and request bodies are not logged by this module; preserve the existing sensitive-data logging defaults and do not enable proxy request-body logging for these routes.

#### Acquisition examples

Creating a phone without acquisition information remains valid. Optional nested acquisition creates the phone and record together:

```json
{
  "brand": "Apple",
  "model": "iPhone 17",
  "condition": "Used",
  "storageGB": 256,
  "sellingPrice": 40000,
  "color": "Black",
  "batteryHealth": 90,
  "acquisition": {
    "sellerName": "Seller",
    "sellerPhone": "+20 1001234567",
    "sellerNationalId": "EXAMPLE-ID"
  }
}
```

The Product response is unchanged and contains no seller fields. Get the Owner-only acquisition route to receive `{ id, productId, sellerName, sellerPhone, sellerNationalId, acquiredAtUtc }`. Omitting acquisition creates no acquisition row; supplying `{}` creates an acquisition event with all contact fields null. Seller information never becomes mandatory.

`PUT /api/products/{id}/acquisition` uses only the nested object's three seller fields as its body. It replaces optional fields (omitted fields become null), preserves the original AcquiredAtUtc/ID when updating, and creates a missing record when needed. General `PUT /api/products/{id}` also accepts an optional nested acquisition object for Available phones: product and seller changes commit atomically, preserving existing acquisition ID/time. Omitted or null acquisition leaves seller details unchanged; a supplied object replaces the optional seller fields and creates a missing acquisition if needed. Sold product updates remain rejected with 409. Seller details are still returned only by the Owner-only acquisition GET endpoint. PurchasePrice, purchase payments and acquisition expenses are unsupported.

#### Sale and split-payment examples

```json
{
  "productId": "11111111-1111-1111-1111-111111111111",
  "actualSalePrice": 39000,
  "buyerName": "Buyer",
  "buyerPhone": "+20 1001234567",
  "buyerNationalId": null,
  "payments": [
    { "paymentMethod": "Cash", "amount": 10000 },
    { "paymentMethod": "InstaPay", "amount": 20000 },
    { "paymentMethod": "ElectronicWallet", "amount": 9000 }
  ]
}
```

All buyer fields may be omitted. Supply 1–100 payments; every method must be valid and every amount positive. The decimal sum must equal ActualSalePrice **exactly**, with no tolerance, rounding, underpayment or overpayment. Multiple entries can use Cash or any other method. ActualSalePrice may be lower/equal/higher than the advertised SellingPrice; there is no comparison, approval or advertised-price update. Product status becomes Sold only when the transaction commits.

The sale DTO contains id, productId, actualSalePrice, optional buyer fields, status, soldAtUtc, cancelledAtUtc, cancellationReason, payments, cancellationId and reversals. Example of a single-method sale:

```json
{
  "id": "22222222-2222-2222-2222-222222222222",
  "productId": "11111111-1111-1111-1111-111111111111",
  "actualSalePrice": 39000,
  "buyerName": null,
  "buyerPhone": null,
  "buyerNationalId": null,
  "status": "Completed",
  "soldAtUtc": "2026-11-09T10:00:00Z",
  "cancelledAtUtc": null,
  "cancellationReason": null,
  "payments": [
    { "id": "33333333-3333-3333-3333-333333333333", "paymentMethod": "Cash", "amount": 39000, "createdAtUtc": "2026-11-09T10:00:00Z" }
  ],
  "cancellationId": null,
  "reversals": []
}
```

#### Cancellation example

```json
{ "cancellationReason": "Sale recorded incorrectly; all payments refunded", "refundConfirmed": true }
```

The explicit boolean must be true; omission, null or false returns 400. Every sale created by this module is fully paid, so every cancellation requires confirmation. The API does **not** issue a transfer or call a gateway. It records the Owner's statement that all original payments have already been refunded through their original methods.

Cancellation returns the original sale DTO with status Cancelled, cancelledAtUtc, trimmed reason, the original unchanged payments, a cancellationId, and one reversal per original payment. A reversal includes id, salePaymentId, cancellationId, paymentMethod, amount and createdAtUtc. The phone returns to Available and may be sold again under a new Sale ID. The original Sale ID cannot be cancelled twice or used to undo a later resale.

### Transactions and concurrency

- Product + optional acquisition: both inserts use one EF SaveChanges transaction. An acquisition insert failure leaves no product row.
- Sale: an explicit transaction first claims the product with `UPDATE ... WHERE Status=Available AND IsDeleted=0`. The row lock is held until commit. Competing sales wait and then affect zero rows, returning 409. The Sale and all payments are saved within that transaction. The filtered unique Completed-sale index is a second independent safeguard. Any failure rolls back the Product status and inserted financial records.
- Acquisition upsert: an explicit transaction takes the Product lock before inserting/updating its one acquisition, preventing duplicate concurrent upserts and preserving its original acquisition timestamp.
- Cancellation: after reading the Sale, an explicit transaction locks the Product **first**, matching sale/acquisition lock order. A conditional `Sale.Status=Completed` update rechecks the original sale after the product lock; stale/duplicate cancellation returns 409. The cancellation record, original-method/amount reversals, Sale cancellation metadata and restored availability commit together. Unique SaleId on cancellations and unique payment ID on reversals prevent duplicates. Failures roll back all changes. No original payment amount or timestamp is edited.

Guarded writes and referential constraints protect ordinary API concurrency. There is no external-payment execution, refund retry workflow, financial transaction editing API or complete ledger.

### Daily collections and Cairo dates

`Shop:TimeZone` defaults to Africa/Cairo in appsettings.json. Omitted date uses today's date in that configured timezone through TimeProvider. Explicit dates must use YYYY-MM-DD (years 1900–9998). Each date maps to a half-open UTC range `[local-day-start, next-local-day-start)`. Cairo midnight DST gaps advance to the first valid instant; ambiguous midnight selects the earlier UTC instant, retaining repeated hours. Days can span 23, 24 or 25 hours; no fixed UTC+2/+3 offset is assumed.

One server-side SQL aggregate combines original payments and negative reversals by method. It uses payment.CreatedAtUtc for receipts, reversal.CreatedAtUtc for refunds, and includes original payments even after their formerly Completed sale becomes Cancelled. It does not sum advertised price or infer money from current inventory status. Date/method indexes support range filtering, and no complete payment history is loaded into the application.

```json
{
  "date": "2026-11-09",
  "cashTotal": 25000,
  "electronicWalletTotal": 18000,
  "instaPayTotal": 32000,
  "grandTotal": 75000
}
```

All three method totals are always present, including zeros. GrandTotal is their sum; totals can be negative on refund dates. A 39000 sale received on November 9 and refunded November 10 continues to contribute +39000 on November 9 and -39000 on November 10. Cancellation status filtering never erases or moves those receipt entries. Only mobile-sale payments/refunds are included, with no commissions, unrelated expenses or acquisition movements.

### Files and tests

Added `Commerce/CommerceEntities.cs` (entities and configuration), `CommerceContracts.cs` (DTOs/validation), `CommerceRepository.cs` (SQL operations/aggregates), `CommerceService.cs` (business operations/transactions), `CommerceEndpoints.cs` (Owner-only routes), and `ShopCalendar.cs` (timezone/date boundaries). Modified AuthModel context/DbSets/history guard, ProductContracts/ProductService/ProductRepository/ProductEndpoints, Program DI/routes/problem responses/cache headers, appsettings.json timezone, and README. Added the additive migration/designer and updated the snapshot. Added CommerceValidationTests and CommerceIntegrationTests; updated SwaggerTests for 22 operations.

Tests use real SQL Server, existing Identity login/JWT policies, an injected clock, and test-only database check constraints to force acquisition/payment/reversal insertion failures. They exercise positive/below/above prices, split/repeated methods, exact sums, concurrent double sales/cancellations, refunds/resale, original/reversal dates, Cairo boundaries/DST, all-zero totals, employee/anonymous rejection, private-data allowlists and immutable history. Temporary failure constraints exist only in generated test databases and are removed after each test.

Assumptions: one currency with two decimals; up to 100 payment entries; contact/national-ID formats are not country-validated; payment/refund times are server-recorded and cannot be backdated through these APIs; PUT acquisition is an upsert for existing non-deleted products. All current cancellation flows require a full confirmed refund, not partial refunds. No unresolved business choice blocks the module. No commits or pushes are made.

Validation: build succeeded with zero warnings/errors and EF reported no pending model changes. 119 relevant tests passed across separate runs: 17 commerce integration tests; 11 commerce validation/calendar tests; 2 Swagger tests; 27 matching scoring tests; 3 matching API tests; 55 customer-request regressions; 3 inventory regressions; and 1 actual legacy-data migration test that also applies the new commerce migration while preserving existing records. The entire authentication/inventory suite was not rerun. SQL test classes were run separately to avoid the local server's previously observed temporary-database creation contention. The application database migration is left for the deployment/operator command above.


Product update/acquisition fix verification: build succeeded with zero warnings/errors, no pending EF model changes, and 25 targeted tests passed (21 commerce integration cases including four new nested-update/validation/rollback cases, two product-update/sold-state regressions, and two Swagger checks). The Development API was restarted and its live Swagger description confirms nested acquisition updates. The reported product ff00de72-022f-4c6d-8625-383bf1fde807 was inspected read-only and is Available/not deleted; its data was not changed during verification. No migration, commit or push was made.


## Module 5: Commissions (.NET 10 / SQL Server)

Commissions record fully received income for facilitating a device transaction. They have no ProductId, SaleId, acquisition or inventory relationship. Creating or cancelling one never changes inventory. All four routes use the existing Owner-only `Finance` policy: Employee gets 403, anonymous gets 401. No edit, delete, installment, later-payment or public commission route exists.

### Endpoints

| Method | Route | Success |
| --- | --- | --- |
| POST | `/api/commissions` | 201, details and Location header |
| GET | `/api/commissions` | 200, paginated details |
| GET | `/api/commissions/{id}` | 200, details; 404 if missing |
| POST | `/api/commissions/{id}/cancel` | 200, details with reversals |

Invalid bodies/filters return 400 validation problems. Already cancelled or concurrent losing cancellations return 409. Unknown IDs return 404. Responses use `Cache-Control: no-store`. Swagger lists all request and response schemas and Owner authorization at https://localhost:7145/swagger in Development.

#### Create

Use HTTPS and `Authorization: Bearer <owner-access-token>`.

```http
POST /api/commissions
Content-Type: application/json

{
  "deviceDescription": "iPhone 16 Pro",
  "personName": "Example contact",
  "personPhone": "+20 1234567890",
  "amount": 1500,
  "notes": "Facilitated transaction",
  "payments": [
    { "paymentMethod": "Cash", "amount": 500 },
    { "paymentMethod": "InstaPay", "amount": 700 },
    { "paymentMethod": "ElectronicWallet", "amount": 300 }
  ]
}
```

Example 201 response (IDs and UTC times are server generated):

```json
{
  "id": "10000000-0000-0000-0000-000000000001",
  "deviceDescription": "iPhone 16 Pro",
  "personName": "Example contact",
  "personPhone": "+20 1234567890",
  "amount": 1500,
  "notes": "Facilitated transaction",
  "status": "Active",
  "createdAtUtc": "2026-11-09T10:00:00Z",
  "cancelledAtUtc": null,
  "cancellationReason": null,
  "payments": [
    { "id": "20000000-0000-0000-0000-000000000001", "paymentMethod": "Cash", "amount": 500, "createdAtUtc": "2026-11-09T10:00:00Z" },
    { "id": "20000000-0000-0000-0000-000000000002", "paymentMethod": "InstaPay", "amount": 700, "createdAtUtc": "2026-11-09T10:00:00Z" },
    { "id": "20000000-0000-0000-0000-000000000003", "paymentMethod": "ElectronicWallet", "amount": 300, "createdAtUtc": "2026-11-09T10:00:00Z" }
  ],
  "cancellationId": null,
  "reversals": []
}
```

PersonName, PersonPhone and Notes can be omitted or null. Whitespace is trimmed; blank optional values become null. Repeated methods are allowed, e.g. two Cash entries of 500 and 1000. Amount and every payment must be positive, fit decimal(18,2), and have at most two decimal places. Exact decimal sum must equal Amount; both overpayment and underpayment are rejected. Enums are string names; numeric/unknown JSON enums and unknown body fields are rejected. Clients cannot set IDs, dates, status or inventory relationships.

#### List / details

```http
GET /api/commissions?status=Active&startDate=2026-11-01&endDate=2026-11-30&paymentMethod=Cash&pageNumber=1&pageSize=20
GET /api/commissions/10000000-0000-0000-0000-000000000001
```

Each filter is optional. Dates filter original commission creation, including both local calendar dates in `Shop:TimeZone` (default Africa/Cairo), using half-open UTC boundaries with the existing DST-aware calendar. Missing bounds are unbounded. StartDate must not exceed EndDate; format is YYYY-MM-DD, years 1900..9998. PaymentMethod matches any original payment; it returns the full commission breakdown, including all other methods. Cancelled commissions remain searchable by their original receipt date and method.

List response is `{ "items": [ /* CommissionResponse objects above */ ], "totalCount": 1, "pageNumber": 1, "pageSize": 20 }`. Defaults page 1/20, page size 1..100, newest CreatedAtUtc first then descending Id to break ties. Details include the same fields.

#### Cancel

```http
POST /api/commissions/10000000-0000-0000-0000-000000000001/cancel
Content-Type: application/json

{
  "cancellationReason": "Transaction cancelled; all received money returned",
  "refundConfirmed": true
}
```

Only Active commissions can be cancelled. Confirmation must explicitly be true and records that a return/reversal has already happened; it does not initiate a transfer. A conditional Active-to-Cancelled database update holds a row lock through the transaction. Status, cancellation timestamp/reason, confirmation audit record and all payment reversals commit together or all roll back. A unique cancellation per commission and unique reversal per original payment provide additional duplicate protection, including concurrent requests.

The 200 response retains all original fields, amount and payments, with Status `Cancelled`, cancellation reason, cancellationId and cancelledAtUtc. For the example above, reversals would contain:

```json
[
  { "id": "40000000-0000-0000-0000-000000000001", "commissionPaymentId": "20000000-0000-0000-0000-000000000001", "cancellationId": "30000000-0000-0000-0000-000000000001", "paymentMethod": "Cash", "amount": 500, "createdAtUtc": "2026-11-11T10:00:00Z" },
  { "id": "40000000-0000-0000-0000-000000000002", "commissionPaymentId": "20000000-0000-0000-0000-000000000002", "cancellationId": "30000000-0000-0000-0000-000000000001", "paymentMethod": "InstaPay", "amount": 700, "createdAtUtc": "2026-11-11T10:00:00Z" },
  { "id": "40000000-0000-0000-0000-000000000003", "commissionPaymentId": "20000000-0000-0000-0000-000000000003", "cancellationId": "30000000-0000-0000-0000-000000000001", "paymentMethod": "ElectronicWallet", "amount": 300, "createdAtUtc": "2026-11-11T10:00:00Z" }
]
```

Reversal amounts are positive. Future reports must subtract them on their own CreatedAtUtc date; never remove cancelled commission payments from historical receipts. Monday's 1500 receipt remains Monday income and Wednesday's reversal reduces Wednesday net by 1500. Corrections require cancellation and a new commission.

### Models and accounting

- `Commission`: Guid ID, required DeviceDescription, optional person/contact/notes, decimal Amount, Active/Cancelled status and UTC creation/cancellation metadata. No inventory/sale foreign keys.
- `CommissionPayment`: Guid ID and CommissionId foreign key, existing PaymentMethod, positive decimal Amount and UTC receipt timestamp. Multiple entries per method are allowed.
- `CommissionCancellation`: immutable confirmation audit, one per commission, timestamped at cancellation.
- `CommissionPaymentReversal`: immutable original-payment reference, cancellation reference, copied method and positive amount, refund UTC timestamp. Composite foreign keys ensure the referenced payment and cancellation belong to the same commission.

CommissionPayments are the only source of commission receipts; CommissionPaymentReversals are the only source of commission refunds. The cancellation audit and Commission.Amount are not additional ledger income. No duplicate financial movement table is introduced. The compatible existing sales reversal pattern is reused with commission-specific foreign keys; sale refund records remain sale-specific.

For future aggregation, query each payment table by `CreatedAtUtc >= start && CreatedAtUtc < end`, group by PaymentMethod and sum Amount. Sum original payments regardless of current commission status, subtract reversal sums, then sum method nets for net collections. Indexed timestamp/method columns support this. No combined dashboard is implemented; `/api/financials/daily-collections` remains exclusively sales payments minus sales refunds.

EF SaveChanges rejects modification/deletion of commission, payment, cancellation and reversal history. The guarded cancellation update is the sole application write to an existing commission. Restrictive foreign keys prevent cascading history deletion. This does not prevent a privileged database administrator from issuing direct SQL; grant database access accordingly.

### Schema / deployment

Migration `AddCommissions` adds four tables, decimal(18,2) amounts, required fields, bounded strings, UTC conversions, positive amount/valid enum/cancellation constraints, foreign keys, uniqueness and date/status indexes. Up does not modify existing tables or records. Creation uses EF's single SaveChanges transaction; cancellation uses an explicit SQL transaction.

Apply the reviewed migration to your configured SQL Server database:

```powershell
dotnet ef database update --project src/MobileShop.Api
```

Normal application startup does not migrate the database. Tests apply migrations only to uniquely named disposable SQL Server test databases. The application database is not changed by these tests.

### Files and assumptions

Created: `src/MobileShop.Api/Commissions/{CommissionEntities,CommissionContracts,CommissionRepository,CommissionService,CommissionEndpoints}.cs`; `Data/Migrations/*_AddCommissions.cs` and its designer; commission validation and integration test classes; this guide.

Modified: AuthModel (DbSets, mapping, history protection), Program (DI, endpoint mapping, malformed-input problems, no-store), CommerceContracts (shared exact payment validation), AuthDbContextModelSnapshot, SwaggerTests (26 documented operations), README (module link).

Uses the existing single-currency EGP convention, maximum two fractional digits and 1..100 payment entries. Limits after trimming: description 300, person name 150, phone 40, notes 2000 and cancellation reason 1000 characters. No new currency conversion or phone-number normalization is assumed. Date filters describe receipt dates, not refund dates. These choices are documented limits; no external integration is needed.

Validation tests cover exact money sums, invalid amounts/methods/lengths/required values and cancellation confirmation. SQL Server integration tests cover creation with/without personal details, independence, all three methods, repeated methods, filtering/paging/Cairo boundaries, immutable history, later exact reversals, duplicate/concurrent cancellation, all endpoint access rules, no sales-collection contamination, and real database payment/reversal failures proving rollback.

### Validation results

Final build succeeded with zero warnings and zero errors; EF reports no pending model changes. All 60 targeted tests passed: 18 commission SQL integration, 11 commission validation, 11 commerce validation, 17 commerce SQL integration, 2 Swagger and 1 legacy-data migration-preservation test. The full authentication, inventory, requests and matching suites were not rerun for this module.

SQL tests used the existing `MOBILESHOP_TEST_SQLSERVER` override with `Server=lpc:localhost;Integrated Security=True;TrustServerCertificate=True;MultipleActiveResultSets=True` for local shared-memory transport after intermittent localhost/TCP timeouts and SQL disk waits. Each class ran separately; tests still used real SQL Server with disposable generated database names. Initial attempts included an EF test-assertion failure (corrected) and a database/request timeout; the final runs above all passed.

The running Development app serves 26 Swagger operations, including all four commission operations. A live anonymous GET `/api/commissions` returned 401. The migration has not been applied to the application `IconEg_DB`; run the schema-upgrade command above before using commission data endpoints. No changes were committed or pushed.


## Module 6: Expenses and financial management

All new endpoints use the existing Owner-only `Finance` policy. Employees get 403 and anonymous callers get 401. The API remains .NET 10 with SQL Server, Identity/JWT, minimal endpoints, DTOs, services and repositories. No new currency, ledger, purchase payments, opening balances, transfers, installments, profit calculations or frontend is introduced.

### Endpoints

| Method | Route | Behavior |
| --- | --- | --- |
| POST | `/api/expenses` | Record one single-method expense; 201 with Location and details |
| GET | `/api/expenses` | Paginated expenses with optional StartDate, EndDate, PaymentMethod, Status |
| GET | `/api/expenses/{id}` | Expense details and optional reversal; 404 if missing |
| POST | `/api/expenses/{id}/cancel` | Confirm and atomically reverse an Active expense; 409 if already cancelled |
| GET | `/api/financials/overview?startDate=2026-11-01&endDate=2026-11-15` | Required custom date range summary |
| GET | `/api/financials/daily?date=2026-11-09` | Combined daily summary, optional date defaults to Cairo today |
| GET | `/api/financials/monthly?year=2026&month=11` | Calendar-month summary, required year/month |
| GET | `/api/financials/collections-breakdown` | One row per sale/commission receipt or refund, signed refund columns |
| GET | `/api/financials/transactions` | Individual payment/outflow/reversal events; positive amount, explicit type |
| GET | `/api/financials/expenses-breakdown` | Expenses and corrections separately, gross/reversal/net totals |

The existing `/api/financials/daily-collections` is unchanged and remains sales-only. The new daily endpoint combines sales, commissions, expenses and reversals. All financial responses use `Cache-Control: no-store`. Swagger includes full schemas, query parameters, status codes and Owner security.

Malformed JSON/queries, invalid enums, amounts and dates return 400 validation problems. Cancel/get missing IDs return 404. There are no edit/delete expense endpoints. Cancelled records remain readable and searchable.

### Expense model and date semantics

`Expense` has Guid Id, decimal(18,2) Amount, required Description and the existing PaymentMethod, ExpenseDate, Active/Cancelled Status, CreatedAtUtc, optional Notes and cancellation metadata. One Expense has at most one `ExpenseReversal` through a unique restrictive ExpenseId foreign key. Reversal contains Guid Id, ExpenseId, original Amount/PaymentMethod, ReversalConfirmed and CreatedAtUtc. No inventory or sale relationship is added.

The request ExpenseDate is a **Cairo calendar date** in YYYY-MM-DD form. Omitted/null defaults to Cairo today using the injected TimeProvider and existing ShopCalendar. It is stored and returned as a UTC DateTime representing that day's first valid local instant. For example, November 9, 2026 starts at `2026-11-08T22:00:00Z`. CreatedAtUtc independently records when the entry was entered. Backdated expenses report on ExpenseDate, not CreatedAtUtc. No time-of-day input or date inference from server time zone is used.

Money must be positive, fit decimal(18,2) and have at most two fractional digits. Description is trimmed and must contain 1..500 characters. Notes are optional, trimmed, maximum 2000; blank notes become null. PaymentMethod must be Cash, ElectronicWallet or InstaPay. JSON enums use names, not integers. Unknown body fields such as status/IDs/timestamps are rejected. Separate entries are required for expenses paid using multiple methods.

```http
POST /api/expenses
Authorization: Bearer <owner-access-token>
Content-Type: application/json

{
  "amount": 500,
  "description": "Shop electricity",
  "paymentMethod": "Cash",
  "expenseDate": "2026-11-09",
  "notes": null
}
```

Example 201 response:

```json
{
  "id": "10000000-0000-0000-0000-000000000001",
  "amount": 500,
  "description": "Shop electricity",
  "paymentMethod": "Cash",
  "expenseDate": "2026-11-08T22:00:00Z",
  "status": "Active",
  "createdAtUtc": "2026-11-09T10:00:00Z",
  "notes": null,
  "cancelledAtUtc": null,
  "cancellationReason": null,
  "reversal": null
}
```

```http
GET /api/expenses?startDate=2026-11-01&endDate=2026-11-30&paymentMethod=Cash&status=Active&pageNumber=1&pageSize=20
```

Expense listing filters original spending dates; missing bounds are unbounded and individually supplied bounds are allowed. Response is `{ "items": [ /* ExpenseResponse */ ], "totalCount": 1, "pageNumber": 1, "pageSize": 20 }`. Newest spending date first, then descending ID.

### Cancellation and history

```http
POST /api/expenses/10000000-0000-0000-0000-000000000001/cancel
Authorization: Bearer <owner-access-token>
Content-Type: application/json

{
  "cancellationReason": "Incorrect expense entry",
  "reversalConfirmed": true
}
```

A trimmed reason of 1..1000 characters and explicit true confirmation are required. This acknowledges a correction or restored money; it does not transfer funds. Only Active expenses can be cancelled. The conditional status update holds the expense row lock until an equal-amount, same-method reversal is saved in the same transaction. A unique reversal per expense prevents duplicates. A failure rolls back status, metadata and reversal together. Concurrent losing requests return 409.

The 200 response retains all original expense fields and adds Status `Cancelled`, cancellation reason/timestamp, and a reversal such as:

```json
{
  "id": "20000000-0000-0000-0000-000000000001",
  "expenseId": "10000000-0000-0000-0000-000000000001",
  "amount": 500,
  "paymentMethod": "Cash",
  "reversalConfirmed": true,
  "createdAtUtc": "2026-11-11T10:00:00Z"
}
```

Original spending remains on November 9; the correction adds 500 on November 11. Cancelled status never removes or moves original outflows. The existing sale/commission cancellations already preserve receipts and record method-specific refunds; reporting uses those records unchanged. EF SaveChanges rejects updates/deletes to expenses and expense reversals, matching the existing financial history guard. The conditional cancellation update is the sole application change to existing Expense rows. Privileged direct SQL can bypass application guards, so database access remains an operator responsibility.

### Sources and calculations

`FinancialRepository` builds an unpersisted IQueryable event projection using UNION ALL over exactly six existing sources:

| Source | Type | Date used | Summary direction |
| --- | --- | --- | --- |
| SalePayments | SaleIncome | CreatedAtUtc | + income |
| CommissionPayments | CommissionIncome | CreatedAtUtc | + income |
| Expenses | Expense | ExpenseDate (UTC spending-day start) | - expenses |
| SalePaymentReversals | SaleRefund | CreatedAtUtc | - refund |
| CommissionPaymentReversals | CommissionRefund | CreatedAtUtc | - refund |
| ExpenseReversals | ExpenseReversal | CreatedAtUtc | + correction |

Parent Amount/ActualSalePrice and advertised Product.SellingPrice are not extra financial events. No payments or accounting movements are copied into a second table. Repeated payment methods remain distinct events until grouped. Parent current cancellation status never filters historical receipts/outflows. Product joins deliberately include soft-deleted products so deletion from inventory cannot erase financial history.

`IFinancialReportingService` shares the calculations across all report routes. Date filtering, sums, grouping, counts and page selection execute in SQL, without loading all transaction history or issuing per-item queries. Each response uses a fixed number of queries. Summary returns all three methods, even when zero. Collections/expense totals are calculated before paging and therefore describe the whole filtered period.

```
GrossIncome = SalesIncome + CommissionIncome
NetRecordedMovement = GrossIncome - ExpensesTotal - SalesRefunds
                      - CommissionRefunds + ExpenseReversals
```

Refund and correction component totals are positive; the equation determines direction. Net movement can be negative. It is neither an actual bank/cash balance nor profit. Grand totals sum method totals.

### Date ranges, pagination and reporting contracts

Reporting dates use inclusive local calendar dates converted with existing DST-aware ShopCalendar into `[startUtc, endUtc)` boundaries. Valid date years are 1900..9998. Monthly requires valid year and month 1..12 and returns StartDate/EndDate identifying the complete reporting month. Cairo DST short/long days are handled by the existing calendar; midnight is not assumed to always exist.

Overview requires both dates. Collections-breakdown, expenses-breakdown and transactions default to Cairo today when both dates are omitted; **both** are required if either is supplied. Transaction-history default was unspecified and follows the two other detailed-report defaults. StartDate must not exceed EndDate.

All detailed lists default page 1/20, allow page sizes 1..100 and reject invalid/overflowing offsets. Reports sort by event timestamp descending, type then ID descending; collections use SourceId as the ID tie-breaker. Pagination is deterministic for a fixed dataset. Separate requests can observe newly committed entries; no persistent report snapshot is introduced.

Daily, monthly and overview all return the same summary schema. Example combined report for 55,000 sales, 1,500 commissions and a 500 cash expense, with zero reversals:

```json
{
  "startDate": "2026-11-09",
  "endDate": "2026-11-09",
  "salesIncome": 55000,
  "commissionIncome": 1500,
  "expensesTotal": 500,
  "salesRefunds": 0,
  "commissionRefunds": 0,
  "expenseReversals": 0,
  "grossIncome": 56500,
  "netRecordedMovement": 56000,
  "breakdownByPaymentMethod": [
    { "paymentMethod": "Cash", "salesIncome": 40000, "commissionIncome": 1500, "expensesTotal": 500, "salesRefunds": 0, "commissionRefunds": 0, "expenseReversals": 0, "grossIncome": 41500, "netRecordedMovement": 41000 },
    { "paymentMethod": "ElectronicWallet", "salesIncome": 5000, "commissionIncome": 0, "expensesTotal": 0, "salesRefunds": 0, "commissionRefunds": 0, "expenseReversals": 0, "grossIncome": 5000, "netRecordedMovement": 5000 },
    { "paymentMethod": "InstaPay", "salesIncome": 10000, "commissionIncome": 0, "expensesTotal": 0, "salesRefunds": 0, "commissionRefunds": 0, "expenseReversals": 0, "grossIncome": 10000, "netRecordedMovement": 10000 }
  ]
}
```

#### Collections

```http
GET /api/financials/collections-breakdown?startDate=2026-11-09&endDate=2026-11-09&pageNumber=1&pageSize=20
```

Each sale is one row containing SourceType Sale, SourceId=SaleId, ProductId, ProductBrand, ProductModel, null DeviceDescription, the three method amounts, TotalAmount and TransactionDateUtc. Each commission row has SourceType Commission, SourceId=CommissionId, DeviceDescription and null product fields. Repeated methods sum into their column. Receipt/refund timestamps are used, not the advertised price or parent's current status. One refund per sale/commission appears as a separate SaleRefund/CommissionRefund row with the same original SourceId and **negative** method amounts.

The supplied example produces sale rows of 35,000 (cash 20,000, InstaPay 10,000, wallet 5,000), 20,000 cash, and an independent 1,500 cash commission. Response `totals` is `{ "cash": 41500, "instaPay": 10000, "electronicWallet": 5000, "grandTotal": 56500 }`, regardless of page size. `items` contains these full row DTOs and `pagination` is `{ "pageNumber": 1, "pageSize": 20, "totalCount": 3 }`; StartDate/EndDate identify the selected period.

#### Transactions

```http
GET /api/financials/transactions?startDate=2026-11-01&endDate=2026-11-30&paymentMethod=Cash&transactionType=SaleIncome&pageSize=20
```

Each individual original payment, expense or reversal is one history row. Amount is always **positive**; TransactionType indicates direction. SourceId is the original SaleId, CommissionId or ExpenseId; TransactionId is the individual payment, expense or reversal ID. Example item:

```json
{
  "transactionId": "30000000-0000-0000-0000-000000000001",
  "transactionType": "SaleIncome",
  "sourceId": "40000000-0000-0000-0000-000000000001",
  "productId": "50000000-0000-0000-0000-000000000001",
  "deviceDescription": null,
  "paymentMethod": "Cash",
  "amount": 20000,
  "transactionDateUtc": "2026-11-09T10:00:00Z",
  "description": "Apple iPhone 17 Pro Max"
}
```

The page envelope contains StartDate, EndDate, Items and Pagination. Supported transaction types are SaleIncome, CommissionIncome, Expense, SaleRefund, CommissionRefund and ExpenseReversal. Buyer/seller national IDs, contact details, person names, private notes and refund reasons are not projected into reports.

#### Expenses breakdown

```http
GET /api/financials/expenses-breakdown?startDate=2026-11-01&endDate=2026-11-30&pageSize=20
```

Rows include TransactionId, TransactionType (Expense/ExpenseReversal), ExpenseId, Description, PaymentMethod, positive Amount, original ExpenseDate, current Status, and actual event TransactionDateUtc. Reversals keep the original ExpenseDate for reference, but filtering/ordering uses their correction timestamp. Original rows use spending dates. CashExpenses, ElectronicWalletExpenses, InstaPayExpenses and TotalExpenses are **gross original outflows**; ReversalTotals is a separate MethodTotals object; NetExpenses is original minus corrections per method. A later period containing only a cash correction of 500 has TotalExpenses=0, ReversalTotals.Cash=500 and NetExpenses.Cash=-500. Pagination never changes these period totals.

### Migration and files

Migration `AddExpensesAndFinancialReporting` creates only Expenses and ExpenseReversals with decimal precision, positive/method/status/description/cancellation/confirmation constraints, bounded fields, restrictive foreign key, unique ExpenseId reversal and timestamp/method/status indexes. Existing tables and records are not altered. Apply reviewed migrations to the configured SQL Server database:

```powershell
dotnet ef database update --project src/MobileShop.Api
```

Normal startup does not migrate the application database. Tests create/dispose generated SQL Server databases and do not change IconEg_DB.

Created under `src/MobileShop.Api/Financials`: ExpenseEntities.cs, FinancialContracts.cs, FinancialDates.cs, ExpenseRepository.cs, ExpenseService.cs, ExpenseEndpoints.cs, FinancialRepository.cs, FinancialReportingService.cs, FinancialEndpoints.cs. Also added migration/designer, FinancialIntegrationTests.cs, FinancialValidationTests.cs, FinancialMigrationTests.cs and this guide.

Modified AuthModel.cs (DbSets/config/history guard), Program.cs (DI/routes/400 handling/no-store), AuthDbContextModelSnapshot.cs, ApiDocumentation.cs (module description), SwaggerTests.cs (36 operations) and README.md (module link and current scope).

Assumptions: existing single-currency EGP/two-decimal convention; expense date is date-only as in the supplied request; expense list filters spending dates, transaction history defaults to today, and monthly reporting period is identified by StartDate/EndDate. Product brand/model shown are current retained catalog labels, not new historical label snapshots. Financial source IDs and payment amounts remain historical. No actual-money transfer or reconciliation is inferred from a confirmation.


### Verification results

- `dotnet build --no-restore`: succeeded with zero warnings and zero errors.
- `dotnet ef migrations has-pending-model-changes --no-build --project src/MobileShop.Api`: no pending model changes.
- 28 FinancialIntegrationTests: passed, including the supplied 56,500 example, all three methods, repeated-method grouping, source IDs, full-period totals across pages, daily/monthly/custom totals, negative later-period movement, backdated expenses, Cairo boundaries, actual refund dates, expense history/confirmation/concurrency/rollback, soft-deleted product history, filters and every financial/expense access route. Employee-readable product/request/matching and public matching responses were checked for indirect financial/private-data leakage.
- 21 FinancialValidationTests: passed (money, required fields/lengths/enums, dates, DST days, leap month and pagination).
- 17 CommerceIntegrationTests and 18 CommissionIntegrationTests: passed.
- 11 CommerceValidationTests and 11 CommissionValidationTests: passed.
- 2 SwaggerTests: passed, including all 36 operations and production documentation protection.
- 1 FinancialMigrationTests: passed, upgrading from Module 5 with existing sale/commission/payment records and confirming IDs, timestamps, amounts and reporting remain intact.
- 1 MatchingMigrationTests: passed, preserving legacy products, requests and contacts through all migrations.

Total: **110 targeted tests passed**. The full authentication, inventory, request and matching suites were not rerun. Tests used real SQL Server and unique disposable databases through the existing `MOBILESHOP_TEST_SQLSERVER` override with local shared-memory transport (`Server=lpc:localhost;Integrated Security=True;TrustServerCertificate=True;MultipleActiveResultSets=True`), one SQL-backed class at a time. The production/default connection string remains unchanged.

Initial integration tests exposed a SQL collation mismatch when descriptions from explicit-collation Product fields were unioned with default-collation commission/expense descriptions. Query projections now explicitly use the existing catalog collation; all final tests pass without modifying stored labels or existing schemas. No unresolved implementation failures remain.

Live Development verification: Swagger has 36 operations, including all 10 new expense/report operations. Anonymous expense and financial overview requests return 401. The app is running at https://localhost:7145/swagger.

The application database IconEg_DB has not been migrated by this task. Apply the migration command above before using new expense/report data APIs. Tests did not modify that database. All changes remain local; nothing was committed or pushed.


## Schema appendix


### AcquisitionRequest

```json
{
  "type": "object",
  "properties": {
    "sellerName": {
      "type": "string",
      "nullable": true
    },
    "sellerPhone": {
      "type": "string",
      "nullable": true
    },
    "sellerNationalId": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### AcquisitionResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "productId": {
      "type": "string",
      "format": "uuid"
    },
    "sellerName": {
      "type": "string",
      "nullable": true
    },
    "sellerPhone": {
      "type": "string",
      "nullable": true
    },
    "sellerNationalId": {
      "type": "string",
      "nullable": true
    },
    "acquiredAtUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### CancelCommissionRequest

```json
{
  "type": "object",
  "properties": {
    "cancellationReason": {
      "type": "string",
      "nullable": true
    },
    "refundConfirmed": {
      "type": "boolean",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CancelExpenseRequest

```json
{
  "type": "object",
  "properties": {
    "cancellationReason": {
      "type": "string",
      "nullable": true
    },
    "reversalConfirmed": {
      "type": "boolean",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CancelSaleRequest

```json
{
  "type": "object",
  "properties": {
    "cancellationReason": {
      "type": "string",
      "nullable": true
    },
    "refundConfirmed": {
      "type": "boolean",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### ChangePasswordRequest

```json
{
  "type": "object",
  "properties": {
    "currentPassword": {
      "type": "string",
      "nullable": true
    },
    "newPassword": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CollectionRow

```json
{
  "type": "object",
  "properties": {
    "sourceType": {
      "$ref": "#/components/schemas/CollectionSourceType"
    },
    "sourceId": {
      "type": "string",
      "format": "uuid"
    },
    "productId": {
      "type": "string",
      "format": "uuid",
      "nullable": true
    },
    "productBrand": {
      "type": "string",
      "nullable": true
    },
    "productModel": {
      "type": "string",
      "nullable": true
    },
    "deviceDescription": {
      "type": "string",
      "nullable": true
    },
    "cashAmount": {
      "type": "number",
      "format": "double"
    },
    "instaPayAmount": {
      "type": "number",
      "format": "double"
    },
    "electronicWalletAmount": {
      "type": "number",
      "format": "double"
    },
    "totalAmount": {
      "type": "number",
      "format": "double"
    },
    "transactionDateUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### CollectionSourceType

```json
{
  "enum": [
    "Sale",
    "Commission",
    "SaleRefund",
    "CommissionRefund"
  ],
  "type": "string"
}
```

### CollectionsBreakdown

```json
{
  "type": "object",
  "properties": {
    "startDate": {
      "type": "string",
      "format": "date"
    },
    "endDate": {
      "type": "string",
      "format": "date"
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/CollectionRow"
      },
      "nullable": true
    },
    "totals": {
      "$ref": "#/components/schemas/MethodTotals"
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  },
  "additionalProperties": false
}
```

### CommissionPage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/CommissionResponse"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### CommissionResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "deviceDescription": {
      "type": "string",
      "nullable": true
    },
    "personName": {
      "type": "string",
      "nullable": true
    },
    "personPhone": {
      "type": "string",
      "nullable": true
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "notes": {
      "type": "string",
      "nullable": true
    },
    "status": {
      "$ref": "#/components/schemas/CommissionStatus"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    },
    "cancelledAtUtc": {
      "type": "string",
      "format": "date-time",
      "nullable": true
    },
    "cancellationReason": {
      "type": "string",
      "nullable": true
    },
    "payments": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/PaymentResponse"
      },
      "nullable": true
    },
    "cancellationId": {
      "type": "string",
      "format": "uuid",
      "nullable": true
    },
    "reversals": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/CommissionReversalResponse"
      },
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CommissionReversalResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "commissionPaymentId": {
      "type": "string",
      "format": "uuid"
    },
    "cancellationId": {
      "type": "string",
      "format": "uuid"
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### CommissionStatus

```json
{
  "enum": [
    "Active",
    "Cancelled"
  ],
  "type": "string"
}
```

### CreateCommissionRequest

```json
{
  "type": "object",
  "properties": {
    "deviceDescription": {
      "type": "string",
      "nullable": true
    },
    "amount": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "payments": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/SalePaymentRequest"
      },
      "nullable": true
    },
    "personName": {
      "type": "string",
      "nullable": true
    },
    "personPhone": {
      "type": "string",
      "nullable": true
    },
    "notes": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CreateEmployeeRequest

```json
{
  "type": "object",
  "properties": {
    "userName": {
      "type": "string",
      "nullable": true
    },
    "password": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CreateExpenseRequest

```json
{
  "type": "object",
  "properties": {
    "amount": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "description": {
      "type": "string",
      "nullable": true
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "expenseDate": {
      "type": "string",
      "nullable": true
    },
    "notes": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CreateSaleRequest

```json
{
  "type": "object",
  "properties": {
    "productId": {
      "type": "string",
      "format": "uuid",
      "nullable": true
    },
    "actualSalePrice": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "payments": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/SalePaymentRequest"
      },
      "nullable": true
    },
    "buyerName": {
      "type": "string",
      "nullable": true
    },
    "buyerPhone": {
      "type": "string",
      "nullable": true
    },
    "buyerNationalId": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CustomerRequestConfirmation

```json
{
  "type": "object",
  "properties": {
    "requestId": {
      "type": "string",
      "format": "uuid"
    },
    "message": {
      "type": "string",
      "nullable": true
    },
    "matches": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ProductMatch"
      },
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CustomerRequestMatch

```json
{
  "type": "object",
  "properties": {
    "customerRequestId": {
      "type": "string",
      "format": "uuid"
    },
    "customerName": {
      "type": "string",
      "nullable": true
    },
    "customerPhone": {
      "type": "string",
      "nullable": true
    },
    "requestedModels": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "nullable": true
    },
    "brand": {
      "type": "string",
      "nullable": true
    },
    "preferredColor": {
      "type": "string",
      "nullable": true
    },
    "preferredStorageGB": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "preferredCondition": {
      "$ref": "#/components/schemas/ProductCondition"
    },
    "minimumBatteryHealth": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "minimumBudget": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "maximumBudget": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "matchScore": {
      "type": "number",
      "format": "double"
    }
  },
  "additionalProperties": false
}
```

### CustomerRequestMatchMatchPage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/CustomerRequestMatch"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### CustomerRequestPage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/CustomerRequestResponse"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### CustomerRequestResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "customerName": {
      "type": "string",
      "nullable": true
    },
    "customerPhone": {
      "type": "string",
      "nullable": true
    },
    "brand": {
      "type": "string",
      "nullable": true
    },
    "models": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "nullable": true
    },
    "preferredCondition": {
      "$ref": "#/components/schemas/ProductCondition"
    },
    "preferredStorageGB": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "minimumBatteryHealth": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "maximumBudget": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "notes": {
      "type": "string",
      "nullable": true
    },
    "status": {
      "$ref": "#/components/schemas/CustomerRequestStatus"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    },
    "updatedAtUtc": {
      "type": "string",
      "format": "date-time",
      "nullable": true
    },
    "preferredColor": {
      "type": "string",
      "nullable": true
    },
    "minimumBudget": {
      "type": "number",
      "format": "double",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### CustomerRequestStatus

```json
{
  "enum": [
    "Active",
    "Fulfilled",
    "Cancelled"
  ],
  "type": "string"
}
```

### DailyCollectionsResponse

```json
{
  "type": "object",
  "properties": {
    "date": {
      "type": "string",
      "format": "date"
    },
    "cashTotal": {
      "type": "number",
      "format": "double"
    },
    "electronicWalletTotal": {
      "type": "number",
      "format": "double"
    },
    "instaPayTotal": {
      "type": "number",
      "format": "double"
    },
    "grandTotal": {
      "type": "number",
      "format": "double"
    }
  },
  "additionalProperties": false
}
```

### EmployeeResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "nullable": true
    },
    "userName": {
      "type": "string",
      "nullable": true
    },
    "isEnabled": {
      "type": "boolean"
    }
  },
  "additionalProperties": false
}
```

### ExpenseBreakdownRow

```json
{
  "type": "object",
  "properties": {
    "transactionId": {
      "type": "string",
      "format": "uuid"
    },
    "transactionType": {
      "$ref": "#/components/schemas/TransactionType"
    },
    "expenseId": {
      "type": "string",
      "format": "uuid"
    },
    "description": {
      "type": "string",
      "nullable": true
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "expenseDate": {
      "type": "string",
      "format": "date-time"
    },
    "status": {
      "$ref": "#/components/schemas/ExpenseStatus"
    },
    "transactionDateUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### ExpensePage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ExpenseResponse"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### ExpenseResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "description": {
      "type": "string",
      "nullable": true
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "expenseDate": {
      "type": "string",
      "format": "date-time"
    },
    "status": {
      "$ref": "#/components/schemas/ExpenseStatus"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    },
    "notes": {
      "type": "string",
      "nullable": true
    },
    "cancelledAtUtc": {
      "type": "string",
      "format": "date-time",
      "nullable": true
    },
    "cancellationReason": {
      "type": "string",
      "nullable": true
    },
    "reversal": {
      "$ref": "#/components/schemas/ExpenseReversalResponse"
    }
  },
  "additionalProperties": false
}
```

### ExpenseReversalResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "expenseId": {
      "type": "string",
      "format": "uuid"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "reversalConfirmed": {
      "type": "boolean"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### ExpenseStatus

```json
{
  "enum": [
    "Active",
    "Cancelled"
  ],
  "type": "string"
}
```

### ExpensesBreakdown

```json
{
  "type": "object",
  "properties": {
    "startDate": {
      "type": "string",
      "format": "date"
    },
    "endDate": {
      "type": "string",
      "format": "date"
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ExpenseBreakdownRow"
      },
      "nullable": true
    },
    "cashExpenses": {
      "type": "number",
      "format": "double"
    },
    "electronicWalletExpenses": {
      "type": "number",
      "format": "double"
    },
    "instaPayExpenses": {
      "type": "number",
      "format": "double"
    },
    "totalExpenses": {
      "type": "number",
      "format": "double"
    },
    "reversalTotals": {
      "$ref": "#/components/schemas/MethodTotals"
    },
    "netExpenses": {
      "$ref": "#/components/schemas/MethodTotals"
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  },
  "additionalProperties": false
}
```

### FinancialSummary

```json
{
  "type": "object",
  "properties": {
    "startDate": {
      "type": "string",
      "format": "date"
    },
    "endDate": {
      "type": "string",
      "format": "date"
    },
    "salesIncome": {
      "type": "number",
      "format": "double"
    },
    "commissionIncome": {
      "type": "number",
      "format": "double"
    },
    "expensesTotal": {
      "type": "number",
      "format": "double"
    },
    "salesRefunds": {
      "type": "number",
      "format": "double"
    },
    "commissionRefunds": {
      "type": "number",
      "format": "double"
    },
    "expenseReversals": {
      "type": "number",
      "format": "double"
    },
    "breakdownByPaymentMethod": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/PaymentMethodSummary"
      },
      "nullable": true
    },
    "grossIncome": {
      "type": "number",
      "format": "double",
      "readOnly": true
    },
    "netRecordedMovement": {
      "type": "number",
      "format": "double",
      "readOnly": true
    }
  },
  "additionalProperties": false
}
```

### HttpValidationProblemDetails

```json
{
  "type": "object",
  "properties": {
    "type": {
      "type": "string",
      "nullable": true
    },
    "title": {
      "type": "string",
      "nullable": true
    },
    "status": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "detail": {
      "type": "string",
      "nullable": true
    },
    "instance": {
      "type": "string",
      "nullable": true
    },
    "errors": {
      "type": "object",
      "additionalProperties": {
        "type": "array",
        "items": {
          "type": "string"
        }
      },
      "nullable": true
    }
  },
  "additionalProperties": {}
}
```

### LoginRequest

```json
{
  "type": "object",
  "properties": {
    "userName": {
      "type": "string",
      "nullable": true
    },
    "password": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### MethodTotals

```json
{
  "type": "object",
  "properties": {
    "cash": {
      "type": "number",
      "format": "double"
    },
    "instaPay": {
      "type": "number",
      "format": "double"
    },
    "electronicWallet": {
      "type": "number",
      "format": "double"
    },
    "grandTotal": {
      "type": "number",
      "format": "double",
      "readOnly": true
    }
  },
  "additionalProperties": false
}
```

### Pagination

```json
{
  "type": "object",
  "properties": {
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### PaymentMethod

```json
{
  "enum": [
    "Cash",
    "ElectronicWallet",
    "InstaPay"
  ],
  "type": "string"
}
```

### PaymentMethodSummary

```json
{
  "type": "object",
  "properties": {
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "salesIncome": {
      "type": "number",
      "format": "double"
    },
    "commissionIncome": {
      "type": "number",
      "format": "double"
    },
    "expensesTotal": {
      "type": "number",
      "format": "double"
    },
    "salesRefunds": {
      "type": "number",
      "format": "double"
    },
    "commissionRefunds": {
      "type": "number",
      "format": "double"
    },
    "expenseReversals": {
      "type": "number",
      "format": "double"
    },
    "grossIncome": {
      "type": "number",
      "format": "double",
      "readOnly": true
    },
    "netRecordedMovement": {
      "type": "number",
      "format": "double",
      "readOnly": true
    }
  },
  "additionalProperties": false
}
```

### PaymentResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### ProblemDetails

```json
{
  "type": "object",
  "properties": {
    "type": {
      "type": "string",
      "nullable": true
    },
    "title": {
      "type": "string",
      "nullable": true
    },
    "status": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "detail": {
      "type": "string",
      "nullable": true
    },
    "instance": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": {}
}
```

### ProductCondition

```json
{
  "enum": [
    "New",
    "Used"
  ],
  "type": "string"
}
```

### ProductMatch

```json
{
  "type": "object",
  "properties": {
    "productId": {
      "type": "string",
      "format": "uuid"
    },
    "brand": {
      "type": "string",
      "nullable": true
    },
    "model": {
      "type": "string",
      "nullable": true
    },
    "color": {
      "type": "string",
      "nullable": true
    },
    "condition": {
      "$ref": "#/components/schemas/ProductCondition"
    },
    "storageGB": {
      "type": "integer",
      "format": "int32"
    },
    "batteryHealth": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "sellingPrice": {
      "type": "number",
      "format": "double"
    },
    "matchScore": {
      "type": "number",
      "format": "double"
    }
  },
  "additionalProperties": false
}
```

### ProductMatchMatchPage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ProductMatch"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### ProductPage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ProductResponse"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### ProductResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "brand": {
      "type": "string",
      "nullable": true
    },
    "model": {
      "type": "string",
      "nullable": true
    },
    "condition": {
      "$ref": "#/components/schemas/ProductCondition"
    },
    "storageGB": {
      "type": "integer",
      "format": "int32"
    },
    "batteryHealth": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "sellingPrice": {
      "type": "number",
      "format": "double"
    },
    "status": {
      "$ref": "#/components/schemas/ProductStatus"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    },
    "updatedAtUtc": {
      "type": "string",
      "format": "date-time",
      "nullable": true
    },
    "notes": {
      "type": "string",
      "nullable": true
    },
    "color": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### ProductStatus

```json
{
  "enum": [
    "Available",
    "Sold"
  ],
  "type": "string"
}
```

### ProductWriteRequest

```json
{
  "type": "object",
  "properties": {
    "brand": {
      "type": "string",
      "nullable": true
    },
    "model": {
      "type": "string",
      "nullable": true
    },
    "condition": {
      "$ref": "#/components/schemas/ProductCondition"
    },
    "storageGB": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "sellingPrice": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "batteryHealth": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "notes": {
      "type": "string",
      "nullable": true
    },
    "color": {
      "type": "string",
      "nullable": true
    },
    "acquisition": {
      "$ref": "#/components/schemas/AcquisitionRequest"
    }
  },
  "additionalProperties": false
}
```

### ReversalResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "salePaymentId": {
      "type": "string",
      "format": "uuid"
    },
    "cancellationId": {
      "type": "string",
      "format": "uuid"
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "createdAtUtc": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### SalePage

```json
{
  "type": "object",
  "properties": {
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/SaleResponse"
      },
      "nullable": true
    },
    "totalCount": {
      "type": "integer",
      "format": "int32"
    },
    "pageNumber": {
      "type": "integer",
      "format": "int32"
    },
    "pageSize": {
      "type": "integer",
      "format": "int32"
    }
  },
  "additionalProperties": false
}
```

### SalePaymentRequest

```json
{
  "type": "object",
  "properties": {
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "amount": {
      "type": "number",
      "format": "double",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### SaleResponse

```json
{
  "type": "object",
  "properties": {
    "id": {
      "type": "string",
      "format": "uuid"
    },
    "productId": {
      "type": "string",
      "format": "uuid"
    },
    "actualSalePrice": {
      "type": "number",
      "format": "double"
    },
    "buyerName": {
      "type": "string",
      "nullable": true
    },
    "buyerPhone": {
      "type": "string",
      "nullable": true
    },
    "buyerNationalId": {
      "type": "string",
      "nullable": true
    },
    "status": {
      "$ref": "#/components/schemas/SaleStatus"
    },
    "soldAtUtc": {
      "type": "string",
      "format": "date-time"
    },
    "cancelledAtUtc": {
      "type": "string",
      "format": "date-time",
      "nullable": true
    },
    "cancellationReason": {
      "type": "string",
      "nullable": true
    },
    "payments": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/PaymentResponse"
      },
      "nullable": true
    },
    "cancellationId": {
      "type": "string",
      "format": "uuid",
      "nullable": true
    },
    "reversals": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/ReversalResponse"
      },
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### SaleStatus

```json
{
  "enum": [
    "Completed",
    "Cancelled"
  ],
  "type": "string"
}
```

### SetCustomerRequestStatus

```json
{
  "type": "object",
  "properties": {
    "status": {
      "$ref": "#/components/schemas/CustomerRequestStatus"
    }
  },
  "additionalProperties": false
}
```

### SetEmployeeStatusRequest

```json
{
  "type": "object",
  "properties": {
    "isEnabled": {
      "type": "boolean"
    }
  },
  "additionalProperties": false
}
```

### SubmitCustomerRequest

```json
{
  "type": "object",
  "properties": {
    "customerName": {
      "type": "string",
      "nullable": true
    },
    "customerPhone": {
      "type": "string",
      "nullable": true
    },
    "brand": {
      "type": "string",
      "nullable": true
    },
    "models": {
      "type": "array",
      "items": {
        "type": "string"
      },
      "nullable": true
    },
    "preferredCondition": {
      "$ref": "#/components/schemas/ProductCondition"
    },
    "preferredStorageGB": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "minimumBatteryHealth": {
      "type": "integer",
      "format": "int32",
      "nullable": true
    },
    "maximumBudget": {
      "type": "number",
      "format": "double",
      "nullable": true
    },
    "notes": {
      "type": "string",
      "nullable": true
    },
    "preferredColor": {
      "type": "string",
      "nullable": true
    },
    "minimumBudget": {
      "type": "number",
      "format": "double",
      "nullable": true
    }
  },
  "additionalProperties": false,
  "example": {
    "customerName": "Ahmed",
    "customerPhone": "01012345678",
    "brand": "Apple",
    "models": [
      "iPhone 16 Pro"
    ],
    "preferredCondition": null,
    "preferredStorageGB": null,
    "minimumBatteryHealth": null,
    "minimumBudget": null,
    "maximumBudget": null,
    "preferredColor": null,
    "notes": null
  }
}
```

### TokenResponse

```json
{
  "type": "object",
  "properties": {
    "accessToken": {
      "type": "string",
      "nullable": true
    },
    "tokenType": {
      "type": "string",
      "nullable": true
    },
    "expiresAt": {
      "type": "string",
      "format": "date-time"
    }
  },
  "additionalProperties": false
}
```

### TransactionPage

```json
{
  "type": "object",
  "properties": {
    "startDate": {
      "type": "string",
      "format": "date"
    },
    "endDate": {
      "type": "string",
      "format": "date"
    },
    "items": {
      "type": "array",
      "items": {
        "$ref": "#/components/schemas/TransactionRow"
      },
      "nullable": true
    },
    "pagination": {
      "$ref": "#/components/schemas/Pagination"
    }
  },
  "additionalProperties": false
}
```

### TransactionRow

```json
{
  "type": "object",
  "properties": {
    "transactionId": {
      "type": "string",
      "format": "uuid"
    },
    "transactionType": {
      "$ref": "#/components/schemas/TransactionType"
    },
    "sourceId": {
      "type": "string",
      "format": "uuid"
    },
    "productId": {
      "type": "string",
      "format": "uuid",
      "nullable": true
    },
    "deviceDescription": {
      "type": "string",
      "nullable": true
    },
    "paymentMethod": {
      "$ref": "#/components/schemas/PaymentMethod"
    },
    "amount": {
      "type": "number",
      "format": "double"
    },
    "transactionDateUtc": {
      "type": "string",
      "format": "date-time"
    },
    "description": {
      "type": "string",
      "nullable": true
    }
  },
  "additionalProperties": false
}
```

### TransactionType

```json
{
  "enum": [
    "SaleIncome",
    "CommissionIncome",
    "Expense",
    "SaleRefund",
    "CommissionRefund",
    "ExpenseReversal"
  ],
  "type": "string"
}
```
