import { expect, test } from 'bun:test';
import { renderedPage, chapterContracts, structure, inventory } from './fidelity-helpers';

const ids = [
  's41', 's42', 's43', 's44', 's45', 's46', 's47', 's48',
  's49', 's50', 's51', 's52', 's53', 's54', 's55', 's56',
];

for (const id of ids) {
  test(`${id}: fixed complete source structure survives without originals`, async () => {
    const el = (await renderedPage()).getElementById(id);
    expect(el).not.toBeNull();
    expect(structure(el!)).toBe(inventory.structures[('#' + id) as keyof typeof inventory.structures]);
  });
}

chapterContracts(ids);
