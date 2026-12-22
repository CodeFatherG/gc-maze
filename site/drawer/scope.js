// Geometry kernel objects live in WASM memory and are never garbage-collected. Every object the drawer
// code makes is kept in a Scope and deleted when the scope ends, except the ones handed back to the caller,
// who disposes of them. liveObjects() counts objects made and not yet deleted, for the memory checks.

let live = 0;

export function liveObjects() {
  return live;
}

/** Delete an object handed out by a scope. */
export function dispose(object) {
  if (object) {
    object.delete();
    live--;
  }
}

export class Scope {
  #items = [];

  /** Track `object` (anything with delete()) and return it. */
  keep(object) {
    this.#items.push(object);
    live++;
    return object;
  }

  /** Delete everything kept here except `handedOut`, which stays live for the caller. */
  end(handedOut = []) {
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
export function scoped(fn) {
  const scope = new Scope();
  let result;
  try {
    result = fn(scope);
  } finally {
    const handedOut = result && typeof result.delete === 'function' ? [result] : Object.values(result ?? {});
    scope.end(handedOut);
  }
  return result;
}
