/** Seeds dummy env vars so modules that import `env` can load under `npm test`. Import this first. */
process.env.DATABASE_URL ??= 'postgres://u:p@localhost/db'
for (const k of ['JWT_SECRET', 'JWT_REFRESH_SECRET']) process.env[k] ??= 'x'.repeat(40)
for (const k of ['BLOB_READ_WRITE_TOKEN', 'RESEND_API_KEY', 'OPENAI_API_KEY', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'MODAL_TOKEN_ID', 'MODAL_TOKEN_SECRET', 'MODAL_CALLBACK_SECRET', 'GOLF_INTELLIGENCE_API_KEY']) process.env[k] ??= 'x'
process.env.APP_URL ??= 'https://t.com'
process.env.RESEND_FROM_EMAIL ??= 'noreply@tracitai.com'
