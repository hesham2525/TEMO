# ICON.EG presentation audit

## Baseline and scope

Reviewed `src/App.tsx`, all imported styles, API transport, Vite configuration, the redesign prompt, handoff business/authorization chapters, OpenAPI schemas and operations, API coverage, and PDF overview. Existing navigation is state-based at `/`; the customer form is `/?public=1`. Preserve these entry points and all existing operations. No backend changes, commits or pushes.

## Complete existing screen inventory

| Surface | Existing behavior to preserve | Presentation work |
| --- | --- | --- |
| Login `/` | Username/password, password visibility, language, development-only demo roles | Branded split layout, clear feedback |
| Application shell | Permission-filtered navigation, profile, language, logout | Grouped SVG navigation, breadcrumbs, responsive drawer |
| Dashboard | Overview request, metrics, quick navigation | Real returned metrics, clear missing/error states, operational shortcuts |
| Inventory | Brand filter, pagination, create, details, matching | Explicit device columns, badges, grouped detail view |
| Inventory management | Product update, acquisition seller update, delete | Labeled grouped forms and explicit destructive confirmation |
| Customer requests | Brand filter, pagination, create, details, status, matching | Customer/requirements hierarchy and contextual actions |
| Matching, both directions | Existing saved-request/product matching calls | Readable response groups using actual response fields |
| Sales | Status filter, pagination, create, details, cancellation | Transaction table and grouped buyer/device/payment form |
| Commissions | Status filter, pagination, create, details, cancellation | Independent transaction presentation and split payments |
| Expenses | Status filter, pagination, create, details, cancellation | Expense table and single-payment form |
| Financial overview | Required start/end date range | Server KPIs, payment method breakdown |
| Daily financial report | Date query | Business-date input and server KPIs |
| Monthly financial report | Year/month queries | Month input and server KPIs |
| Daily collections | Date query | Separate server payment-method totals |
| Collections breakdown | Range and pagination | Financial table with method amounts |
| Transactions | Range and pagination | Event type, amount, payment method, date |
| Expenses breakdown | Range and pagination | Outflows/corrections as returned by API |
| Employees | List, create, enable/disable, row information | Account table and safe status confirmation |
| Settings | Language; Owner password change and session reset | Two structured preference/security panels |
| Public request `/?public=1` | Customer contact/preferences submission, success | Mobile-first branded form and confirmation |

## Findings

- Styling is fragmented across 17 small CSS files; some visible Arabic strings are inserted with CSS `content`, overriding English labels.
- A generic table shows the first six object keys and serializes nested objects as JSON; dates, UUIDs, money and statuses have no semantic presentation.
- Mobile navigation shrinks labels to zero instead of offering readable navigation.
- Modals have no focus containment or keyboard close behavior; forms lack consistent grouping and feedback.
- List fetch failures are displayed as empty data; unknown dashboard values become fabricated zeroes.
- The dashboard requests Owner finance data for Employee accounts; this must be gated while preserving permitted operations.
- Financial views use a generic search field for incompatible date/year/range contracts. Replace with typed date/month/range controls backed by the documented queries.
- Preserve the Vite proxy and existing authentication transport. Business operations stay API-backed.
- Existing limitations: no device picker, trend-series endpoint, refresh tokens, or account-role editing. Do not add these as part of presentation work.

## Design direction

White sidebar and content surfaces, pale neutral canvas, charcoal hierarchy, refined blue accents, compact tables with meaningful columns, grouped details, reusable accessible dialogs, purpose-specific feedback, Cairo Arabic and Manrope English, logical spacing and mobile drawer navigation. No invented activity, financial trends or matching logic.
