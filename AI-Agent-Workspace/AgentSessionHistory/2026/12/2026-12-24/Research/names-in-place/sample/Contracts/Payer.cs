namespace Payments.Contracts;

/// <summary>Who pays, and where the receipt goes.</summary>
public class Payer
{
    public string Name { get; set; }
    public string Email { get; set; }
    public Address BillingAddress { get; set; }
}

/// <summary>A postal address.</summary>
public class Address
{
    public string Street { get; set; }
    public string City { get; set; }
    public string PostalCode { get; set; }
    public string Country { get; set; }
}
