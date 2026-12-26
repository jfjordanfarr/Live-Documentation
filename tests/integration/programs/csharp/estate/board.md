# Payments estate

## Metadata
- Layer: 3

## Authored
### Purpose
The consumer payment path from the portal to the ledger, as the business asks about it: a cloud portal and gateway, an on-prem hub and service, SQL Server, and the Oracle database behind it.

### Notes
Written by hand as the first board. The integration tests generate the docs over a copy of this fixture, join this board to them, and check that every remote hand-verified edge appears as a wire between two things here. Nothing in this file is a scan.

## Declared

### Things

#### `CLOUD`
- Kind: cloud
- Holds: `portal`, `gateway`
- Links: [Cloud operations](https://example.com/wiki/cloud-ops)

#### `ON-PREM`
- Kind: on-prem
- Holds: `hub`, `payments`, `sqlserver`, `oracle`
- Links: [On-prem operations](https://example.com/wiki/on-prem-ops)

#### `portal`
- Kind: web
- About: The page where somebody pays.
- From: `Portal`
- Links: [Repository (main)](https://example.com/estate/portal), [Portal runbook](https://example.com/wiki/portal-runbook)

#### `gateway`
- Kind: web
- About: Lets the portal in, and says which business and which environment a payment belongs to.
- From: `Gateway`
- Links: [Repository (main)](https://example.com/estate/gateway), [Payments API docs](https://example.com/wiki/payments-api)

#### `contracts`
- Kind: library
- About: The words the systems share. Nothing runs here.
- From: `Contracts`

#### `hub`
- Kind: service
- About: Picks the right payment service, and does no payment work itself.
- From: `Hub`

#### `payments`
- Kind: service
- About: Posts payments, and nothing else.
- From: `PaymentService`

#### `sqlserver`
- Kind: database
- About: Where payments are written down.
- From: `Database/SqlServer`
- Links: [Schema repository](https://example.com/estate/sqlserver), [DBA runbook](https://example.com/wiki/sqlserver-ops)

#### `oracle`
- Kind: database
- About: The account of record.
- From: `Database/Oracle`
- Serves: `CENTRAL.ACCOUNT` (table)
- Links: [Ledger documentation](https://example.com/wiki/central-account-ledger)

### Connections
- `CLOUD` to `ON-PREM` over `IPsec tunnel`

## Layout
- `portal` at 1, 1
- `gateway` at 4, 1
- `contracts` at 7, 4
- `hub` at 10, 1
- `payments` at 13, 1
- `sqlserver` at 16, 1
- `oracle` at 19, 1

## Stories

### A payment, there and back

1. `portal`: Somebody types an account and an amount, and presses Pay.
2. `Portal/Scripts/portal.js`: The page keeps to its own site. It hands the two values to the portal's own server.
3. `Portal/Services/GatewayClient.cs`: The portal does not decide anything. It passes them on.
4. `portal` to `gateway.POST api/payments`: They leave as one web request.
5. `Gateway/Controllers/PaymentsController.cs#Post`: Here the gateway adds which business and which environment this is. The browser is never asked.
6. `gateway` to `hub`: Through the tunnel, from the cloud to our own machines.
7. `hub`: The hub does no payment work. It reads those two words and picks a payment service.
8. `hub` to `payments`: For production that is this one, on port 8732.
9. `PaymentService/Data/PaymentsContext.cs#PostPayment`: One call to the database does all the work.
10. `sqlserver.dbo.usp_PostPayment`: The payment is written down.
11. `sqlserver` to `oracle`: And before it answers, it asks Oracle for the balance. That is the account of record.

#### On the way back

12. `Contracts/PaymentResult.cs`: The answer travels home in this one shape, back through every system it came by.
13. `Portal/Scripts/portal.js`: The page reads it, and writes it under the form.
