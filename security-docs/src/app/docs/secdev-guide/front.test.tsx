import { expect, test } from 'bun:test';
import { renderedPage, chapterContracts, structure, inventory } from './fidelity-helpers';

const ids = [
  's1', 's2', 's3', 's4', 's5', 's6', 's7', 's8', 's9', 's10',
  's11', 's12', 's13', 's14', 's15', 's16', 's17', 's18', 's19', 's20',
];

for (const id of ids) {
  test(`${id}: fixed complete source structure survives without originals`, async () => {
    const el = (await renderedPage()).getElementById(id);
    expect(el).not.toBeNull();
    expect(structure(el!)).toBe(inventory.structures[('#' + id) as keyof typeof inventory.structures]);
  });
}

chapterContracts(ids);
