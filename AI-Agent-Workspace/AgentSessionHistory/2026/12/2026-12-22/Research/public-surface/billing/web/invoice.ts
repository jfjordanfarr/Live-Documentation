export interface InvoiceLineView { description: string; amount: number }
export interface InvoiceView { number: string; lines: InvoiceLineView[] }
const endpoint = "/api/invoices";
function toBody(view: InvoiceView): string { return JSON.stringify(view); }
export async function sendInvoice(view: InvoiceView): Promise<InvoiceView> {
  const response = await fetch("/api/invoices", { method: "POST", body: toBody(view) });
  return response.json();
}
