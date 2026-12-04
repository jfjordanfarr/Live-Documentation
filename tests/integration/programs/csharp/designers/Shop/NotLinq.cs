// Attributes named Table and Function that are not LINQ to SQL's: this file opens no System.Data.Linq.Mapping, so a
// `Name` given to either names no database object. Each name is one dbo.Traps.sql creates.
namespace Shop.Functions
{
	using System;

	[AttributeUsage(AttributeTargets.Method)]
	public sealed class FunctionAttribute : Attribute
	{
		public string Name { get; set; } = "";
	}

	[AttributeUsage(AttributeTargets.Class)]
	public sealed class TableAttribute : Attribute
	{
		public string Name { get; set; } = "";
	}

	[Table(Name = "dbo.InMemoryOrders")]
	public sealed class Handlers
	{
		[Function(Name = "dbo.MethodName")]
		public void Run() { }
	}

	[Other.Mapping.Table(Name = "dbo.OrderEntity")]
	public sealed class Qualified { }
}
