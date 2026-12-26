import { expect, test } from 'bun:test';
import { renderedPage, chapterContracts, structure, inventory } from './fidelity-helpers';

const ids = [
  's21', 's22', 's23', 's24', 's25', 's26', 's27', 's28', 's29', 's30',
  's31', 's32', 's33', 's34', 's35', 's36', 's37', 's38', 's39', 's40',
];

for (const id of ids) {
  test(`${id}: fixed complete source structure survives without originals`, async () => {
    const el = (await renderedPage()).getElementById(id);
    expect(el).not.toBeNull();
    expect(structure(el!)).toBe(inventory.structures[('#' + id) as keyof typeof inventory.structures]);
  });
}

chapterContracts(ids);
