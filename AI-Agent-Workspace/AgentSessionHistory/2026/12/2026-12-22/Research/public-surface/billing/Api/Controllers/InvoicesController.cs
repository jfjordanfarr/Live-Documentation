using Billing.Models;
using Billing.Services;
using Microsoft.AspNetCore.Mvc;
namespace Billing.Controllers;
[ApiController]
[Route("api/invoices")]
public class InvoicesController : ControllerBase
{
    private readonly InvoiceService _service;
    public InvoicesController(InvoiceService service) { _service = service; }
    [HttpPost]
    public Invoice Create(Invoice invoice) => _service.Save(invoice);
}
