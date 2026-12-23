import { sendInvoice } from "./invoice";
document.querySelector("#send")?.addEventListener("click", () => sendInvoice({ number: "1", lines: [] }));
