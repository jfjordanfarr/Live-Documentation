using Microsoft.AspNetCore.Mvc;
using Payments.Contracts;

namespace Payments.Service;

/// <summary>The web address a shop posts its payments to.</summary>
[ApiController]
[Route("api/payments")]
public class PaymentsController : ControllerBase
{
    private readonly PaymentService service = new PaymentService();

    [HttpPost]
    public PaymentReceipt Post(PaymentRequest request) => service.Submit(request);
}
