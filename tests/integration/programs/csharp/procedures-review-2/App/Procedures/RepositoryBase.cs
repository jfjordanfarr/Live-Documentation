namespace Review2.Procedures
{
    /// <summary>A base whose private nested enum shares ADO.NET's name: no derived type can see it.</summary>
    public class RepositoryBase
    {
        private enum CommandType { Fast, Slow }
    }
}
