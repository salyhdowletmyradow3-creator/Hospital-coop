// Saves what the player carries so that dying does NOT lose collected items.
import type { InventorySlotItem } from './Engine';

export interface Progress {
  seed: number;
  floor: number;
  inventory: (InventorySlotItem | null)[];
  taken: string[];
  installed: number;
}

const KEY = 'h13-progress';

export function getProgress(): Progress | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && typeof p.floor === 'number' && Array.isArray(p.inventory)) return p as Progress;
  } catch {
    /* ignore */
  }
  return null;
}

export function saveProgress(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
}

export function clearProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export const newSeed = () => 1 + Math.floor(Math.random() * 2_000_000_000);
