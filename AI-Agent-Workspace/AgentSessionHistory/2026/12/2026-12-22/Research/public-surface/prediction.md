# Predicted before scanning

_December 22, 2026. Written from the owner's messages and the adapter documents, before the scanner ran on [these eleven files](billing/). Not edited afterwards; the [comparison](README.md) says what was wrong._

**Offered to other files**

| File | Rows I expect | Expected absent |
| --- | --- | --- |
| `Invoice.cs` | `Invoice` (with its summary), `Number` (with its summary), `Total`, `BillTo`, `Lines`, `Seal` | `_checksum`, `Compute`: private, nobody outside can reach them |
| `InvoiceLine.cs` | `InvoiceLine`, `Description`, `Amount` | |
| `Address.cs` | `Address`, `Street`, `City` | |
| `InvoiceService.cs` | `InvoiceService`, its constructor, `Save` | `_config`, `Log` |
| `InvoicesController.cs` | the class, its constructor, `Create` carrying the opening `POST /api/invoices` | `_service` |
| `appsettings.json` | eight key paths, among them `Billing:Currency` and `Billing:Regions` | every value, the password above all |
| `dbo.Invoices.sql` | the table | its columns |
| `dbo.usp_SaveInvoice.sql` | the procedure | |
| `invoice.ts` | `InvoiceLineView`, `InvoiceView`, `sendInvoice` | `endpoint`, `toBody` |
| `page.ts` | nothing | |
| `README.md` | headings `Billing`, `Settings` | |

**Crossings**

1. `InvoicesController.cs` → `InvoiceService.cs` and `Invoice.cs`.
2. `InvoiceService.cs` → `Invoice.cs`; → `appsettings.json`, naming `Billing:Currency` and `ConnectionStrings:Main`; → the stored procedure.
3. `Invoice.cs` → `Address.cs` and `InvoiceLine.cs`.
4. The procedure → the table.
5. `page.ts` → `invoice.ts`, naming `sendInvoice`; `invoice.ts` → the controller's opening, across the network.
6. `README.md` → the service and the settings file.

**Where I expect the surface to stop too early**

- `Total` will not say it is a decimal, nor `Lines` that it is a list of `InvoiceLine`. The file will still have a wire to `InvoiceLine.cs`, but it will start at `Invoice` or the whole file, not at `Lines`.
- `Save` will say it takes and returns `Invoice`.
- `InvoiceView.lines` will be missing altogether: TypeScript fields are not rows.
- Every key of the settings file will look alike, though only two of the eight are read by anything.
