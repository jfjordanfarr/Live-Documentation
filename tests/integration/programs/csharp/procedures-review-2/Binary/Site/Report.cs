using System.Data;
using Lib.Data;

namespace Site
{
    /// <summary>
    /// <c>SqlCommand</c> here is <c>Lib.Data.SqlCommand</c>, the workspace's own, which this project reaches through the
    /// built <c>Lib.dll</c> its project file names by a hint path rather than by a project reference. It runs nothing.
    /// </summary>
    public class Report
    {
        public int Run()
        {
            var command = new SqlCommand("BinaryCommandProc") { CommandType = CommandType.StoredProcedure };
            return command.ExecuteNonQuery();
        }
    }
}
