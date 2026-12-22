// Geometry kernel objects live in WASM memory and are never garbage-collected. Every object the drawer
// code makes is kept in a Scope and deleted when the scope ends, except the ones handed back to the caller,
// who disposes of them. liveObjects() counts objects made and not yet deleted, for the memory checks.

/** Anything the kernel made: it must be deleted by hand. */
export interface Deletable {
  delete(): void;
}

const isDeletable = (value: unknown): value is Deletable =>
  typeof value === 'object' && value !== null && typeof (value as { delete?: unknown }).delete === 'function';

let live = 0;

export function liveObjects(): number {
  return live;
}

/** Delete an object handed out by a scope. */
export function dispose(object: Deletable | null | undefined): void {
  if (object) {
    object.delete();
    live--;
  }
}

export class Scope {
  #items: Deletable[] = [];

  /** Track `object` (anything with delete()) and return it. */
  keep<T extends Deletable>(object: T): T {
    this.#items.push(object);
    live++;
    return object;
  }

  /** Delete everything kept here except `handedOut`, which stays live for the caller. */
  end(handedOut: readonly unknown[] = []): void {
    for (const object of this.#items) {
      if (!handedOut.includes(object)) {
        object.delete();
        live--;
      }
    }
    this.#items = [];
  }
}

/** Run fn(scope) and end the scope, keeping only what fn returns (one object, or an object's values). */
export function scoped<R extends object>(fn: (scope: Scope) => R): R {
  const scope = new Scope();
  let result: R | undefined;
  try {
    result = fn(scope);
    return result;
  } finally {
    const handedOut = isDeletable(result) ? [result] : Object.values(result ?? {});
    scope.end(handedOut);
  }
}
