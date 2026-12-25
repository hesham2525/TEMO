# MASTER PROMPT — ICON.EG Complete Frontend Implementation

You are acting as a **Senior Frontend Architect, Senior Product Designer, UX Engineer, and Full-Stack Integration Specialist**.

Your mission is to design and implement the **complete, production-quality frontend application for ICON.EG Store**, a mobile-phone retail management system.

This is NOT a landing-page task, a dashboard mockup, or a frontend prototype.

You must deliver a complete operational business application integrated with the existing backend, covering every supported feature, workflow, validation rule, permission boundary, and API operation.

## 1. PROJECT SOURCES — READ FIRST

Backend Swagger:

https://temo.runasp.net/swagger/index.html

Live OpenAPI document:

https://temo.runasp.net/swagger/v1/swagger.json

Available project documentation:

- `openapi.json`
- `frontend-handoff.md`
- `frontend-handoff.html`
- `ICON.EG-Frontend-API-Guide.pdf`

Before writing code:

1. Inspect the existing repository and identify its frontend framework, dependencies, architecture, routing, and styling conventions.
2. Read `frontend-handoff.md` completely, including all business-module chapters.
3. Parse `openapi.json` completely, including paths, request schemas, response schemas, enums, validation rules, and authorization requirements.
4. Consult the PDF or HTML handoff if additional clarification is needed.
5. Verify the deployed Swagger/OpenAPI when accessible.
6. Treat the provided OpenAPI specification as the baseline API contract; use the handoff for business meaning.
7. If documentation and the live backend disagree, identify and document the difference. Do not silently assume one is correct.
8. Do not invent API endpoints, request properties, roles, database behavior, or unsupported backend capabilities.

**Important:** You already have enough project documentation to begin implementation. Do not stop after analysis or ask for an implementation plan. Proceed with actual code implementation.

## 2. BUSINESS CONTEXT

ICON.EG is a management platform for a mobile-phone retail business.

The system handles:

- Physical phone inventory
- Individual device registration
- Acquisition and seller information
- Customer phone requirements
- Smart product-to-customer matching
- Customer request management
- Phone sales
- Split payments
- Sales history and cancellations
- Independent commissions
- Expense management
- Financial reports and collections
- Employee account management
- Authentication and authorization

**Critical domain rule:** Each inventory item represents ONE physical phone, not a generic SKU with an arbitrary quantity.

A phone's availability and sale status must be respected throughout all frontend workflows.

The frontend must support three distinct experiences:

**Owner:** Full access to the business-management operations supported by the backend.

**Employee:** Access only to authorized inventory, customer requests, and smart matching. No financial information, private acquisition data, or restricted actions.

**Public customer:** Anonymous customer-request submission with safe matching recommendations. No internal business access.

## 3. DESIGN DIRECTION

Build a modern, refined, premium business-management interface.

The design should feel like a professionally built commercial SaaS application, not a generic admin template.

Design goals:

- Minimal
- Elegant
- Clean
- Professional
- High information clarity
- Fast to navigate
- Visually consistent
- Responsive
- Accessible
- Optimized for daily business operations

Use a restrained design system:

- White and soft-neutral backgrounds
- Deep navy or sophisticated charcoal for primary hierarchy
- One consistent accent color, preferably refined blue
- Subtle semantic colors for statuses and alerts
- Soft borders
- Carefully controlled shadows
- Consistent spacing
- Clean typography
- Balanced visual density

Avoid:

- Excessive gradients
- Oversized decorative elements
- Colorful dashboard clutter
- Unnecessary animation
- Giant cards with little information
- Too many competing accent colors
- Inconsistent spacing
- Generic placeholder charts
- Decorative visual elements that reduce usability

### Layout

Create a cohesive application shell with:

- Collapsible sidebar navigation
- Top header
- Breadcrumbs where useful
- Contextual page titles
- Relevant quick actions
- Account menu
- Logout action
- Clear current page navigation
- Responsive mobile navigation

The sidebar must be permission-aware.

Employees must never see Owner-only modules.

For mobile screens, provide useful responsive layouts rather than simply squeezing desktop tables.

### Languages

Implement a localization-ready architecture supporting:

- Arabic with RTL
- English with LTR

Use appropriate typography and natural Egyptian business terminology.

Translate navigation, forms, statuses, validation messages, confirmation dialogs, and notifications.

Persist language preference locally.

Avoid mixed-language layout bugs and broken RTL alignment.

Do not allow localization work to block business-critical functionality.

## 4. FRONTEND ARCHITECTURE

Follow the existing project's framework and technical conventions.

Do not replace the framework unless there is a compelling technical reason.

If starting from an empty frontend, use a maintainable TypeScript architecture with a modern React-based stack.

Recommended technologies when compatible:

- TypeScript
- React
- TanStack Query
- React Hook Form
- Zod
- Tailwind CSS
- Accessible component primitives
- Lucide icons
- A lightweight charting library
- OpenAPI-generated types or a properly typed API layer

Use a feature-based folder structure.

Separate:

- API transport
- Request/response types
- Query and mutation hooks
- Business logic
- Authentication
- Authorization
- Routing
- Shared UI components
- Page components
- Validation
- Formatting utilities
- Localization
- Tests

Never hardcode backend API URLs throughout the application.

Use a configurable environment variable such as:

`VITE_API_BASE_URL=https://temo.runasp.net`

Adapt its name to the existing build system.

Do not include production secrets in frontend environment variables.

## 5. AUTHENTICATION & SESSION MANAGEMENT

Implement username/password authentication using:

`POST /api/auth/login`

Login uses `userName`, NOT email.

The backend currently supports only:

- Owner
- Employee

Do not implement public registration, password recovery, role editing, refresh tokens, or a `/me` endpoint because these are not supported.

The access token expires after approximately 15 minutes.

There is no refresh-token endpoint.

Requirements:

- Proper login form
- Password visibility toggle
- Field validation
- Error display
- Authentication loading states
- Protected routes
- Role-aware navigation
- Automatic handling of expired or revoked sessions
- Redirect to login when authentication is required
- Appropriate access-denied page
- Logout that clears locally held credentials
- No infinite authentication retry loops
- No token logging
- No credentials embedded in code

Handle:

- 400 validation errors
- 401 authentication failures
- 403 insufficient permissions
- Disabled accounts
- Expired sessions
- Locked accounts

Use secure session handling appropriate to the current Bearer-token backend contract.

Avoid persistent token storage where a safer practical client-side approach is available.

JWT claims may be used to determine frontend visibility, but backend authorization remains authoritative.

Implement Owner password changes using:

`POST /api/auth/change-password`

After a successful password change, clear the existing session and require login again.

## 6. COMPLETE MODULE IMPLEMENTATION

Implement every module below as working frontend functionality.

Do not replace any business action with a nonfunctional button.

### MODULE A — Dashboard

Build an elegant operational dashboard.

For Owners, use available backend data to present meaningful information such as:

- Inventory overview
- Available and sold phones
- Customer requests
- Sales summary
- Collections
- Commissions
- Expenses
- Financial performance
- Recent records where supported
- Quick navigation to common business actions

Financial figures must originate from authorized financial APIs.

Do not invent performance metrics or use fabricated numbers.

If a metric cannot be calculated reliably from available backend data, omit it or clearly mark it as unavailable.

For Employees, build a safe operational overview using only authorized data:

- Available inventory
- Customer requests
- Matching functionality
- Relevant authorized quick actions

Never expose financial aggregates, margins, acquisition prices, or restricted information.

### MODULE B — Inventory Management

Endpoints:

- `GET /api/products`
- `GET /api/products/{id}`
- `POST /api/products`
- `PUT /api/products/{id}`
- `DELETE /api/products/{id}`

Implement:

- Inventory listing
- Inventory search and supported filters
- Pagination
- Product details
- Product creation
- Product editing
- Soft-delete action
- Availability status
- Product condition
- Selling price
- Device-specific information
- Owner-only notes
- Contextual product actions
- Product matching navigation

Use all relevant fields from the contract, including brand, model, condition, storage, color, battery health, and selling price where applicable.

Do not assume that inventory items have arbitrary quantities.

Respect lifecycle restrictions: sold or unavailable products must not expose unsupported editing/deletion operations.

Owner can perform authorized management actions.

Employee must see only approved product information.

### MODULE C — Product Acquisition

Endpoints:

- `GET /api/products/{id}/acquisition`
- `PUT /api/products/{id}/acquisition`

Build an Owner-only acquisition-management interface associated with each device.

Implement supported:

- Acquisition seller information
- Acquisition cost
- Acquisition details
- Data validation
- Read and update flows

Use the exact contract fields.

Keep acquisition information separate from the employee-facing product view.

### MODULE D — Customer Requests

Endpoints:

- `POST /api/public/customer-requests`
- `GET /api/customer-requests`
- `GET /api/customer-requests/{id}`
- `PATCH /api/customer-requests/{id}/status`

Build both public and internal experiences.

Public experience:

- Clean phone-requirements form
- Supported brand/model preferences
- Budget and condition preferences
- Contact information
- Validation
- Submission confirmation
- Safe product matches returned by the backend

Internal experience:

- Customer request list
- Status filtering
- Brand/model filtering
- Condition filtering
- Pagination
- Request details
- Customer contact information
- Requested specifications
- Matching results
- Owner-only status updates

Use exact request statuses and allowed transitions.

Never assume a request was fulfilled automatically after a match.

### MODULE E — Smart Matching

Endpoints:

- `GET /api/customer-requests/{id}/matches`
- `GET /api/products/{id}/matching-requests`

Implement both matching directions.

**Customer → Products**

Display the available devices recommended for a customer request.

**Product → Customers**

Display interested active customer requests ranked for a particular available phone.

Build clear interfaces showing the actual matching information returned by the backend.

Where matching scores, reasons, or ranking information are available in the response, present them clearly.

Do not invent a frontend scoring algorithm or modify backend rankings.

Matching is a recommendation workflow only.

It does not automatically:

- Reserve inventory
- Complete a sale
- Fulfill a request
- Change stock availability

### MODULE F — Sales Management

Endpoints:

- `POST /api/sales`
- `GET /api/sales`
- `GET /api/sales/{id}`
- `POST /api/sales/{id}/cancel`

Build a complete Owner-only sales workflow.

Implement:

- Sales listing
- Filters and pagination supported by the API
- Sale creation
- Selection of an available physical phone
- Buyer information
- Selling price
- Split payment allocation
- Payment method selection
- Payment amount validation
- Sale details
- Sale status
- Historical payments
- Sale cancellation
- Refund confirmation
- Cancellation reasons
- Reversal history

Payment methods must be derived from the API's exact enum.

Validate that payment amounts satisfy backend requirements before submission.

Use decimal-safe calculations.

Never invent partial-payment, credit, installments, or debt-management behavior.

Cancellation must require an explicit confirmation dialog.

Do not treat backend cancellation records as proof that an external money transfer was executed.

Handle 409 conflicts, including inventory changes during a sales workflow.

### MODULE G — Commissions

Endpoints:

- `POST /api/commissions`
- `GET /api/commissions`
- `GET /api/commissions/{id}`
- `POST /api/commissions/{id}/cancel`

Implement independent commission management.

Important: Commissions are independent transactions, not automatically connected to inventory or sales.

Features:

- Commission list
- Status and date filtering
- Commission creation
- Device description
- Person information
- Payment allocations
- Commission details
- Original payments
- Cancellation
- Confirmed refund
- Recorded reversals

Validate payment totals exactly.

Respect the supported active/cancelled lifecycle.

Do not create an artificial sales relationship.

### MODULE H — Expenses

Endpoints:

- `POST /api/expenses`
- `GET /api/expenses`
- `GET /api/expenses/{id}`
- `POST /api/expenses/{id}/cancel`

Implement complete manual expense tracking.

Features:

- Expense listing
- Supported filters
- Spending date
- Payment method
- Amount
- Description/details from the API
- Expense creation
- Expense details
- Status
- Cancellation/correction
- Reversal details

Respect the API's single-payment-method expense behavior.

Do not invent an expense editing endpoint.

Cancellation should preserve the audit/history model returned by the backend.

### MODULE I — Financial Reports

Endpoints:

- `GET /api/financials/overview`
- `GET /api/financials/daily`
- `GET /api/financials/monthly`
- `GET /api/financials/daily-collections`
- `GET /api/financials/collections-breakdown`
- `GET /api/financials/transactions`
- `GET /api/financials/expenses-breakdown`

Build a comprehensive Owner-only financial reporting experience.

Use separate pages or a carefully organized tab interface for:

- Financial overview
- Daily performance
- Monthly performance
- Daily collections
- Collections breakdown
- Financial transactions
- Expenses breakdown

Provide:

- Date filters
- Month selection
- Financial summary cards
- Relevant trends and charts
- Detailed tables
- Payment-method breakdowns
- Clear financial direction
- Refund/correction visibility
- Pagination where supported
- Accurate currency formatting

Use actual API responses.

Do not fabricate financial calculations.

Respect the distinction between gross amounts, net amounts, expenses, refunds, and correction events.

Financial report dates must follow the business's Africa/Cairo timezone conventions.

Do not invent account balances, bank reconciliation, cash drawers, or unsupported financial modules.

### MODULE J — Employee Management

Endpoints:

- `POST /api/employees`
- `GET /api/employees`
- `PATCH /api/employees/{id}/status`

Build Owner-only employee administration.

Features:

- Employee listing
- Create employee
- Username and password fields
- Account enabled/disabled status
- Enable/disable actions
- Status confirmation
- Creation validation
- Appropriate feedback

The backend creates Employee accounts only.

Do not implement arbitrary role assignment.

Do not implement employee password editing, deletion, or username changes without actual endpoints.

### MODULE K — Account Settings

Implement the settings actually supported by the backend and frontend.

Include:

- Language preference
- Relevant display preferences
- Logout
- Owner password change

Do not invent profile editing, email editing, or account management endpoints.

## 7. API COVERAGE — NON-NEGOTIABLE

The provided OpenAPI specification currently contains **37 operations**.

Every operation must be reviewed and mapped to a frontend user flow.

Create a file:

`docs/FRONTEND_API_COVERAGE.md`

It must include:

| Method | Endpoint | Role | UI Page | User Action | API Integration | Tested |
|---|---|---|---|---|---|---|

Populate it using the actual OpenAPI specification.

No documented operation may be silently ignored.

For each endpoint:

1. Identify its business purpose.
2. Identify its allowed roles.
3. Identify request parameters.
4. Identify required fields.
5. Identify optional fields.
6. Identify enum values.
7. Identify response shape.
8. Identify validation/error cases.
9. Identify which UI action uses it.
10. Implement the real integration.
11. Add relevant tests.
12. Update its coverage status.

If a feature is genuinely unsupported by the backend, document that limitation rather than simulating it.

## 8. BUSINESS RULES AND DATA INTEGRITY

The frontend must preserve backend business semantics.

Important rules:

- One inventory record = one physical phone.
- Only authorized users can perform write operations.
- Employee-visible responses must remain privacy-safe.
- Financial modules are Owner-only.
- Matching does not create sales or reservations.
- Sales require supported payment allocations.
- Commissions have independent payment histories.
- Expenses follow their documented payment model.
- Cancellation records are not external refund transfers.
- Never blindly retry financial mutations.
- Server-generated financial totals are authoritative.
- Do not generate fake balances.
- Do not infer unsupported lifecycle transitions.

Use the exact supported enum values, including:

- PaymentMethod
- ProductCondition
- ProductStatus
- CustomerRequestStatus
- SaleStatus
- CommissionStatus
- ExpenseStatus
- CollectionSourceType
- TransactionType

Use the actual values defined in OpenAPI.

Never substitute numeric enum values or invent new statuses.

## 9. TABLES AND FORMS

Build reusable professional data-management components.

All appropriate tables should support the relevant combination of:

- Loading state
- Empty state
- Error state
- Search where supported
- Filters
- Pagination
- Sort controls only where supported or correctly implemented client-side
- Row actions
- Responsive layouts
- Clear status indicators
- Proper date/currency formatting

All forms must support:

- Field-level validation
- Required fields
- Contract-defined limits
- Clear error messages
- Disabled submit during submission
- Loading indicators
- Success feedback
- Prevention of accidental duplicate submissions
- Proper server validation display
- Appropriate confirmation for destructive actions

Do not invent server-side sorting or filtering parameters.

If implementing client-side sorting, clearly preserve pagination semantics and avoid implying that one loaded page represents the entire dataset.

## 10. API ERROR HANDLING

Build a centralized typed API client.

Correctly handle:

- 400 Bad Request
- 401 Unauthorized
- 403 Forbidden
- 404 Not Found
- 409 Conflict
- 429 Too Many Requests
- 500 Internal Server Error
- Network failures
- Request timeouts
- Validation problem responses

Map backend validation errors to the correct form fields when possible.

Never display raw stack traces to ordinary users.

For uncertain mutation results, especially sales, payments, and cancellations, do not retry automatically.

Refresh or reconcile server state before allowing another attempt.

## 11. SECURITY

Security is a core acceptance requirement.

Implement:

- Route protection
- Role-aware navigation
- Permission-aware actions
- Secure handling of Bearer tokens
- No hardcoded secrets
- No password logging
- No sensitive token logging
- No financial information in Employee components
- No hidden sensitive data embedded in client-rendered page props
- No mock authentication in production
- No unauthorized API calls
- Safe error handling

Do not assume hiding a button is sufficient for security.

Backend authorization is authoritative.

Do not modify authentication or backend security behavior without explicit authorization.

## 12. PERFORMANCE AND UX

Optimize the frontend for actual business use.

Requirements:

- Fast navigation
- Appropriate code splitting
- Efficient data fetching
- Controlled query caching
- Pagination
- Avoidance of redundant requests
- Proper query invalidation
- No unnecessary full-page reloads
- Stable loading states
- Responsive forms
- Accessible keyboard interactions
- Reduced-motion compatibility
- Accessible contrast
- Clear focus states

Prioritize workflow efficiency over visual decoration.

Most common tasks should require as few interactions as reasonably possible without bypassing necessary validation or confirmation.

## 13. TESTING AND VERIFICATION

Create meaningful tests covering:

- Login
- Authentication expiry
- Owner/Employee navigation
- Permission restrictions
- Inventory management
- Acquisition workflow
- Customer requests
- Both matching directions
- Sales creation
- Split payment validation
- Sale cancellation
- Commission lifecycle
- Expense lifecycle
- Financial reporting
- Employee management
- API errors
- RTL/LTR behavior

Use mocks or controlled test fixtures for automated tests when needed, but never confuse mocked success with verified live-backend integration.

Run the available:

- Type checks
- Lint checks
- Unit tests
- Integration tests
- Production build
- Browser-based end-to-end tests where the environment supports them

Fix discovered failures.

Do not claim an endpoint or workflow was live-tested unless the test actually executed against the backend.

Do not perform destructive production operations merely to demonstrate successful integration.

## 14. IMPLEMENTATION PROCESS

Follow this execution sequence.

**Phase 1 — Repository and API audit**

Inspect repository structure, existing implementation, documents, schemas, and API contracts.

Create the coverage matrix and determine what is already implemented versus missing.

**Phase 2 — Foundation**

Implement the design system, layouts, routing, localization, API client, authentication, reusable controls, and error handling.

**Phase 3 — Core workflows**

Implement Inventory, Acquisition, Customer Requests, Smart Matching, and Sales.

**Phase 4 — Financial operations**

Implement Commissions, Expenses, and all Financial Reports.

**Phase 5 — Administration**

Implement Employee Management and supported Account Settings.

**Phase 6 — Dashboard**

Connect operational dashboards to completed data modules and real, authorized backend information.

**Phase 7 — UI refinement**

Audit every screen for visual consistency, spacing, typography, responsive behavior, accessibility, and localization.

**Phase 8 — Verification**

Run tests, build the application, review endpoint coverage, fix defects, and document remaining verified limitations.

These phases guide implementation order. They are not permission to stop after phase 1 or phase 2.

Continue implementing as much of the complete application as possible within the available execution context.

## 15. EXISTING CODE PROTECTION

This is extremely important.

Before changing existing files:

- Inspect current implementation.
- Preserve working business logic.
- Preserve existing useful components.
- Preserve manual UI improvements.
- Avoid unnecessary rewrites.
- Do not replace completed pages with generic generated templates.
- Do not revert unrelated changes.
- Do not overwrite user modifications simply because a new design pattern is introduced.
- Do not remove working functionality to simplify a screen.

Maintain visual consistency while preserving correctness.

Never modify backend contracts merely to make frontend implementation easier.

**Do not commit or push any changes. Leave all changes local and uncommitted unless explicitly authorized.**

## 16. ACCEPTANCE CRITERIA

The application is considered complete only when:

1. All 37 documented API operations are accounted for.
2. All supported business modules have functional interfaces.
3. Real API integration is implemented.
4. Owner and Employee permissions are correct.
5. Public customer submission works according to the contract.
6. All create/update/status/cancellation workflows supported by the backend are implemented.
7. Financial figures use actual backend data.
8. No fake endpoints or invented features exist.
9. Forms follow validation contracts.
10. Tables, filters, pagination, and detail screens are complete where supported.
11. RTL and LTR layouts work properly.
12. The application is responsive.
13. No critical TypeScript or build failures remain.
14. The UI follows one coherent, professional design system.
15. Important functionality has meaningful test coverage.
16. The coverage matrix accurately reflects implementation and verification status.
17. No unrelated code or manual improvements have been lost.

## 17. REQUIRED FINAL DELIVERABLES

At the end, provide:

- Implemented frontend source code
- Reusable design system
- Complete application navigation
- Integrated API services
- Role-aware routing
- All supported business pages
- Working forms and workflows
- Responsive Arabic/English interfaces
- Test coverage
- Environment configuration example
- `docs/FRONTEND_API_COVERAGE.md`
- `docs/FRONTEND_IMPLEMENTATION_REPORT.md`
- `docs/FRONTEND_TEST_RESULTS.md`

In the implementation report, clearly distinguish:

- Completed and verified
- Implemented but not live-tested
- Partially implemented
- Blocked by backend/environment
- Unsupported by the current API

Do not use vague statements such as "fully complete" if there are untested or unfinished items.

## FINAL INSTRUCTION

I want the actual complete ICON.EG business application, not a beautiful skeleton.

Do not stop at the dashboard.

Do not use dummy business data in the production application.

Do not leave placeholder buttons.

Do not silently skip endpoints.

Do not invent backend features.

Do not sacrifice functionality for design.

Use the provided OpenAPI specification and frontend handoff as the source of truth for the implementation.

**Build an elegant, complete, secure, reliable, bilingual, production-grade frontend that covers the entire supported ICON.EG business workflow.**

Begin by inspecting the repository and documentation, then proceed directly to implementation.
