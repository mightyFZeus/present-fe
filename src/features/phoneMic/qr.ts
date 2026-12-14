// Version 3-L, byte mode, one Reed-Solomon block, mask 0.
// Keep the pairing code local. Longer development URLs use manual entry.
export function pairingQR(url: string): string | undefined {
  const bytes = new TextEncoder().encode(url);
  if (bytes.length > 53) return;
  const bits: number[] = [];
  function append(value: number, width: number) {
    for (let i = width - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  }
  append(4, 4);
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);
  append(0, 4);
  for (let pad = 0; bits.length < 440; pad++) append(pad % 2 ? 0x11 : 0xec, 8);

  function multiply(a: number, b: number) {
    let result = 0;
    while (b) {
      if (b & 1) result ^= a;
      b >>= 1;
      a = (a << 1) ^ ((a & 128) ? 0x11d : 0);
    }
    return result;
  }
  const generator = [1];
  for (let i = 0, root = 1; i < 15; i++, root = multiply(root, 2)) {
    generator.push(0);
    for (let j = generator.length - 1; j > 0; j--) {
      generator[j] ^= multiply(generator[j - 1], root);
    }
  }
  const parity = Array<number>(15).fill(0);
  for (let i = 0; i < 440; i += 8) {
    const byte = bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0);
    const factor = byte ^ parity.shift()!;
    parity.push(0);
    for (let j = 0; j < 15; j++) parity[j] ^= multiply(generator[j + 1], factor);
  }
  for (const byte of parity) append(byte, 8);

  const size = 29;
  const matrix = Array.from({ length: size }, () => Array<boolean | undefined>(size));
  const set = (x: number, y: number, dark: boolean) => {
    if (matrix[y] && x >= 0 && x < size) matrix[y][x] = dark;
  };
  for (let i = 0; i < size; i++) {
    set(i, 6, i % 2 === 0);
    set(6, i, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [25, 3], [3, 25], [22, 22]]) {
    const alignment = cx === 22;
    const radius = alignment ? 2 : 4;
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        const d = Math.max(Math.abs(x), Math.abs(y));
        set(cx + x, cy + y, alignment ? d !== 1 : d !== 2 && d !== 4);
      }
    }
  }
  for (let i = 0; i < 15; i++) {
    const dark = !!(0x77c4 & (1 << i));
    set(i <= 7 ? 8 : i === 8 ? 7 : 14 - i, i < 6 ? i : i === 6 ? 7 : 8, dark);
    set(i < 8 ? size - 1 - i : 8, i < 8 ? 8 : size - 15 + i, dark);
  }
  set(8, size - 8, true);
  let index = 0;
  let upward = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let row = 0; row < size; row++) {
      const y = upward ? size - 1 - row : row;
      for (const x of [right, right - 1]) {
        if (matrix[y][x] === undefined) set(x, y, !!bits[index++] !== ((x + y) % 2 === 0));
      }
    }
    upward = !upward;
  }
  let path = "";
  matrix.forEach((row, y) => row.forEach((dark, x) => {
    if (dark) path += "M" + (x + 4) + " " + (y + 4) + "h1v1h-1z";
  }));
  return path;
}
