// Where a LINQ to SQL attribute is LINQ to SQL's, as the compiler binds its name (the second review of 2026-12-04):
// a project's own TableAttribute in an enclosing namespace is found before a using's; a using inside one namespace
// opens nothing in its sibling; an alias of the namespace or of the attribute is LINQ to SQL's.
using System.Data.Linq.Mapping;
using M = System.Data.Linq.Mapping;
using Tbl = System.Data.Linq.Mapping.TableAttribute;

namespace Shop.Own
{
	using System;

	[AttributeUsage(AttributeTargets.Class)]
	public sealed class TableAttribute : Attribute
	{
		public string Name { get; set; } = "";
	}

	// The project's own attribute: no line to dbo.OrderEntity.
	[Table(Name = "dbo.OrderEntity")]
	public sealed class Cache { }
}

namespace Shop.Aliased
{
	[M.Table(Name = "dbo.vw_OrderSummary")]
	public sealed class Summary { }

	[Tbl(Name = "dbo.[Order Details]")]
	public sealed class Detail { }

	public sealed class Totals
	{
		[M.Function(Name = "dbo.fn_OrderTotal", IsComposable = (true))]
		public decimal? OrderTotal(int? orderId) => null;
	}
}
