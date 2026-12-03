namespace Review2.Types
{
    /// <summary><c>Entity</c> in this type is its type parameter, not the class <c>Review2.Types.Entity</c>.</summary>
    public class Repository<Entity>
    {
        public Entity Find(int id)
        {
            return default(Entity);
        }
    }
}
