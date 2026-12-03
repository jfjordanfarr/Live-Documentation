The service runs **`dbo.usp_PostPayment`**, and that procedure touches two tables: **`dbo.Payment`** (SQL Server) and **`CENTRAL.ACCOUNT`** (Oracle). I couldn't find out which one it writes to and which it reads from. The map only says the procedure "uses" each table, and it doesn't show the procedure's SQL.

How the files connect, from the service down:

1. **`PaymentService/PaymentService.cs`**: the service class, with `Post` and `Get` methods. It depends on `PaymentsContext`.
2. **`PaymentService/Data/PaymentsContext.cs`**: its `PostPayment` method calls the procedure and returns a `PostPaymentRow`. It also has a `PostPaymentProcedure` member. Other files it uses:
   - `PaymentService/App.config` for the `PaymentsDb` connection
   - `PaymentService/Data/Payment.cs`
   - `PaymentService/Data/PostPaymentRow.cs`
3. **`Database/SqlServer/dbo.usp_PostPayment.sql`**: the stored procedure. The payment service is the only thing that uses it.
4. The tables it uses:
   - **`Database/SqlServer/dbo.Payment.sql`**: the `dbo.Payment` table, in the same SQL Server database.
   - **`Database/Oracle/CENTRAL.ACCOUNT.sql`**: the `CENTRAL.ACCOUNT` table, in the separate Oracle database. On the main map this is the link from sqlserver to oracle. This procedure is the only thing that uses that table.

It's tempting to guess that it writes the `Payment` row and reads `ACCOUNT`, but nothing on the map confirms that. To settle it, open `dbo.usp_PostPayment.sql` in the repository and look for INSERT/UPDATE versus SELECT. All the descriptions in the map are still placeholders ("Pending authored purpose"), so they don't help either.
