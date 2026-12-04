// A using inside one namespace opens nothing in its sibling: the second block's [Table] is Shop.Functions' own
// attribute (NotLinq.cs), and names no database object.
namespace Shop.First
{
	using System.Data.Linq.Mapping;

	[Table(Name = "dbo.Consignments")]
	public sealed class Shipment { }
}

namespace Shop.Second
{
	using Shop.Functions;

	[Table(Name = "dbo.InMemoryOrders")]
	public sealed class Draft { }
}
