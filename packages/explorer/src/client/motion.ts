/**
 * Whether what is drawn is to move or to stand at once where it will stand: as the person has asked their machine, and
 * while a map is laid out that nobody sees yet, where a motion would only make whoever waits for it wait longer.
 */
let unseen = false;
/** Whether a map is being laid out out of sight, from now on. */
export const layUnseen = (on: boolean): void => { unseen = on; };
/** Whether nothing is to move. */
export const standsAtOnce = (): boolean => unseen || typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
