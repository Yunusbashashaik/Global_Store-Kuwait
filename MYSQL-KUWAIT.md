# Global Store Kuwait deployment

This change applies only to globalstorekw.com. Keep the Kuwait app on its current storage until the database and a durable copy of the original files are ready. With DB_ENGINE unset the application continues using the previous backend before migration. Do not direct the new app to a fresh empty storage folder or rely on a GitHub catalog snapshot.

## Before the first MySQL start

1. Download the current admin catalog backup. Record visible prices, stock, offers and contact settings. Stop writes to the old app during cutover, including incoming complaints.
2. Back up the whole Kuwait data directory consistently while the old app is stopped. Include globalstore.db, any WAL and SHM files, uploads, complaints and JSON snapshots. The admin catalog export alone excludes complaint history. Verify the Node app can read the SQLite database and uploads after deployment. If the old directory is temporary, restore the full copy to persistent storage first.
3. Use a dedicated empty MySQL database named globalstorekw_db with the actual hosting prefix if present. Grant the Kuwait user access to this database, including table creation and read/write access. Keep other stores separate.
4. Use Node 24 or Node 22.13+ with node:sqlite enabled. Build from the repository root with npm ci and npm run build. Start via npm start or app.js. Keep the existing SMTP settings. Do not run server/src/index.js directly after cutover.

## GoDaddy application settings

Set these in the Kuwait Node app environment. Do not commit secrets. The paths below are based on the previous Kuwait app and must point to files actually available to the deployed application.

| Variable | Value |
| --- | --- |
| DB_ENGINE | mysql |
| DB_HOST | MySQL hostname provided for this app |
| DB_PORT | Actual port, usually 3306 |
| DB_NAME | globalstorekw_db including hosting prefix if applicable |
| DB_USER | Kuwait database user |
| DB_PASSWORD | Kuwait database password |
| DB_SSL | true for a host requiring verified TLS |
| DATA_DIR | /local/global-store-kuwait-data or the persistent absolute directory holding the files |
| KUWAIT_SQLITE_PATH | /local/global-store-kuwait-data/globalstore.db or its restored absolute path |
| ADMIN_USERNAME | First administrator username |
| ADMIN_PASSWORD | Unique password of at least 12 characters |

Start one instance for the first cutover. The app creates services, settings, complaints and admin_users and initializes the first admin. It reads the original SQLite file in read-only mode, imports the catalog, settings and tickets in a transaction, and copies available complaint screenshots. Check the logs for missing attachments. A missing or empty source, conflicting destination data or a failed connection stops startup. Resolve the cause before retrying. Do not delete tables or the migration marker. Existing admin credentials are never reset automatically.

## Verify before accepting orders

- Confirm /api/health returns ok=true, dbEngine=mysql and automaticCatalogSync=false.
- Compare /api/services with the current export, including KWD decimal prices, order and stock. Verify images, menu, search and category filters in both languages. Check admin settings, complaint records and attachments.
- Verify an admin change persists after a restart. Remove the first-use ADMIN_PASSWORD and KUWAIT_SQLITE_PATH after successful initialization. Leave DB_ENGINE and the connection settings configured. The database marker prevents reimport even after deliberate service deletions.
- Back up MySQL and persistent storage together. Catalog restore replaces the service list and settings. It does not restore complaints or administrator accounts.
- If cutover fails before any MySQL writes by customers or administrators, restore the previous application revision with its matching pre-cutover directory backup. After new writes, reconcile them before any rollback. Do not run the two stores concurrently against different data.

## Local verification

Run npm run lint, npm run build and npm test. To include database tests, use TEST_MYSQL=1 with DB_NAME=globalstorekw_test and dedicated temporary database credentials. These tests delete rows and must never run against a live database.
