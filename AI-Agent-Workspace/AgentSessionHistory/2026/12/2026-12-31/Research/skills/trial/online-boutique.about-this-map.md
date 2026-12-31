# About the map of online-boutique

For whoever is asked about it. This text comes from Live Documentation, a program that reads a folder as text and draws which file uses which. It asks nothing of its reader. Names below were written by the authors of the files.

**What was read:** 356 files, most of them .yaml (101), .md (43), .go (29), .svg (21), .sh (16). No code was run.

**How to read it**
- "A uses B" means the text of a file in A names something that a file in B offers. The number says how many such places there are.
- It does not say that the call happens, how often, or in which order.
- No line does not mean no use. Not followed here: 1 names that nothing read here answers, 174 files of a kind no reader knows, 8 links to files that were left out.
- Not to be found in any scan: who uses the software, where it runs, what is about to go, and why something is as it is. The person asking may know.

**The first words of its README, quoted**
```text
**Online Boutique** is a cloud-first microservices demo application. The application is a web-based e-commerce app where users can browse items, add them to the cart, and purchase them.
```

**Its parts**
- the-rest: ., 175 files
- frontend: src/frontend, 72 files
- src: src/cartservice/src, 14 files
- adservice: src/adservice, 13 files
- productcatalogservice: src/productcatalogservice, 12 files
- shippingservice: src/shippingservice, 11 files
- checkoutservice: src/checkoutservice, 10 files
- currencyservice: src/currencyservice, 10 files
- emailservice: src/emailservice, 10 files
- paymentservice: src/paymentservice, 10 files
- recommendationservice: src/recommendationservice, 9 files
- loadgenerator: src/loadgenerator, 4 files
- shoppingassistantservice: src/shoppingassistantservice, 4 files
- tests: src/cartservice/tests, 2 files

**Between them**
- checkoutservice uses currencyservice (service-contract): 1
- checkoutservice uses emailservice (service-contract): 1
- checkoutservice uses paymentservice (service-contract): 1
- checkoutservice uses productcatalogservice (service-contract): 1
- checkoutservice uses shippingservice (service-contract): 1
- checkoutservice uses src (service-contract): 1
- frontend uses adservice (contract): 1
- frontend uses checkoutservice (service-contract): 1
- frontend uses currencyservice (service-contract): 1
- frontend uses productcatalogservice (service-contract): 1
- frontend uses recommendationservice (service-contract): 1
- frontend uses shippingservice (service-contract): 1
- frontend uses src (service-contract): 1
- recommendationservice uses productcatalogservice (service-contract): 1
- checkoutservice uses the-rest: 7
- frontend uses the-rest: 7
- recommendationservice uses the-rest: 3
- and 3 more

**More of it:** the map shows a file with all it uses when somebody presses it, and the Download button of its Knowledge Center gives every file's names and comments as text. A README or a settings file beside this text says much of what a scan leaves out.
