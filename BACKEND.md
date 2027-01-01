# Dealership desk and deployment

## Local setup

Install dependencies and run the Next.js app as described in README. Copy `.env.example` to `.env.local` if needed. Generate an administrator password with `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`, paste it into `ADMIN_PASSWORD`, and restart the server. Use `ADMIN_USER` (default `admin`) at [/admin](/admin). A missing password or one shorter than 16 characters disables sign-in. Keep credentials out of git and frontend variables.

Local previews without `DATABASE_URL` use PGlite under `.data/showroom`. This is an embedded PostgreSQL database with a single owning process. First access initializes the database and can take several seconds on Windows. Stop the previous server before reusing its directory. For a fresh test database set `PGLITE_DATA_DIR` to a new path, or use `memory://` for a disposable single-process session. Do not use embedded storage on an ephemeral host or across workers.

## Operations

* The public inventory reads published records. Uncheck **Publish in showroom** to archive a vehicle without breaking enquiry history. Keep `thar-roxx` published to show the 3D homepage. All prices in this edition are marked as examples. The first variant is the default and the lowest price is used for starting prices.
* The first exterior photo becomes the cover. Use only approved public images. Uploads are stored immediately as WebP in PostgreSQL. Files are public by ID and cacheable even before the model is published. Removing an association keeps the original database image for older links. Review unused images during maintenance. Uploads accept still JPEG, PNG and WebP up to 8 MiB and 24 megapixels.
* A booking is a requested appointment in Nepal time. Staff confirm with the customer, coordinate availability and update its status or schedule in **Test drives**. The app does not send messages or reserve time slots automatically. Use **Enquiries** for all request types. CSV export includes matching records across pages and private notes. Store exports securely.
* The desk has a single administrator account. Signing out invalidates the current opaque session in PostgreSQL. Sessions expire after eight hours. Changing the account credentials and restarting all instances invalidates access with prior credentials. For a larger team, put the desk behind a private identity gateway with individual user accounts and MFA.
* If an update conflicts with another editor, reload and review the latest record before saving.

## Hosted PostgreSQL

1. Set a private `DATABASE_URL` with verified TLS and the desired schema search path. Use a Node.js runtime with Sharp support, HTTPS, a secret store and durable PostgreSQL. Supply `PUBLIC_ORIGIN` as your canonical HTTPS origin without trailing slash. Configure your reverse proxy to preserve the host. Only configure `CLIENT_IP_HEADER` if the trusted edge sets a single client IP and overwrites inbound copies. Otherwise rate limits share one bucket across visitors. Apply endpoint and request-size limits at the edge.
2. By default startup creates tables using `migrations/001_dealership.sql` under a migration lock. For production apply the file with the database owner, e.g. `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/001_dealership.sql`, then set `AUTO_MIGRATE=false`. Give the runtime role only the necessary table and sequence privileges. Keep all tables private and out of public REST schemas. Restrict access to customer data and establish backup, retention and deletion procedures.
3. The initial catalogue is inserted by slug, preserving previous edits. Set `SEED_INVENTORY=false` to skip demo records. Verify eligibility, specifications, illustrations, pricing, staff workflow and contact details before public use. Rebuild the client after changing any `NEXT_PUBLIC_*` settings. Keep the migrations folder and public assets in the deployment.
4. Deploy with `npm run build` then `npm run start`. Test sign-in, uploads, booking receipt and a CSV download with an isolated staging database first.

## Checks

Against a seeded, disposable preview running on `http://127.0.0.1:3000` with matching credentials, run `node --env-file=.env.local lib/server/test-api.mjs`. Add `--write` to create one synthetic booking, close it, verify CSV escaping, upload a small sample image and re-save the first inventory item unchanged. This increments its revision. Never run write tests on a live database.

Consult [PGlite storage options](https://pglite.dev/docs/filesystems), [Next.js route handlers](https://nextjs.org/docs/app/api-reference/file-conventions/route) and the [OWASP session guide](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) when extending the server.
