# Unofficial map of Online Boutique

## Metadata
- Layer: 3

## Authored
### Purpose
What happens behind one press of "Place Order", in a shop that is a dozen small programs.

### Notes
Written on December 31, 2026 from the repository's files and its changes in git, by an AI agent. Nobody who works on Online Boutique has read it. Google wrote the shop to show how such a thing is run in its cloud. Nothing is really sold.

Lines the scan does not draw, each with the file it was read from: the browser and the load generator to `frontend` (`src/loadgenerator/locustfile.py`), `cartservice` to `redis` (`kubernetes-manifests/cartservice.yaml`), `frontend` to the assistant (`src/frontend/handlers.go`), the assistant to Gemini and AlloyDB (`src/shoppingassistantservice/shoppingassistantservice.py`).

Where the README and the code differ, this map follows the code: the README says currencies come from the European Central Bank, and `src/currencyservice/server.js` reads them from a file that lies beside it.

Not confirmed: whether anybody runs the shop with the assistant. It is one of the additions under `kustomize`, and the ordinary shop comes without it.

## Declared

### Things

#### `WHO-COMES`
- Kind: outside-world
- Holds: `customer`, `loadgenerator`

#### `THE-SHOP`
- Kind: shop
- Holds: `frontend`, `productcatalog`, `recommendation`, `ads`, `cart`, `redis`, `currency`

#### `THE-ORDER`
- Kind: order
- Holds: `checkout`, `payment`, `shipping`, `email`

#### `IF-ONE-WANTS`
- Kind: addition
- Holds: `assistant`, `gemini`, `alloydb`

#### `AROUND-IT`
- Kind: around-it
- Holds: `protos`, `kubernetes`, `kustomize`, `helm`, `terraform`, `workshop`

#### `customer`
- Kind: person
- About: Somebody with a browser.

#### `loadgenerator`
- Kind: service
- About: Pretends to be ten customers, so that there is something to see.
- From: `src/loadgenerator`

#### `frontend`
- Kind: web
- About: The pages. It knows no prices and no products, and asks the others for them. Written in Go.
- From: `src/frontend`

#### `productcatalog`
- Kind: service
- About: Which products there are. Written in Go.
- From: `src/productcatalogservice`

#### `recommendation`
- Kind: service
- About: Five other products, picked at random. Written in Python.
- From: `src/recommendationservice`

#### `ads`
- Kind: service
- About: A line of advertising that suits the product. Written in Java.
- From: `src/adservice`

#### `cart`
- Kind: service
- About: What somebody has put into the cart. Written in C#.
- From: `src/cartservice`

#### `redis`
- Kind: database
- About: Holds the carts in memory. It is somebody else's program.

#### `currency`
- Kind: service
- About: The same price in another currency. Written in JavaScript.
- From: `src/currencyservice`

#### `checkout`
- Kind: service
- About: Makes an order of a cart, and asks all the others for their part. Written in Go.
- From: `src/checkoutservice`

#### `payment`
- Kind: service
- About: Looks whether a card could be real, and charges nothing. Written in JavaScript.
- From: `src/paymentservice`

#### `shipping`
- Kind: service
- About: Says what sending costs and gives a tracking number. Nothing is sent. Written in Go.
- From: `src/shippingservice`

#### `email`
- Kind: service
- About: Would send the confirmation, and writes a line in its log instead. Written in Python.
- From: `src/emailservice`

#### `assistant`
- Kind: service
- About: Looks at a photo of a room and says what from the shop would suit it. Written in Python.
- From: `src/shoppingassistantservice`

#### `gemini`
- Kind: outside
- About: Google's language model.

#### `alloydb`
- Kind: database
- About: The products again, kept so that similar ones are found.

#### `protos`
- Kind: library
- About: What each service can be asked, written down once for all six languages.
- From: `protos`

#### `kubernetes`
- Kind: tools
- About: One file for each service, which says how it is started and where the others are.
- From: `kubernetes-manifests`

#### `kustomize`
- Kind: tools
- About: Other ways to run the shop: another database, no load, with the assistant.
- From: `kustomize`

#### `helm`
- Kind: tools
- From: `helm-chart`

#### `terraform`
- Kind: tools
- From: `terraform`

#### `workshop`
- Kind: tools
- About: How it is tried, published and explained.
- From: `.`

### Connections
- `customer` to `frontend` over `HTTP`
- `loadgenerator` to `frontend` over `HTTP`
- `cart` to `redis` over `Redis, port 6379`
- `frontend` to `assistant` over `HTTP`
- `assistant` to `gemini` over `Google's API`
- `assistant` to `alloydb` over `SQL`

## Legend
- `outside` as cube
- `tools` as cube
- `outside-world` as violet
- `shop` as orange
- `order` as green
- `addition` as blue
- `around-it` as grey

## Layout
- `customer` at 2, 2
- `loadgenerator` at 6.2, 2
- `frontend` at 2, 8.5
- `productcatalog` at 6.2, 8.5
- `recommendation` at 10.4, 8.5
- `ads` at 14.6, 8.5
- `cart` at 6.2, 13.9
- `redis` at 10.4, 13.9
- `currency` at 14.6, 13.9
- `checkout` at 2, 20.4
- `payment` at 6.2, 20.4
- `shipping` at 10.4, 20.4
- `email` at 14.6, 20.4
- `assistant` at 21.5, 8.5
- `gemini` at 25.7, 8.5
- `alloydb` at 21.5, 13.9
- `protos` at 21.5, 20.4
- `kubernetes` at 25.7, 20.4
- `kustomize` at 29.9, 20.4
- `helm` at 21.5, 25.8
- `terraform` at 25.7, 25.8
- `workshop` at 29.9, 25.8

## Stories

### One press of Place Order

1. `customer`: Somebody has a pair of sunglasses in the cart, has typed an address and a card number, and presses Place Order.
2. `src/frontend/handlers.go`: The page they see is made here. It takes down what was typed and does nothing with it itself.
3. `frontend` to `checkout`: It leaves as one question: make an order of this cart.
4. `src/checkoutservice/main.go`: One function asks the others, one after the other. Whoever wants to know what an order is reads this one.
5. `checkout` to `cart`: What is in the cart?
6. `checkout` to `currency`: What does that cost in the customer's money?
7. `checkout` to `payment`: Can this card pay for it? The number is checked, and nobody is charged.
8. `checkout` to `shipping`: Send it to this address. Back comes a tracking number.
9. `checkout` to `email`: And tell them. If this fails the order stands all the same, and a line in the log says so.
10. `customer`: They see one page that says thank you. Seven programs in four languages had a part in it.

### How it came to be

#### June 13, 2018

1. `workshop`: The first commit.

#### August 22, 2018

2. `ads`: The advertising comes last of the first ones, in Java.

#### July 26, 2022

3. `terraform`: The whole cloud around the shop can be set up from files.

#### April 8, 2024

4. `assistant`: A language model is asked what would suit a room.
