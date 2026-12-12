# Can someone stop notifications for just one issue?

The useful distinction in [BugNET](https://github.com/rhessinger/bugnet/tree/cfab4aeacc7224425db86f0e1f94cf24e22acf2a) is between **removing one subscription** and **muting an issue**. A blind agent found two tables on a single query in a 2,700-file scan. A second agent could follow the view back to the delete procedure. Checking the implementation uncovered two ways a manual test could be deceptive.

## What readers could find

Each received a picture at 1440 × 900, the current page address and ordinary mouse actions. Search was disabled. Neither was asked to describe the interface. The logs retain the address after each action relative to the trial server, including the compressed view code after `?s=`. A false `settled` flag means the harness had not established the scene was still. These counts describe two different tasks.

1. Start at `src/BugNET.BLL/IssueNotificationManager.cs`. [28 clicks, 13 scrolls and one hover](signup.jsonl), plus the opening look.

   > A colleague is taking over notifications in BugNET. They want to know how someone gets added to the notifications for one issue and how this differs from signing up for a project. Could you trace what is shared and what is separate, through to where the data is kept? Tell them something that might change how they'd approach modifying it. Send back a short explanation with concrete evidence, a useful view or two that they can reopen (the address you see is fine), and where you're unsure.

   They traced two different subscriptions and suspected that removing an issue subscription could still leave a project subscriber on the list. [The query touches both tables](lookup.jpg). A reference alone cannot show which rows win. [Open the same query](issue-view.txt) by pasting this view code in Share in a matching BugNET scan. Fit brings both tables into the picture.

2. Start at the shared `BugNet_IssueNotification_GetIssueNotificationsByIssueId.sql` procedure. [One drag, two clicks and one hover](mute.jsonl), plus two looks.

   > A colleague working on BugNET sent me a procedure for finding the subscribers for an issue. We want to offer a way to turn off updates for just one issue. Which existing path would you reuse, where might we accidentally stop more or fewer messages than intended, and what would you check in the source before promising that this works? Please send a short explanation with concrete evidence and a useful view I can send back to the colleague.

   They found [the delete procedure through the issue table](delete.jpg), distinguished over-removal from under-removal and proposed checking the caller, user and issue filters, a second issue, a second subscriber and someone subscribed both ways.

## What required reading the files

- The [page](https://github.com/rhessinger/bugnet/blob/cfab4aeacc7224425db86f0e1f94cf24e22acf2a/src/BugNET_WAP/Issues/UserControls/Notifications.ascx.cs#L76-L139) disables project subscribers in the combined list. A signed-in user can subscribe directly and an administrator can add a selected user. [Delete](https://github.com/rhessinger/bugnet/blob/cfab4aeacc7224425db86f0e1f94cf24e22acf2a/src/BugNET.Database/Stored%20Procedures/BugNet_IssueNotification_DeleteIssueNotification.sql#L1-L11) looks up the username and removes the matching user and issue from the issue table alone.
- The [lookup](https://github.com/rhessinger/bugnet/blob/cfab4aeacc7224425db86f0e1f94cf24e22acf2a/src/BugNET.Database/Stored%20Procedures/BugNet_IssueNotification_GetIssueNotificationsByIssueId.sql#L10-L57) includes project subscribers for the issue's project, then drops duplicates across the selected fields, omitting the subscription IDs. A profile is required on the project branch and optional on the issue branch. Someone with no matching profile could disappear from that query after deleting the issue subscription even though the project subscription remains.
- The [update sender](https://github.com/rhessinger/bugnet/blob/cfab4aeacc7224425db86f0e1f94cf24e22acf2a/src/BugNET.BLL/IssueNotificationManager.cs#L62-L124) also skips the person who made the change, unapproved accounts and people with email notifications disabled. Having the subscriber make their own edit could falsely convince us the mute works. Have **someone else** edit the issue. This is a source reading, with no mail sent or application run.

[Coverage](coverage.txt) compares references in three pre-change static builds using [this script](sweep.cjs). It checks that non-document edges with resolved targets have retrievable records on the corresponding lines, including six on one BugNET line. It cannot check whether the scanner understood the program or whether the line is easy to find. The [repeat](refreshed.txt) covered 11,357 such references after rebuilding this repository and the same 100 estate and 5,397 BugNET references. All had retrievable records. The BugNET data stayed fixed across the two visits.
