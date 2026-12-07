// A coin the player drone flies through is "picked up": its drone leaves the level and flies home to the
// rack, calmly and far from the player (a real drone never hangs right next to the flying one).
// The coin is back at the start of the next run or level.
// shortcut: a coin disappears at the moment of pickup, no flying-away route around the player, add if the
// real drones ever fly this.
export function createCollector(world) {
  let hits = []; // [{item, t}] of the run that is playing, in pickup order
  let runPath = null; // the player path these hits belong to
  let next = 0; // how many hits are already taken out
  let taken = false; // is a coin missing from the level?

  const api = {
    /** A new run starts: missing coins come back, `coinHits` belong to `path`. */
    start(coinHits, path) {
      api.restore();
      hits = [...coinHits].sort((a, b) => a.t - b.t);
      runPath = path;
    },
    /** Puts the coins that were picked up back in their places. */
    restore() {
      hits = [];
      runPath = null;
      next = 0;
      if (taken) world.fleet.assign(world.targets, ...world.rack);
      taken = false;
    },
    /** Every frame: coins that were reached by the player leave the level. */
    update() {
      while (
        next < hits.length &&
        world.player.path() === runPath &&
        hits[next].t <= world.player.time()
      ) {
        const { item } = hits[next++];
        const slot = world.targets.findIndex((target) => target.item === item);
        if (slot >= 0) {
          world.fleet.takeOut(slot);
          taken = true;
        }
      }
    },
  };
  return api;
}
