import fs from 'node:fs'

const spec = JSON.parse(fs.readFileSync(new URL('../docs/openapi.json', import.meta.url)))
const operations = Object.entries(spec.paths).flatMap(([path, methods]) => Object.keys(methods).map(method => `${method.toUpperCase()} ${path}`))
const coverage = fs.readFileSync(new URL('../docs/FRONTEND_API_COVERAGE.md', import.meta.url), 'utf8')
// Modules now live in focused presentation files rather than one monolithic App.
const source = fs.readdirSync(new URL('../src/', import.meta.url))
  .filter(name => /\.(ts|tsx)$/.test(name))
  .map(name => fs.readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')).join('\n')
const missingCoverage = operations.filter(operation => !coverage.includes(operation.split(' ')[1]))
const requiredModules = ['/api/products', '/api/customer-requests', '/api/sales', '/api/commissions', '/api/expenses', '/api/financials', '/api/employees']
const missingModules = requiredModules.filter(path => !source.includes(path))
console.log(JSON.stringify({ operations: operations.length, missingCoverage, missingModules }, null, 2))
if (operations.length !== 67 || missingCoverage.length || missingModules.length) process.exitCode = 1
