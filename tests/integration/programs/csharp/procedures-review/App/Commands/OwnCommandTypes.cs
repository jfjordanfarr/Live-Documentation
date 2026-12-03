// A namespace of its own, so that no other file of the fixture finds these types before System.Data's.
namespace ProceduresReview.App.Commands.Scheduling
{
    /// <summary>
    /// A scheduler with its own kinds of job, one of which happens to be called <c>StoredProcedure</c>, its own job with a
    /// text and a type, and its own class named <c>SqlCommand</c>, a command of a chat bot: none is ADO.NET's, and no
    /// <c>System.Data</c> is in sight. They are nested, so that no other file's <c>CommandType</c> is taken for them.
    /// </summary>
    public class Scheduler
    {
        private enum CommandType
        {
            Shell,
            StoredProcedure
        }

        private class Job
        {
            public string CommandText { get; set; }
            public CommandType CommandType { get; set; }
        }

        private class SqlCommand
        {
            public SqlCommand(string text)
            {
                CommandText = text;
            }

            public string CommandText { get; }
            public CommandType CommandType { get; set; }
        }

        public void Nightly()
        {
            var job = new Job();
            job.CommandText = "RvOwnJob";
            job.CommandType = CommandType.StoredProcedure;
            Queue(job);
        }

        public void Reply()
        {
            Send(new SqlCommand("RvOwnCommand") { CommandType = CommandType.StoredProcedure });
        }

        private void Queue(Job job)
        {
        }

        private void Send(SqlCommand command)
        {
        }
    }
}
