/** A title cut to a width, with an ellipsis where it was cut. */
export function clip(title: string, width: number): string {
  return title.length <= width ? title : `${title.slice(0, width - 1)}…`;
}
