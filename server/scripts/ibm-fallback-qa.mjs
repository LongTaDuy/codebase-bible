/**
 * Verifies IBM Bob requested without credentials falls back to demo gracefully.
 */
process.env.LLM_PROVIDER = 'ibm';
process.env.IBM_BOB_API_URL = '';
process.env.IBM_BOB_API_KEY = '';

await import('../src/config/env.js');
const { resolveProviderStatus } = await import('../src/llm/provider.js');

const status = resolveProviderStatus();

if (status.requested !== 'ibm') {
  console.error('FAIL: expected requested ibm, got', status.requested);
  process.exit(1);
}
if (status.active !== 'demo') {
  console.error('FAIL: expected active demo, got', status.active);
  process.exit(1);
}
if (!status.demoMode) {
  console.error('FAIL: expected demoMode true');
  process.exit(1);
}
if (!status.fallbackReason?.toLowerCase().includes('ibm')) {
  console.error('FAIL: expected IBM fallback reason, got', status.fallbackReason);
  process.exit(1);
}

console.log('PASS: IBM Bob missing credentials → demo fallback');
console.log('  fallbackReason:', status.fallbackReason);
