import { writeFileSync } from 'node:fs';
import { finePieces } from '../../src/scene/armoireParts.ts';

/** Writes every piece of the armoire to one file for Blender: a line of JSON, then the numbers it describes. */
const file = process.argv[2];
if (!file) throw new Error('Say where to write the pieces');
const index: { part: string; vertices: number; triangles: number; sheet: boolean }[] = [];
const chunks: Uint8Array[] = [];
for (const [part, list] of Object.entries(finePieces()))
  for (const g of list) {
    const at = new Float32Array(g.attributes.position!.array);
    const corners = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: at.length / 3 }, (_, i) => i);
    // Leaves and scales are single sheets, so Blender must give them a thickness.
    const sheet = part !== 'oak' && ((g.type === 'BufferGeometry' && g.index !== null) || g.type === 'CircleGeometry');
    index.push({ part, vertices: at.length / 3, triangles: corners.length / 3, sheet });
    chunks.push(new Uint8Array(at.buffer), new Uint8Array(corners.buffer));
  }
writeFileSync(file, Buffer.concat([Buffer.from(`${JSON.stringify(index)}\n`), ...chunks]));
console.log(`Wrote ${index.length} pieces`);
