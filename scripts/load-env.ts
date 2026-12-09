// Loads .env.local (pulled with `vercel env pull`) before the env module validates. Import this first.
try {
  process.loadEnvFile('.env.local')
} catch {
  // No .env.local: rely on variables already in the shell.
}
