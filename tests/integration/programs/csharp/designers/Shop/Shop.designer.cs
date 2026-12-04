#pragma warning disable 1591
// The code LINQ to SQL's designer generates from Shop.dbml, cut to what the mapping holds: at run time LINQ to SQL reads
// these attributes, not the .dbml.
namespace Shop.Data
{
	using System.Data.Linq;
	using System.Data.Linq.Mapping;
	using System.Reflection;

	public partial class ShopDataContext : System.Data.Linq.DataContext
	{
		public ShopDataContext(string connection) : base(connection) { }

		public Table<Order> Orders => this.GetTable<Order>();

		[global::System.Data.Linq.Mapping.FunctionAttribute(Name="dbo.usp_GetOrder")]
		public ISingleResult<Order> MethodName([global::System.Data.Linq.Mapping.ParameterAttribute(Name="OrderId", DbType="Int")] System.Nullable<int> orderId)
		{
			IExecuteResult result = this.ExecuteMethodCall(this, ((MethodInfo)(MethodInfo.GetCurrentMethod())), orderId);
			return ((ISingleResult<Order>)(result.ReturnValue));
		}

		[Function(Name = "dbo.fn_OrderTotal", IsComposable = true)]
		public System.Nullable<decimal> OrderTotal(System.Nullable<int> orderId)
		{
			return ((System.Nullable<decimal>)(this.ExecuteMethodCall(this, ((MethodInfo)(MethodInfo.GetCurrentMethod())), orderId).ReturnValue));
		}
	}

	[global::System.Data.Linq.Mapping.TableAttribute(Name="dbo.Consignments")]
	public partial class Order
	{
		[Column(Name = "OrderId", IsPrimaryKey = true)]
		public int OrderId { get; set; }
	}

	[Table(Name = "dbo.[Order Details]")]
	public partial class OrderDetail
	{
		public int OrderId { get; set; }
	}

	[Table(Name = "dbo.vw_OrderSummary")]
	public partial class OrderSummary
	{
		public int OrderId { get; set; }
	}

	[Table(Name = "dbo.OnlyAProcedure")]
	public partial class Mistake
	{
		public int Id { get; set; }
	}
}
