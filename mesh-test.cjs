// Usage: node mesh-test.cjs [model.stl ...]
// With no arguments, test the signal and geometry code embedded in DataClay.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function inspect(bytes) {
  assert(bytes.length >= 84, 'Truncated STL header');
  const count = bytes.readUInt32LE(80);
  assert(count > 0 && bytes.length === 84 + 50 * count, 'Invalid binary STL length');

  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  const vertices = new Map();
  const edges = new Map();
  let volume = 0;
  let missingNormals = 0;

  function vector(offset) {
    const xyz = [0, 4, 8].map(i => bytes.readFloatLE(offset + i));
    assert(xyz.every(Number.isFinite), 'Non-finite vector at byte ' + offset);
    return xyz;
  }

  function vertex(p) {
    // Match the exact coordinates stored in the STL, including +0 and -0 as equals.
    const key = p.join(',');
    if (!vertices.has(key)) {
      vertices.set(key, vertices.size);
      for (let i = 0; i < 3; i++) {
        low[i] = Math.min(low[i], p[i]);
        high[i] = Math.max(high[i], p[i]);
      }
    }
    return vertices.get(key);
  }

  function edge(a, b, face) {
    const key = a < b ? a + '/' + b : b + '/' + a;
    const direction = a < b ? 1 : -1;
    const previous = edges.get(key);
    if (previous === undefined) {
      edges.set(key, direction);
    } else {
      assert(previous !== 0, 'More than two faces on edge ' + key + ' at face ' + face);
      assert(previous === -direction, 'Mismatched winding at face ' + face);
      edges.set(key, 0);
    }
  }

  for (let i = 0; i < count; i++) {
    const pos = 84 + 50 * i;
    const n = vector(pos);
    const a = vector(pos + 12), b = vector(pos + 24), c = vector(pos + 36);
    const u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]);
    const nx = u[1] * v[2] - u[2] * v[1];
    const ny = u[2] * v[0] - u[0] * v[2];
    const nz = u[0] * v[1] - u[1] * v[0];
    assert(nx || ny || nz, 'Degenerate face ' + i);
    if (n.some(x => x !== 0)) {
      assert(nx * n[0] + ny * n[1] + nz * n[2] > 0, 'Reversed normal at face ' + i);
    } else {
      missingNormals++;
    }
    volume += (a[0] * nx + a[1] * ny + a[2] * nz) / 6;
    const x = vertex(a), y = vertex(b), z = vertex(c);
    edge(x, y, i);
    edge(y, z, i);
    edge(z, x, i);
  }

  let openEdges = 0;
  for (const state of edges.values()) if (state !== 0) openEdges++;
  assert.equal(openEdges, 0, 'Open boundary edges: ' + openEdges);
  assert(Number.isFinite(volume) && volume > 0, 'Non-positive signed volume');
  const size = high.map((x, i) => x - low[i]);
  assert(size.every(x => x > 0), 'Flat bounding box');
  return { count, size, low, high, volume, missingNormals, euler: vertices.size - edges.size + count };
}

function report(name, bytes, height) {
  const { count, size, volume, missingNormals, euler } = inspect(bytes);
  if (height !== undefined) {
    assert(size.some(d => Math.abs(d - height) < 0.001), 'Unexpected vase height');
    assert.equal(euler, 2, 'Expected a closed vase with no handles');
  }
  const dims = size.map(d => d.toFixed(2)).join(' x ');
  const note = missingNormals ? ', absent normals ' + missingNormals : '';
  console.log('PASS ' + name + ' | ' + count + ' faces | ' + dims + ' mm | ' +
    volume.toFixed(2) + ' mm³ | Euler ' + euler + note);
}

function loadApp() {
  const htmlPath = ['index.html', '../outputs/DataClay/index.html']
    .map(file => path.resolve(__dirname, file)).find(file => fs.existsSync(file));
  assert(htmlPath, 'Could not find DataClay/index.html');
  const html = fs.readFileSync(htmlPath, 'utf8');
  const scripts = new Map();
  for (const match of html.matchAll(/<script\b[^>]*\bid\s*=\s*["'](signals|geometry|threeMF)["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    scripts.set(match[1], match[2]);
  }
  assert(scripts.has('geometry') && scripts.has('signals'), 'Missing geometry or signals script');
  const source = [scripts.get('geometry'), scripts.get('signals'), scripts.get('threeMF'),
    ';({ makeMesh, binarySTL, textProfile, audioProfile, demoAudio, photoProfile, dateProfile, parseCSV, export3MF })'].join('\n');
  return vm.runInNewContext(source, { TextEncoder, TextDecoder });
}

function checkApp() {
  const { makeMesh, binarySTL, textProfile, audioProfile, demoAudio, photoProfile, dateProfile, parseCSV, export3MF } = loadApp();
  function profile(result) {
    const values = Array.from(result.values);
    assert.equal(values.length, 52, 'Expected 52 bins');
    assert(values.every(n => Number.isFinite(n) && n >= 0 && n <= 100), 'Invalid profile values');
    return values;
  }
  const message = 'Clay, light, and water. 陶土、光与水。';
  const text = profile(textProfile(message));
  const otherText = profile(textProfile('A different form. 另一种形状。'));
  assert.deepEqual(text, profile(textProfile(message)), 'Inconsistent text profile');
  assert.notDeepEqual(text, otherText, 'Text has no effect');

  const { channels, sampleRate } = demoAudio();
  const demo = audioProfile(channels, sampleRate);
  const sound = profile(demo);
  assert.deepEqual(sound, profile(audioProfile(channels, sampleRate)), 'Inconsistent audio profile');
  // Put an identical pulse near opposite ends of two recordings.
  const pulse = new Float32Array(sampleRate);
  for (let i = 0; i < sampleRate / 5; i++) pulse[i] = i % 2 ? 0.25 : -0.25;
  const early = profile(audioProfile([pulse], sampleRate));
  const late = profile(audioProfile([pulse.slice().reverse()], sampleRate));
  assert.notDeepEqual(early, late, 'Audio timing has no effect');
  assert.throws(() => audioProfile([new Float32Array(sampleRate)], sampleRate),
    'Silent recordings should be rejected');
  console.log('PASS deterministic profiles, distinct text and audio, silence rejection');

  // The timeline stays at 52 bars even when the mesh uses more samples.
  // Swapping adjacent loud and quiet intervals should change the model
  // even when every pair has the same average loudness.
  const rate = 5200;
  const take = seconds => Float32Array.from({length:seconds*rate},
    (_, i) => (i % 2 ? 1 : -1) * (Math.floor(i/1000) % 2 ? .8 : .15));
  const full = take(20);
  const a = audioProfile([full], rate);
  const b = audioProfile([full.slice().reverse()], rate);
  for (const [clip, bins] of [[demo,52], [audioProfile([take(12)],rate),72], [a,104]]) {
    profile(clip);
    assert.equal(clip.profile.length, bins);
    assert(clip.profile.every(v => Number.isFinite(v) && v >= 0 && v <= 100));
  }
  assert.deepEqual(profile(a),profile(b));
  const voice = (clip,gain) => makeMesh(clip.profile, 1, 31, 116, 'audio', gain).positions;
  assert.notDeepEqual(voice(a,.96),voice(b,.96));
  assert.deepEqual(voice(a,0),voice(b,0));
  console.log('PASS adaptive audio detail, fixed timeline and zero intensity');

  const birthday = profile(dateProfile('2024-02-29', 'birthday'));
  const pair = profile(dateProfile('2024-02-29', 'anniversary'));
  assert(birthday.every((v, i) => Math.abs(v + pair[i] - 100) < 1e-8));
  assert.notDeepEqual(birthday, profile(dateProfile('2024-02-28', 'birthday')));
  assert.throws(() => dateProfile('2023-02-29', 'birthday'));
  const photo = photoProfile([255,0,0,255, 0,0,0,0, 0,0,255,255, 0,0,0,0], 2, 2);
  assert.equal(photo.stops.length, 7);
  assert.equal(photo.stops[0], '#0000FF');
  assert.equal(photo.stops[6], '#FF0000');
  const table = parseCSV('Day,Steps,Minutes\nMon,10,4\nTue,,2\nWed,50,1');
  assert.equal(table.columns.length, 2);
  const steps = profile(table.columns[0]);
  assert(steps[0] < steps[25] && steps[25] < steps[51]);
  assert.deepEqual(steps, profile(parseCSV('10\n30\n50').columns[0]));
  assert.throws(() => parseCSV('Missing\nabc\ndef'));
  console.log('PASS date validation, complementary curves, photo orientation, CSV interpolation');

  // Test all three color indices on an oriented tetrahedron with a red ramp.
  const lut = Uint8Array.from({length: 768}, (_, i) => i % 3 ? 0 : i / 3);
  const threeMF = Buffer.from(export3MF({
    positions: [0,0,0, 1,0,0, 0,1,1, 0,0,2],
    indices: [0,2,1, 0,1,3, 1,2,3, 2,0,3]
  }, lut, 2));
  assert.equal(threeMF.readUInt32LE(0), 0x04034b50);
  assert.equal(threeMF.readUInt32LE(threeMF.length - 22), 0x06054b50);
  for (const part of ['3D/3dmodel.model', '<m:colorgroup', '#FF0000', 'p1="0" p2="128" p3="0"', 'p1="0" p2="0" p3="255"'])
    assert(threeMF.includes(part), 'Missing 3MF data ' + part);
  console.log('PASS 3MF package markers, color group and per-corner indices');

  function exportModel(input, mode, style = 0, twist = 55, height = 120) {
    return Buffer.from(binarySTL(makeMesh(input, style, twist, height, mode)));
  }
  const textModel = exportModel(text, 'profile');
  assert(textModel.equals(exportModel(text, 'profile')), 'Inconsistent STL export');
  assert(!textModel.equals(exportModel(otherText, 'profile')), 'Text has no effect on geometry');
  assert(!exportModel(early, 'profile').equals(exportModel(late, 'profile')),
    'Audio timing has no effect on geometry');
  report('text', textModel, 120);
  report('audio', exportModel(demo.profile, 'audio', 1, 75, 140), 140);
  report('long audio', exportModel(a.profile, 'audio', 1, 31, 116), 116);
  report('photo', exportModel(profile(photo), 'profile'), 120);
  report('birthday', exportModel(birthday, 'profile'), 120);
  report('CSV', exportModel(steps, 'profile'), 120);

  const testCases = [
    [Array.from({ length: 52 }, (_, i) => i<26?20:94), 'draw', 0, 15, 116],
    [Array(52).fill(0), 'git', 0, 0, 80],
    [Array.from({ length: 52 }, (_, i) => (i * 17) % 29), 'git', 1, 55, 120],
    [Array.from({ length: 52 }, (_, i) => i % 2 ? 500 : 0), 'git', 2, 110, 160],
    [Array.from({ length: 52 }, (_, i) => i % 2 ? 100 : 0), 'profile', 2, 110, 80],
  ];
  for (const [values, mode, style, twist, height] of testCases) {
    const bytes = exportModel(values, mode, style, twist, height);
    report(mode + ', style ' + style, bytes, height);
  }
}

const files = process.argv.slice(2);
if (files.length) {
  for (const file of files) report(file, fs.readFileSync(file));
} else {
  checkApp();
}
