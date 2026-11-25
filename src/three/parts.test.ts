import { describe, expect, it } from 'vitest';
import { addLoose, buildHaven, setArmWidth, standardL, standardU, type BuildResult, type Pt } from '@/engine';
import { blockRings } from './block';
import { buildParts, LEG_INSET, TABLE_PUFF, UPHOLSTERY, WOOD_EASE } from './parts';

const built = buildHaven(standardU({ table: 32 }));
const kindOf = (b: BuildResult, id: string) => b.pieces.find((q) => q.id === id)?.kind;
const bbox = (poly: Pt[]) => [Math.min(...poly.map((p) => p[0])), Math.min(...poly.map((p) => p[1])), Math.max(...poly.map((p) => p[0])), Math.max(...poly.map((p) => p[1]))];

/** Distance from a point inside a convex polygon to its nearest edge. */
function edgeDistance(poly: Pt[], [x, y]: Pt): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) area += poly[i]![0] * poly[(i + 1) % poly.length]![1] - poly[(i + 1) % poly.length]![0] * poly[i]![1];
  return Math.min(
    ...poly.map(([x0, y0], i) => {
      const [x1, y1] = poly[(i + 1) % poly.length]!;
      return (Math.sign(area) * ((x1 - x0) * (y - y0) - (y1 - y0) * (x - x0))) / Math.hypot(x1 - x0, y1 - y0);
    }),
  );
}

describe('table style (Andre, 2026-09-26/27): the top flush with the seat', () => {
  const tableParts = (style: 'standard' | 'allWood') => buildParts(built, style).prisms.filter((p) => kindOf(built, p.pieceId) === 'table');

  it('standard: one fabric block 1–16, no seam, with the seat’s soft corners and a subtle swell (Andre, 2026-11-25), and a 2″ wood top 16–18, ⅛″ inside it on every side', () => {
    const parts = tableParts('standard');
    expect(parts.map((p) => p.key.split(':').pop())).toEqual(['base', 'top']);
    const [base, top] = parts;
    expect(base).toMatchObject({ mat: 'body', z0: 1, z1: 16 });
    expect(base!.edges).toEqual({ top: WOOD_EASE, corner: UPHOLSTERY.corner, bottom: UPHOLSTERY.bottom, puff: TABLE_PUFF });
    expect(base!.upper).toBeUndefined();
    // The wood's corners concentric with the fabric's: an even ⅛″ reveal all round.
    expect(top).toMatchObject({ mat: 'wood', z0: 16, z1: 18, edges: { top: WOOD_EASE, bottom: WOOD_EASE, corner: UPHOLSTERY.corner - WOOD_EASE } });
    expect(bbox(base!.poly)).toEqual([60, 0, 92, 44]);
    expect(bbox(top!.poly)).toEqual([60.125, 0.125, 91.875, 43.875]);
  });

  it('the wood never sticks out past the fabric, at its faces or its corners (Andre, 2026-11-20/25)', () => {
    expect(TABLE_PUFF).toBeLessThan(WOOD_EASE);
    const [base, top] = tableParts('standard');
    const baseRings = blockRings(base!.poly, base!.z0, base!.z1, base!.edges);
    // The fabric's outline just under its top edge (the widest the wood can be compared with), and the wood's widest outline.
    const under = baseRings.filter((r) => r.z < base!.z1 - WOOD_EASE - 1e-6).at(-1)!.pts;
    const woodRings = blockRings(top!.poly, top!.z0, top!.z1, top!.edges);
    const wood = woodRings.find((r) => r.z === top!.z0 + WOOD_EASE)!.pts;
    for (const p of wood) expect(edgeDistance(under, p), `${p}`).toBeGreaterThan(0);
  });

  it('all wood: one solid wood block, 1–18, the same eased square edges', () => {
    const parts = tableParts('allWood');
    expect(parts).toHaveLength(1);
    expect(parts[0]).toMatchObject({ mat: 'wood', z0: 1, z1: 18, edges: { top: WOOD_EASE, bottom: WOOD_EASE, corner: WOOD_EASE } });
  });

  it('the coffee table’s top: the same ⅛″ eased square edge (Andre, 2026-11-20), its size unchanged', () => {
    const c = buildHaven(addLoose(standardU(), 'coffeeTable').config);
    const coffee = c.pieces.find((q) => q.kind === 'coffeeTable')!;
    const top = buildParts(c).prisms.find((p) => p.key === `${coffee.id}:top`)!;
    expect(top.edges).toEqual({ top: WOOD_EASE, corner: WOOD_EASE, bottom: WOOD_EASE });
    expect(top.poly).toEqual(coffee.polygon);
  });
});

describe('the real Haven (Andre, 2026-09-27)', () => {
  const parts = buildParts(built);
  const part = (key: string) => parts.prisms.find((p) => p.key === key)!;

  it('seat pieces: an 8″ back frame 1–27 (2026-11-18), the tight seat one upholstered block 1–18 stitched at 9½ (Andre 2026-11-20), 23″ arms', () => {
    // p2: the armless 36 on the back run, x 92..128.
    expect(part('p2:frame')).toMatchObject({ z0: 1, z1: 27, mat: 'body' });
    expect(bbox(part('p2:frame').poly)).toEqual([92, 0, 128, 8]);
    expect(part('p2:seat')).toMatchObject({ z0: 1, z1: 18, mat: 'cushion', edges: { ...UPHOLSTERY, seamAt: 9.5 } });
    // Below the stitching the whole footprint (Top parity); above it the ⅛″ seam to each neighbour.
    expect(bbox(part('p2:seat').poly)).toEqual([92, 8, 128, 44]);
    expect(bbox(part('p2:seat').upper!)).toEqual([92.125, 8, 127.875, 44]);
    // One block: nothing stacked under a seat, no band on a table.
    expect(parts.prisms.some((p) => p.key.endsWith(':base') && kindOf(built, p.pieceId) !== 'table')).toBe(false);
    expect(parts.prisms.some((p) => p.key.endsWith(':band'))).toBe(false);
    // p3: the left leg's one-arm 72, its arm at the front end (y 118..132); the frame stops at the arm.
    expect(part('p3:arm')).toMatchObject({ z0: 1, z1: 23 });
    expect(bbox(part('p3:arm').poly)).toEqual([0, 118, 44, 132]);
    expect(bbox(part('p3:frame').poly)).toEqual([0, 60, 8, 118]);
    expect(bbox(part('p3:seat').upper!)).toEqual([8, 60.125, 44, 117.875]);
    // Nothing is crowned any more: every seat top is flat at 18.
    for (const p of parts.prisms.filter((q) => q.key.endsWith(':seat'))) expect(p.z1).toBe(18);
  });

  it('the loose ottoman (Andre, 2026-11-20): one plain block, no seam', () => {
    const c = buildHaven(addLoose(standardU(), 'ottoman').config);
    const id = c.pieces.find((q) => q.kind === 'ottoman')!.id;
    const own = buildParts(c).prisms.filter((p) => p.pieceId === id);
    expect(own).toHaveLength(1);
    expect(own[0]!.edges.puff ?? 0).toBe(0);
    expect(own[0]!.edges.seamAt).toBeUndefined();
  });

  it('arms and back frames (Andre, 2026-11-20): the seat’s edges, flat faces', () => {
    for (const k of ['p3:arm', 'p3:frame', 'p2:frame', 'wedge:backLeft:frameA', 'wedge:backLeft:frameB'])
      expect(part(k).edges, k).toEqual({ top: UPHOLSTERY.top, corner: UPHOLSTERY.corner, bottom: UPHOLSTERY.bottom });
  });

  it('arm width (Andre, 2026-09-28): a 10″ arm renders 10″ wide, the frame and seat take the rest of the piece', () => {
    const b10 = buildHaven(setArmWidth(standardU({ table: 32 }), 10).config);
    const p10 = buildParts(b10);
    const get = (k: string) => p10.prisms.find((p) => p.key === k)!;
    expect(bbox(get('p3:arm').poly)).toEqual([0, 122, 44, 132]);
    expect(bbox(get('p3:frame').poly)).toEqual([0, 60, 8, 122]);
  });

  it('wedges: 8″ frames on both outside edges, the tight seat on the §8 polygon', () => {
    expect(part('wedge:backLeft:frameA').poly).toEqual([[0, 0], [60, 0], [60, 8], [0, 8]]);
    expect(part('wedge:backLeft:frameB').poly).toEqual([[0, 8], [8, 8], [8, 60], [0, 60]]);
    expect(part('wedge:backLeft:seat').poly).toEqual([[8, 8], [60, 8], [60, 44], [44, 60], [8, 60]]);
    expect(part('wedge:backLeft:seat')).toMatchObject({ z0: 1, z1: 18, edges: { seamAt: 9.5 } });
    expect(bbox(part('wedge:backRight:seat').poly)).toEqual([128, 8, 180, 60]);
  });

  it(`legs: 1″ tall, at least ${LEG_INSET}″ in from every outside edge (barely visible)`, () => {
    for (const b of [built, buildHaven(standardL('left')), buildHaven(standardU({ D: 36 }))]) {
      const legs = buildParts(b).legs;
      expect(legs.length).toBeGreaterThan(0);
      for (const leg of legs) {
        const piece = b.pieces.find((q) => leg.key.startsWith(`${q.id}:leg`))!;
        expect(leg.h).toBe(1);
        expect(edgeDistance(piece.polygon, [leg.x, leg.y]), leg.key).toBeGreaterThanOrEqual(LEG_INSET - 1e-9);
      }
    }
  });

  it('the loose back cushions ride along as soft parts', () => {
    expect(parts.backs.map((c) => c.key)).toContain('p2:back0');
    expect(parts.prisms.some((p) => p.key.includes('Cushion') || p.key.includes('crown'))).toBe(false);
  });
});
