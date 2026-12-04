// LINQ to SQL's Function attribute, its namespace opened only by the project's global using (GlobalUsings.cs).
namespace Shop.Global
{
	public sealed class Orders
	{
		[Function(Name = "dbo.usp_GetOrder")]
		public void GetOrder() { }
	}
}
