using System.Collections.Generic;
using System.Threading.Tasks;
namespace Shapes;
public class Line { public decimal Amount { get; set; } }
public class Reader
{
    public Line One() => new Line();
    public Task<Line> Later() => null;
    public List<Line> Many() => null;
    public Line[] ManyToo() => null;
    public Task<List<Line>> LaterMany() => null;
    public void ByName(Dictionary<string, Line> lines) { }
}
