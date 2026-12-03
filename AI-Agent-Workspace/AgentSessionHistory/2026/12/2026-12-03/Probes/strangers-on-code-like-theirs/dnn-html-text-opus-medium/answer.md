I could find the code files in the chain, but not the stored procedure or the table. The map never reaches the database, so I can't confirm where it ends.

**The files, in order** (I used the map's "Path to…" tool to search for the `GetTopHtmlText` method, and it found a 3-file path):

1. **`HtmlModule.ascx.cs`** (DNN Platform/Modules/HTML/) is the code behind `HtmlModule.ascx`. It uses…
2. **`HtmlTextController.cs`** (DNN Platform/Modules/HTML/Components/), which the map describes as the class that manages HtmlText information for the module. It calls `GetTopHtmlText` on…
3. **`DataProvider.cs`** (DNN Platform/Modules/HTML/Components/). Its `GetTopHtmlText` method returns the data as an `IDataReader`.

The map lists one more dependency for the module's `DataProvider.cs`: the site-wide data layer, **`DNN Platform/Library/Data/DataProvider.cs`**. The database call most likely goes through there, but the map doesn't trace the call itself.

**Stored procedure and table:** not on the map. It doesn't show source code, and nothing connects these files to SQL. The module's SQL scripts are there as files (`DNN Platform/Modules/HTML/Providers/DataProviders/SqlDataProvider/03.00.00.SqlDataProvider` through `05.02.00.SqlDataProvider` and later). But the map says no path connects them to the code, and I couldn't open them.

In standard DNN, the method calls a stored procedure also named **`GetTopHtmlText`**, and that procedure reads the **`HtmlText`** table. That comes from my own knowledge of DNN, not from your map. To confirm it, search those SqlDataProvider scripts for `CREATE PROCEDURE ... GetTopHtmlText` and check which table it selects from.
