// flag d275f9cd (Dec 26): Earthshaker destroys every face-up monster of one Attribute. Its player names two, then the opponent
// picks the one that counts. The CPU took the first Attribute offered and destroyed two of its own monsters.
const FACE_UP = 5; // position bit 1 (face-up Attack) or 4 (face-up Defense)
const MONSTER_WORTH = 400; // every monster lost counts for something, whatever its ATK

// The Attributes to answer with, as bits: `count` is 1 for the player who picks, 2 for the player who names a pair.
export function earthshakerPick(duel, player, locations, available, count) {
  const mask = Number(available);
  const bits = Array.from({ length: 7 }, (_, i) => 1 << i).filter(
    (bit) => mask & bit,
  );
  if (bits.length <= count) return null;
  const lost = (seat, bit) =>
    duel
      .query(seat, locations.MZONE)
      .filter(
        (c) =>
          c &&
          c.position & FACE_UP &&
          Number(c.attribute ?? duel.data[c.code]?.attribute ?? 0) & bit,
      )
      .reduce(
        (total, c) =>
          total + MONSTER_WORTH + Math.max(c.attack ?? 0, c.defense ?? 0),
        0,
      );
  const gain = new Map(
    bits.map((bit) => [bit, lost(1 - player, bit) - lost(player, bit)]),
  );
  // The opponent answers a pair with the Attribute that is worse for us, so the best pair is simply our two best Attributes.
  return [...bits].sort((a, b) => gain.get(b) - gain.get(a)).slice(0, count);
}
