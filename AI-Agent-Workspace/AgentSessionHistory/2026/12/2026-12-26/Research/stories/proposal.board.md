# A letter every night

## Metadata
- Layer: 3

## Authored
### Purpose
A proposal, drawn on a copy of the payments board: write a letter to everybody who paid that day. Clear glass is not built yet. Black is there and was never read.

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
- Holds: `hub`, `payments`, `sqlserver`, `oracle`, `scheduler`, `letters`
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

#### `scheduler`
- Kind: service
- About: Starts jobs at set times. Another team runs it.

#### `letters`
- Kind: service
- Proposed
- About: Writes one letter to each account that paid that day.

#### `mail`
- Kind: service
- About: Sends what it is given. Bought, not ours.

### Connections
- `scheduler` to `letters` over `02:00 every night`, proposed
- `letters` to `sqlserver.dbo.Payment` over `read only`, proposed
- `letters` to `mail` over `SMTP`, proposed
- `CLOUD` to `ON-PREM` over `IPsec tunnel`

## Layout
- `portal` at 1, 1
- `gateway` at 4, 1
- `contracts` at 7, 4
- `hub` at 10, 1
- `payments` at 13, 1
- `sqlserver` at 16, 1
- `oracle` at 19, 1
- `scheduler` at 10, 7
- `letters` at 16, 7
- `mail` at 21, 7

## Stories

### From a payment to its letter

1. `payments`: All day, payments are posted as they come.
2. `payments`: The letters could be written here. Every connection they need is already open. But this service posts payments, and nothing else.
3. `letters`: So they get a service of their own. It is not built yet.

#### That night, at two

4. `scheduler` to `letters`: The scheduler wakes it.
5. `letters` to `sqlserver.dbo.Payment`: It reads the payments of the day, and changes nothing.
6. `letters` to `mail`: One letter for each account.

#### In the morning

7. `portal`: Nothing here has changed. The page, the gateway and the hub never hear of it.
