using System.Data;
using Billing.Models;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
namespace Billing.Services;
/// <summary>Saves invoices.</summary>
public class InvoiceService
{
    private readonly IConfiguration _config;
    public InvoiceService(IConfiguration config) { _config = config; }
    public Invoice Save(Invoice invoice)
    {
        var currency = _config["Billing:Currency"];
        using var db = new SqlConnection(_config.GetConnectionString("Main"));
        var command = new SqlCommand("dbo.usp_SaveInvoice", db) { CommandType = CommandType.StoredProcedure };
        Log(currency);
        return invoice;
    }
    private void Log(string text) { }
}
