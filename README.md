# Salinka Transport ERP

The ERP is being built in phases on Next.js, TypeScript, PostgreSQL, and Prisma. Implemented workflows include the single initial owner, petty cash, drivers, trucks, trailers, supplier and client directories, the spare-parts catalogue, printable local purchase orders, confirmed pending goods receipts, approved FIFO stock-in, and truck-linked spare-part issues.

## Run locally

1. Install PostgreSQL and create an empty database named `salinka_erp`.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection string.
3. Install dependencies with `npm install`.
4. Generate the Prisma client and create the database tables:

   ```sh
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

5. Start the app with `npm run dev`, then open `http://localhost:3000`.

The seed creates Samih as the sole initial owner. If the previous seed created only Salinka, rerunning it renames that owner to Samih while preserving linked records. If other owner records exist, the seed stops and asks for manual resolution instead of deleting owner data. Petty Cash records and trucks are linked to Samih in PostgreSQL.

The local workspace password is `salinka123`. It is stored in the ignored `.env` file, not source code. Change `APP_PASSWORD` and `APP_SESSION_SECRET` before deploying or exposing the app to a network.

Petty Cash records use date, A/C to, description, amount, and signer. Create trip invoices from the Trips register or the Trip invoices page; trip details populate the invoice description, while going/return amounts and taxable status are entered on the invoice. Taxable invoices default to a 16% rate that can be edited; non-taxable invoices have no tax added.

The Bills page lets you choose between recording a received supplier invoice and paying an unpaid bill.

The Reports page has one selector for all reports or a specific register. It shows the selected data on screen and prints the current selection.

## Database backups

Open **Database & backups** from the workspace navigation to export all ERP tables as a versioned JSON backup or restore a previous Salinka backup. Restoring replaces the current database; the restore is transactional, so a failed import leaves existing records unchanged. Keep backup files in a secure location.

Next phases will add individual tyre tracking, trips, invoicing, accounts, reporting, and role-based access. The truck document field labelled “KIA Exp.” is intentionally not configured until its exact document name is confirmed.
