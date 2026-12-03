using System.Collections.Generic;

namespace Review2.Types
{
    /// <summary><c>KeyCollection</c> here is <c>Dictionary&lt;string, int&gt;.KeyCollection</c>, inherited: C# looks in the type's bases before its namespace.</summary>
    public class Lookup : Dictionary<string, int>
    {
        public KeyCollection AllKeys()
        {
            return Keys;
        }
    }
}
