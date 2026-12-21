// @ts-check
/**
 * Writes e2e/fixtures/box.glb: a plain box for the 3D browser tests, 1 × 1 × 1 in glTF's y-up
 * axes, standing on y = 0 and centred on x = z = 0. The test tileset (e2e/support.ts) scales and
 * places it, so one file serves every test building.
 *
 *   node scripts/make-test-box.mjs
 */
import { writeFileSync } from 'node:fs';

/** @typedef {[number, number, number]} Vec */

/** Each face: its outward normal, then two edges whose cross product is that normal. */
/** @type {[Vec, Vec, Vec][]} */
const faces = [
  [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [0, 0, 1],
    [1, 0, 0],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [0, 1, 0],
    [1, 0, 0],
  ],
];

const positions = [];
const normals = [];
const indices = [];
for (const [[nx, ny, nz], [ux, uy, uz], [vx, vy, vz]] of faces) {
  const base = positions.length / 3;
  // Counter-clockwise seen from outside, since u × v = n.
  for (const [su, sv] of /** @type {[number, number][]} */ ([
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ])) {
    positions.push(
      0.5 * (nx + su * ux + sv * vx),
      0.5 + 0.5 * (ny + su * uy + sv * vy),
      0.5 * (nz + su * uz + sv * vz),
    );
    normals.push(nx, ny, nz);
  }
  indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

const bin = Buffer.concat([
  Buffer.from(new Float32Array(positions).buffer),
  Buffer.from(new Float32Array(normals).buffer),
  Buffer.from(new Uint16Array(indices).buffer),
]);
const vertexBytes = positions.length * 4;
const gltf = {
  asset: { version: '2.0', generator: 'moon-map scripts/make-test-box.mjs' },
  scene: 0,
  scenes: [{ nodes: [0] }],
  nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
  materials: [
    {
      pbrMetallicRoughness: {
        baseColorFactor: [1, 1, 1, 1],
        metallicFactor: 0,
        roughnessFactor: 1,
      },
    },
  ],
  buffers: [{ byteLength: bin.length }],
  bufferViews: [
    { buffer: 0, byteOffset: 0, byteLength: vertexBytes, target: 34962 },
    { buffer: 0, byteOffset: vertexBytes, byteLength: vertexBytes, target: 34962 },
    { buffer: 0, byteOffset: 2 * vertexBytes, byteLength: indices.length * 2, target: 34963 },
  ],
  accessors: [
    {
      bufferView: 0,
      componentType: 5126,
      count: positions.length / 3,
      type: 'VEC3',
      min: [-0.5, 0, -0.5],
      max: [0.5, 1, 0.5],
    },
    { bufferView: 1, componentType: 5126, count: normals.length / 3, type: 'VEC3' },
    { bufferView: 2, componentType: 5123, count: indices.length, type: 'SCALAR' },
  ],
};

/**
 * A GLB chunk: length, type, data padded to 4 bytes.
 * @param {Buffer} data
 * @param {number} type
 * @param {number} pad
 */
function chunk(data, type, pad) {
  const padded = Buffer.concat([data, Buffer.alloc((4 - (data.length % 4)) % 4, pad)]);
  const header = Buffer.alloc(8);
  header.writeUInt32LE(padded.length, 0);
  header.writeUInt32LE(type, 4);
  return Buffer.concat([header, padded]);
}

const body = Buffer.concat([
  chunk(Buffer.from(JSON.stringify(gltf)), 0x4e4f534a, 0x20),
  chunk(bin, 0x004e4942, 0),
]);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0); // "glTF"
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + body.length, 8);
const out = new URL('../e2e/fixtures/box.glb', import.meta.url);
writeFileSync(out, Buffer.concat([header, body]));
console.log(`Wrote ${out.pathname.split('/').slice(-3).join('/')} (${12 + body.length} bytes)`);
