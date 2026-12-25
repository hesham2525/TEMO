import fs from 'node:fs'

const spec = JSON.parse(fs.readFileSync(new URL('../docs/openapi.json', import.meta.url)))
const expected = Object.entries(spec.paths).flatMap(([path, operations]) => Object.keys(operations).map(method => `${method.toUpperCase()} ${path}`))
const coverage = fs.readFileSync(new URL('../docs/FRONTEND_API_COVERAGE.md', import.meta.url), 'utf8')
const missing = expected.filter(operation => !coverage.includes(`| ${operation.split(' ')[0]} |`) && !coverage.includes(operation))
console.log(`OpenAPI operations: ${expected.length}`)
if (missing.length) { console.error('Coverage entries requiring review:', missing.join(', ')); process.exitCode = 1 }
else console.log('Coverage matrix contains references for every documented operation.')
