using Payments.Contracts;

namespace Payments.Service;

/// <summary>Takes a payment and says whether it went through.</summary>
public class PaymentService
{
    public PaymentReceipt Submit(PaymentRequest request) => new PaymentReceipt { RequestId = request.RequestId, Charged = request.Total };
}

/// <summary>What the shop gets back.</summary>
public class PaymentReceipt
{
    public string RequestId { get; set; }
    public Money Charged { get; set; }
}
