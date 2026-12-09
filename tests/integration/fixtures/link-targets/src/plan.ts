/**
 * Drafts the plan in [angle brackets](<../notes/plan (draft).md>), [bare](../notes/plan%20(draft).md), [encoded](../notes/plan%20%28draft%29.md), [escaped](../notes/plan%20\(draft\).md), [with a title](../notes/plan%20(draft).md "The plan") and [with a title in parentheses](../notes/plan%20(draft).md (the plan)); signing in is in [a route group](../app/(auth)/notes.md). The plan is cited [by reference][plan] too.
 *
 * [plan]: ../notes/plan%20(draft).md "The plan"
 *
 * @module
 */

/**
 * Drafts the plan the notes describe.
 *
 * #### `notes`
 * What the notes say, in a sentence.
 */
export function draftPlan(notes: string): string {
  return `Plan: ${notes}`;
}
