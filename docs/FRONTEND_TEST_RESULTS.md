# Frontend Test Results

| Check | Result | Notes |
|---|---|---|
| TypeScript | Passed | `npm run build` runs `tsc -b` successfully |
| Production build | Passed | Vite production bundle generated |
| API/contract smoke check | Passed | `npm run test:coverage` confirms 37 operations, required modules, enums, and critical request schemas |
| Lint | Not run | No lint script was supplied in the starter project |
| Unit tests | Not run | Test runner is not installed |
| Live API integration | Not run | Requires authenticated backend access |
| Backend Swagger reachability | Blocked | DNS resolution for `temo.runasp.net` is unavailable in this environment (`curl: Could not resolve host`) |
| Browser E2E | Not run | Browser test runner is not installed |
| Local preview smoke | Passed | Vite preview returned HTTP 200 for `/`, `/?public=1`, and the generated JavaScript asset |

The build result verifies compilation and bundling only; it does not claim live API or mutation verification.
