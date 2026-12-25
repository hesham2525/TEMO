# ICON.EG UI/UX redesign

Implemented locally on 2026-11-10 following `UI_UX_REDESIGN_PROMPT.md`. The baseline inventory and findings are in `UI_UX_REDESIGN_AUDIT.md`. No backend changes, commits, pushes, or deployment.

## Reviewed and redesigned surfaces

The application keeps its existing state-based navigation at `/` and the public customer entry point `/?public=1`.

- Login: branded split layout, username/password fields, password visibility, localized errors, clear loading state, and existing development-only preview.
- Shared shell: permission-aware navigation groups, breadcrumbs, profile/settings shortcut, language switch, logout, mobile drawer, keyboard focus and skip link.
- Dashboard: real inventory/request counts and API financial totals, operational lists, shortcuts, unavailable/loading/error states. Employee dashboards do not fetch Owner finance data. Unknown values display a dash rather than a fabricated zero.
- Inventory: device identity columns, condition/status badges, storage/battery/price formatting, brand filtering and pagination. Details group identity, specifications, status/value, and other returned fields. Existing update, seller/acquisition update, and delete controls use organized forms; deletion has an explicit confirmation.
- Customer requests: contact identity, requirements, budget, status and date columns; existing create/details/status actions; both matching directions use structured, readable returned fields.
- Sales: buyer/device/value/date/status table, grouped device and buyer form, separate payment allocations and total review, details including payment/refund history, explicit cancellation/refund confirmation.
- Commissions: independent commission table, contact/value/payment form, details and refund confirmation.
- Expenses: expense table, date and single-payment form, details and correction confirmation.
- Finance: all seven existing tabs redesigned: overview, daily performance, monthly performance, daily collections, collections breakdown, transactions, expenses breakdown. Date, month and date-range inputs use the actual endpoint contracts. Server financial totals and payment method breakdowns remain authoritative. Expense events retain their transaction type so corrections are distinguishable from outflows.
- Employees: account table, status badges, create form, account-status confirmation. Row details use the returned employee row because there is no employee detail endpoint.
- Settings: language preference and Owner password-change form. Employee settings do not expose Owner-only password actions.
- Public request: distinct branded, mobile-first contact/preferences form and submission confirmation without internal navigation.

All discovered baseline page families have been reviewed and received the new presentation system. This does not claim completion of business features missing from the baseline.

## Design system and source structure

| File | Responsibility |
| --- | --- |
| `src/design-system.css` | Color, typography, spacing, radius, border, shadow and motion tokens; shell, tables, forms, feedback, dialogs, login/public and responsive layouts |
| `src/ui.tsx` | SVG icons, badges, accessible fields, password control, condition selector, dialogs with focus containment/restoration, details, feedback and empty states |
| `src/data.ts` | Bilingual navigation/module copy, endpoint mappings, report definitions and query construction |
| `src/App.tsx` | Authenticated shell, permission-aware navigation and session flow |
| `src/auth.tsx` | Login presentation and existing local developer preview |
| `src/pages.tsx` | Dashboard, semantic module tables, filters, pagination and all report presentations |
| `src/forms.tsx` | Existing create/edit/status/cancel/delete, settings and public request workflows |
| `src/api.ts` | Existing API transport/proxy integration, structured validation feedback and session error handling |

Legacy CSS files remain on disk but are no longer imported by the application. The active design is defined in one token-based stylesheet. Arabic uses Cairo and English uses Manrope with system fallbacks. Layout uses logical CSS properties. Breakpoints cover 1100, 760 and 480px, with horizontally scrollable dense tables rather than page overflow. Motion respects reduced-motion preference.

## Functional corrections encountered during presentation work

- Separated the actual sale amount from payment input names. The previous duplicate input name and comparison against a nonexistent sale `amount` blocked valid split allocations. Validation now compares exact decimal cents to `actualSalePrice` or commission `amount`, preserving the backend's full-payment rule.
- Cancellation sends the relevant contract confirmation (`refundConfirmed` for sales/commissions; `reversalConfirmed` for expenses), instead of both unsupported members.
- Financial queries use the documented date/date-range/year/month parameters rather than the generic text filter. Overview no longer receives unrelated pagination parameters.
- Cairo business dates replace UTC slicing for default report dates. Timestamp formatting retains the recorded time, displayed in Cairo.
- Login requires a nonempty `accessToken`. An anonymous login 401 remains on the form with readable feedback rather than reloading and hiding the error.
- Error states are distinct from empty lists. Field hints are associated with controls using `aria-describedby`, separately from the accessible label.
- Owner-only inventory creation is no longer offered to Employee accounts, which could not execute it under the backend contract.

## Verification

- TypeScript and production build: passed via `npm run build`.
- Lint: passed via `npm run lint`.
- Existing contract/coverage checks: passed via `npm run test:coverage`; all 37 documented operations retained in the coverage matrix. These are static checks, not live integration tests.
- Browser: 133 checks passed, zero failures, using Chrome with Playwright, the rendered app and synthetic API fixtures isolated to `scripts/verify-redesign.mjs`. Checks cover Arabic/English, desktop/mobile, all navigation pages and finance tabs, creation dialogs, record details, matching routes, exact-cent sale allocation, refund confirmation/payload, login failure/success, public submission, Employee permissions, error/retry/empty states and page overflow. Small-phone/tablet checks cover 320, 768 and 1024px; desktop/mobile checks use 1440 and 390px. Financial summary tabs are checked for their four KPI cards after loading, not just the tab heading.
- Screenshots and machine-readable results: `/tmp/icon-redesign-review/`. Screenshots contain synthetic review data, not customer/account data.

The browser script accepts `PLAYWRIGHT_MODULE`, `CHROME_PATH`, `REVIEW_BASE_URL`, and `REVIEW_ARTIFACTS` so it can use an existing local browser installation without adding a production dependency. During this review it used the Playwright installation already available in another local project and a Vite server at `http://127.0.0.1:5174`.

## Remaining limits

- Browser checks simulate backend responses. No live authenticated writes, sales, cancellations, employee changes or password changes were made against the hosted API. A full live integration review is still a separate activity.
- Existing missing workflows remain outside this redesign: an available-device picker for sale creation, additional request-preference inputs, matching pagination, acquisition read view, and public matching recommendations. Existing device-ID input and public submission/confirmation behavior remain available.
- No trend charts are fabricated: the existing summary responses have totals, not a time series. Financial breakdowns present returned amounts directly.
- Owner/Employee policy and business validation remain enforced by the backend. Production still requires the host to allow the deployed frontend origin or provide an equivalent reverse proxy.
