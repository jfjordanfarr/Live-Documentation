The map shows the procedure and the tables it touches, but it doesn't show which tables it writes to and which it reads from.

**Procedure:** `dbo.usp_PostPayment`, in `Database/SqlServer/dbo.usp_PostPayment.sql`.

**Code path in the payment service, as the map shows it:**
- `PaymentService/Data/PaymentsContext.cs` is linked directly to the procedure. It is the data-access code that calls it.
- `PaymentService/PaymentService.cs` is the service's main file. I didn't trace its link to `PaymentsContext.cs`, so I'm assuming it goes through that file.
- `PaymentService/Data/PostPaymentRow.cs` and `PaymentService/Data/Payment.cs` are also in the `Data` folder. I didn't confirm how they connect to the procedure.

**Tables the procedure links to:**
- `Database/SqlServer/dbo.Payment.sql`, the `dbo.Payment` table. The hover text reads "dbo.usp_PostPayment.sql uses dbo.Payment.sql", with 1 reference.
- `Database/Oracle/CENTRAL.ACCOUNT.sql`, the `CENTRAL.ACCOUNT` table. The map links it to the procedure, but I didn't open that link's hover text.

The map only labels these links as "uses". Going by the names, `dbo.Payment` is probably the table written and `CENTRAL.ACCOUNT` the one read, but that is a guess. To confirm it, open the body of `dbo.usp_PostPayment.sql` and look for the INSERT/UPDATE and SELECT statements.

I didn't copy anything to the clipboard.
