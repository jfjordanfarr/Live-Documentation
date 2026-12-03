using Shape = Review2.Types.Geometry.Circle;

namespace Review2.Types.Drawing
{
    /// <summary>A <c>Shape</c> of the namespace, which C# finds before the compilation unit's alias of that name.</summary>
    public class Shape
    {
    }

    /// <summary><c>Shape</c> in its signature is <c>Review2.Types.Drawing.Shape</c>, not the alias's <c>Circle</c>.</summary>
    public class Canvas
    {
        public void Draw(Shape shape)
        {
        }
    }
}
