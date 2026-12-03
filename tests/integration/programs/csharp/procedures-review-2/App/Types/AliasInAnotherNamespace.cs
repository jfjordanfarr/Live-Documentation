namespace Review2.Types.Left
{
    using Thing = Review2.Types.Geometry.Circle;

    /// <summary>The alias <c>Thing</c> is written in this namespace block, and holds in it alone.</summary>
    public class LeftUser
    {
        public void Take(Thing thing)
        {
        }
    }
}

namespace Review2.Types.Right
{
    /// <summary><c>Thing</c> here is <c>Review2.Types.Thing</c>: the other block's alias does not reach this one.</summary>
    public class RightUser
    {
        public void Take(Thing thing)
        {
        }
    }
}
