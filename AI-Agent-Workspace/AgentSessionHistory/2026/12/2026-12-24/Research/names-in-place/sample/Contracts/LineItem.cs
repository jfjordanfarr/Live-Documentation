namespace Payments.Contracts;

/// <summary>One line of the basket.</summary>
public class LineItem
{
    public string Sku { get; set; }
    public int Quantity { get; set; }
    public Money Price { get; set; }
}

/// <summary>An amount and its currency.</summary>
public class Money
{
    public decimal Amount { get; set; }
    public string Currency { get; set; }
}
