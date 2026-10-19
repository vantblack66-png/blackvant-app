// Jalankan SQL pada projek Supabase melalui Management API.
// Penggunaan: node supabase/tools/sql.mjs "select 1" [--file path.sql]
// Token dibaca dari env SUPABASE_ACCESS_TOKEN (jangan hardcode).

const REF = process.env.SUPABASE_PROJECT_REF ?? 'vsywpsnhxiqomtpywvtr';
const TOKEN = process.env.SUPABASE_ACCESS_TOKEN;

if (!TOKEN) {
  console.error('SUPABASE_ACCESS_TOKEN tiada dalam env.');
  process.exit(1);
}

const arg = process.argv[2];
if (!arg) {
  console.error('Guna: node supabase/tools/sql.mjs "<sql>"');
  process.exit(1);
}

const query = arg === '--file' ? (await import('node:fs')).readFileSync(process.argv[3], 'utf8') : arg;

const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${TOKEN}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ query }),
});

const text = await res.text();
if (!res.ok) {
  console.error(`HTTP ${res.status}`);
  console.error(text.slice(0, 2000));
  process.exit(1);
}

try {
  const data = JSON.parse(text);
  console.log(JSON.stringify(data, null, 2));
} catch {
  console.log(text);
}
