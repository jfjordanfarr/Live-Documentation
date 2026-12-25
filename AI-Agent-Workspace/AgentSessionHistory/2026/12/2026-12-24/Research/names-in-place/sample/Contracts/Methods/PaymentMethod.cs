namespace Payments.Contracts.Methods;

/// <summary>How it is paid. One of these is filled in.</summary>
public class PaymentMethod
{
    public Card Card { get; set; }
    public BankAccount BankAccount { get; set; }
    public PayPal PayPal { get; set; }
}

/// <summary>A credit or debit card.</summary>
public class Card
{
    public string Number { get; set; }
    public string Expiry { get; set; }
    public string SecurityCode { get; set; }
}

/// <summary>A bank account to collect from.</summary>
public class BankAccount
{
    public string RoutingNumber { get; set; }
    public string AccountNumber { get; set; }
}

/// <summary>A PayPal wallet.</summary>
public class PayPal
{
    public string Email { get; set; }
    public string AuthorizationId { get; set; }
}
