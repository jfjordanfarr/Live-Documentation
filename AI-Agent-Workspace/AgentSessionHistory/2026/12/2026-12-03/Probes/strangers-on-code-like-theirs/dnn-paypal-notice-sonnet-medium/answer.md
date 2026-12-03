The notification passes through three files, in this order:

1. `paypalipn.aspx`, the page that receives PayPal's notification. Its code-behind is `PayPalIPN.aspx.cs`, at `DNN Platform/Website/admin/Sales/PayPalIPN.aspx.cs`.
2. `PortalController.cs`, at `DNN Platform/Library/Entities/Portals/PortalController.cs`. It handles the site's (portal's) record.
3. `DataProvider.cs`, at `DNN Platform/Library/Data/DataProvider.cs`. This is the layer that writes to the database.

I confirmed the first link on the map: `PayPalIPN.aspx.cs` depends directly on `PortalController.cs`. The map also lists `DataProvider.cs` among `PortalController.cs`'s dependencies. I did not open the methods themselves. I never saw a hosting-fee or expiry update called out in `PortalController.cs`. So the order is the dependency chain from the map, not a traced call path. Other files appear around the page, such as `PortalInfo.cs` and `HostController.cs`. They are supporting dependencies, not steps in the path to the database.
