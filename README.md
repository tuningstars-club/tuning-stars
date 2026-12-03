# Backfire Stars
Node 22+, one dependency (qrcode), SQLite file in DATA_DIR. Run: npm i && node server.js
Env: BASE_URL (public https URL, used in QR codes), SESSION_SECRET (long random), ADMIN_EMAIL (the account that gets /admin; sign up with it first), ADMIN_API_TOKEN (16+ chars, for the batch review API), DATA_DIR (must be a persistent disk), optional KASHIER_MERCHANT_ID, KASHIER_API_KEY, KASHIER_MODE (test|live), optional GEMINI_API_KEY or ANTHROPIC_API_KEY for instant AI scoring.
Batch review: GET /api/review-queue and POST /api/review-scores with header Authorization: Bearer <ADMIN_API_TOKEN>.
Warning: free hosts with ephemeral disks erase the database on restart. Use a persistent disk.
