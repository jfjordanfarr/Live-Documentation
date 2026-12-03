I traced the first part of the chain on the map, but the window closed before I could confirm the last step.

**What the map shows:**

1. **`DNN Platform/Website/admin/Sales/paypalipn.aspx`**: the page PayPal posts to. Its only code link is its code-behind file.
2. **`DNN Platform/Website/admin/Sales/PayPalIPN.aspx.cs`**: the page's code. Its class is described as "A page which received messages from PayPal." Of its dependencies, the only file that handles site (portal) records is `PortalController.cs`. The map lists this as a file-level link, though, not a link to a specific method.
3. **`DNN Platform/Library/Entities/Portals/PortalController.cs`**: this contains `UpdatePortalExpiry`, which is described as "Updates the portal expiry." That's the method that records a paid hosting fee by extending the site's expiry date.

**Not confirmed:** I didn't get to see which file `UpdatePortalExpiry` calls to write the record to the database. In the standard DNN code, PortalController's update methods call the data layer, usually `DNN Platform/Library/Data/DataProvider.cs`, which then runs the SQL stored procedure. That fourth step is my guess from how DNN is usually built, not something I saw on your map. Opening `UpdatePortalExpiry` in the map and looking at what it uses would settle it.
