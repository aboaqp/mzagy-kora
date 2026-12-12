import { describe, expect, it } from 'vitest';
import { parsePlayerMetadata } from './playerMetadata';

// TEST FIXTURE. Not 2026/27 values. Bootstrap element shapes mirror
// the VERIFIED types recorded by owner probe-shapes (2026-12-12):
// element_type, team, now_cost, web_name are numbers/string; the
// values below are invented.

const elementTypes = [
  { id: 1, singular_name: 'Goalkeeper' },
  { id: 2, singular_name: 'Defender' },
  { id: 3, singular_name: 'Midfielder' },
  { id: 4, singular_name: 'Forward' },
];

describe('parsePlayerMetadata (strict engine gate)', () => {
  it('maps verified bootstrap fields to engine metadata', () => {
    const index = parsePlayerMetadata({
      element_types: elementTypes,
      elements: [
        { id: 11, element_type: 4, team: 7, now_cost: 85, web_name: 'Fixture Nine' },
        { id: 1, element_type: 1, team: 2, now_cost: 40, web_name: 'Fixture Keeper' },
      ],
    });
    expect(index.byId.get(1)).toEqual({
      id: 1,
      elementType: 1,
      position: 'GK',
      teamId: 2,
      nowCost: 40,
      webName: 'Fixture Keeper',
    });
    expect(index.byId.get(11)?.position).toBe('FWD');
    // List order: position order first (GK before FWD).
    expect(index.list.map((player) => player.id)).toEqual([1, 11]);
  });

  it('omits elements missing any required engine field', () => {
    const index = parsePlayerMetadata({
      element_types: elementTypes,
      elements: [
        { id: 2, element_type: 2, team: 3, web_name: 'No Price' },
        { id: 3, element_type: 2, now_cost: 50, web_name: 'No Club' },
        { id: 4, team: 3, now_cost: 50, web_name: 'No Type' },
        { id: 5, element_type: 2, team: 3, now_cost: 50 },
        { id: 6, element_type: 2, team: 3, now_cost: 50, web_name: '   ' },
        { element_type: 2, team: 3, now_cost: 50, web_name: 'No Id' },
        { id: 7, element_type: 9, team: 3, now_cost: 50, web_name: 'Unknown Type' },
        { id: 8, element_type: 3, team: 4, now_cost: 55, web_name: 'Kept' },
      ],
    });
    expect(index.list.map((player) => player.id)).toEqual([8]);
  });

  it('keeps the first record for a duplicate element id', () => {
    const index = parsePlayerMetadata({
      element_types: elementTypes,
      elements: [
        { id: 8, element_type: 3, team: 4, now_cost: 55, web_name: 'First' },
        { id: 8, element_type: 3, team: 5, now_cost: 99, web_name: 'Second' },
      ],
    });
    expect(index.byId.get(8)?.webName).toBe('First');
    expect(index.byId.get(8)?.nowCost).toBe(55);
  });

  it('returns an empty index when bootstrap has no usable elements', () => {
    expect(parsePlayerMetadata({}).list).toEqual([]);
    expect(parsePlayerMetadata({ elements: 'nope' }).list).toEqual([]);
  });
});
