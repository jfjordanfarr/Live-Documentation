export interface Line { amount: number }
export function one(): Line { return { amount: 1 }; }
export async function later(): Promise<Line> { return one(); }
export function many(): Line[] { return []; }
export function manyToo(): Array<Line> { return []; }
export async function laterMany(): Promise<Line[]> { return []; }
export function byName(lines: Map<string, Line>): void {}
