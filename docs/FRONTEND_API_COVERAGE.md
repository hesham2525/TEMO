# ICON.EG Frontend API Coverage

Baseline: `docs/openapi.json` (67 operations, refreshed from live Swagger on 2026-12-08). `Implemented` means the route has a centralized request path; workflow forms and mutation controls remain the next implementation slice.

| Method | Endpoint | Role | UI Page | User Action | API Integration | Tested |
|---|---|---|---|---|---|---|
| POST | `/api/auth/login` | Owner/Employee | Login | Sign in | Implemented | Build |
| POST | `/api/auth/change-password` | Owner | Settings | Change password | Planned | Not tested |
| POST/GET | `/api/commissions` | Owner | Commissions | Create/list | List implemented | Not live-tested |
| GET | `/api/commissions/{id}` | Owner | Commission details | View | Planned | Not tested |
| POST | `/api/commissions/{id}/cancel` | Owner | Commission details | Cancel | Planned | Not tested |
| GET | `/api/customer-requests` | Owner/Employee | Requests | List/filter | Implemented | Not live-tested |
| GET | `/api/customer-requests/{id}` | Owner/Employee | Request details | View | Planned | Not tested |
| PATCH | `/api/customer-requests/{id}/status` | Owner | Request details | Update status | Planned | Not tested |
| GET | `/api/customer-requests/{id}/matches` | Owner/Employee | Matching | Request → products | Planned | Not tested |
| POST | `/api/public/customer-requests` | Public | Public request | Submit | Planned | Not tested |
| GET | `/api/products/{id}/matching-requests` | Owner/Employee | Matching | Product → requests | Planned | Not tested |
| POST/GET | `/api/employees` | Owner | Employees | Create/list | List implemented | Not live-tested |
| PATCH | `/api/employees/{id}/status` | Owner | Employees | Enable/disable | Planned | Not tested |
| POST/GET | `/api/expenses` | Owner | Expenses | Create/list | List implemented | Not live-tested |
| GET | `/api/expenses/{id}` | Owner | Expense details | View | Planned | Not tested |
| POST | `/api/expenses/{id}/cancel` | Owner | Expense details | Cancel | Planned | Not tested |
| GET | `/api/financials/overview` | Owner | Dashboard/Financials | Overview | Implemented | Not live-tested |
| GET | `/api/financials/daily` | Owner | Financials | Daily report | Planned | Not tested |
| GET | `/api/financials/monthly` | Owner | Financials | Monthly report | Planned | Not tested |
| GET | `/api/financials/daily-collections` | Owner | Financials | Daily collections | Planned | Not tested |
| GET | `/api/financials/collections-breakdown` | Owner | Financials | Breakdown | Planned | Not tested |
| GET | `/api/financials/transactions` | Owner | Financials | Transactions | Planned | Not tested |
| GET | `/api/financials/expenses-breakdown` | Owner | Financials | Expense breakdown | Planned | Not tested |
| GET/PUT | `/api/products/{id}/acquisition` | Owner | Product acquisition | View/update | Planned | Not tested |
| POST/GET | `/api/products` | Owner/Employee | Inventory | Create/list | List implemented | Not live-tested |
| GET | `/api/products/{id}` | Owner/Employee | Product details | View | Planned | Not tested |
| PUT | `/api/products/{id}` | Owner | Product details | Edit | Planned | Not tested |
| DELETE | `/api/products/{id}` | Owner | Product details | Soft delete | Planned | Not tested |
| POST/GET | `/api/sales` | Owner | Sales | Create/list | List implemented | Not live-tested |
| GET | `/api/sales/{id}` | Owner | Sale details | View | Planned | Not tested |
| POST | `/api/sales/{id}/cancel` | Owner | Sale details | Cancel | Planned | Not tested |
| POST | `/api/sales/{id}/payments` | Owner | Credit (receivable) | Later customer installment | Implemented | Not tested |
| POST | `/api/acquisitions/{id}/payments` | Owner | Credit (payable) | Later supplier installment | Implemented | Not tested |
| GET | `/api/credit` | Owner | Credit | List customer/supplier balances | Implemented | Not tested |
| GET | `/api/credit/{direction}/{id}` | Owner | Credit details | View balance and payments | Implemented | Not tested |
| GET | `/api/money/overview` | Owner | Money | Available cash per account | Implemented | Not tested |
| POST | `/api/money/additions` | Owner | Money | Add funds | Implemented | Not tested |
| GET | `/api/money/additions` | Owner | Money details | List additions | Implemented | Not tested |
| GET | `/api/money/additions/{id}` | Owner | Money details | View addition | Planned | Not tested |
| GET | `/api/payment-transfers` | Owner | Transfers | List transfers | Implemented | Not tested |
| POST | `/api/payment-transfers` | Owner | Transfers | Record transfer | Implemented | Not tested |
| GET | `/api/payment-transfers/{id}` | Owner | Transfer details | View transfer | Planned | Not tested |
| GET | `/api/products/valuation` | Owner | Inventory/Dashboard | Inventory value | Implemented | Not tested |
| POST | `/api/products/{id}/photos` | Owner | Product details | Upload photos | Implemented | Not tested |
| GET | `/api/products/{id}/photos` | Owner | Product details | List photos | Implemented | Not tested |
| PUT | `/api/products/{id}/photos/{photoId}` | Owner | Product details | Set cover photo | Planned | Not tested |
| DELETE | `/api/products/{id}/photos/{photoId}` | Owner | Product details | Delete photo | Implemented | Not tested |
| POST | `/api/product-photos/cleanup` | Owner | Maintenance | Orphan photo cleanup | Planned | Not tested |
| POST | `/api/users/{id}/reset-password` | Owner | Employees | Generate password | Implemented | Not tested |
| POST | `/api/historical-debts` | Owner | Credit | Add historical debt | Implemented | Not tested |
| GET | `/api/historical-debts` | Owner | Credit | List historical debts | Implemented | Not tested |
| GET | `/api/historical-debts/{id}` | Owner | Credit details | View historical debt | Implemented | Not tested |
| PUT | `/api/historical-debts/{id}` | Owner | Credit details | Correct historical debt | Implemented | Not tested |
| POST | `/api/historical-debts/{id}/cancel` | Owner | Credit details | Cancel historical debt | Implemented | Not tested |
| POST | `/api/historical-debts/{id}/payments` | Owner | Credit details | Historical debt payment | Implemented | Not tested |
| PUT | `/api/customer-requests/{id}` | Owner | Requests | Edit request | Implemented | Not tested |
| GET | `/api/price-references` | Owner | Prices | List reference prices | Implemented | Not tested |
| POST | `/api/price-references` | Owner | Prices | Add reference price | Implemented | Not tested |
| GET | `/api/price-references/{id}` | Owner | Price details | View reference price | Planned | Not tested |
| PUT | `/api/price-references/{id}` | Owner | Price details | Edit reference price | Implemented | Not tested |
| DELETE | `/api/price-references/{id}` | Owner | Price details | Delete reference price | Implemented | Not tested |

No endpoint is intentionally hidden from this matrix. Mutation forms must be completed against exact schemas/enums before claiming production completeness.
