// The Little Baker and the Leaning Loaf
// Entry for make.fun: "One Image: A Friendly Robot Trying to Bake Bread"
// Copies the bundled 1024x1024 entry.png to $MAKEFUN_OUTPUT_DIR/entry.png
// (default /output), verifying PNG signature, IHDR dimensions, and that the
// copy is byte-identical via sha256. Node.js standard library only.

import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
const destination = join(outputDir, "entry.png");

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function checkPng(path: string): { width: number; height: number; bytes: number } {
  const data = readFileSync(path);
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < signature.length; i++) {
    if (data[i] !== signature[i]) throw new Error(`${path} is not a PNG (bad signature)`);
  }
  // IHDR chunk starts at byte 8: length(4) + "IHDR"(4) + width(4) + height(4)
  if (data.toString("ascii", 12, 16) !== "IHDR") throw new Error(`${path} has no IHDR chunk`);
  const width = data.readUInt32BE(16);
  const height = data.readUInt32BE(20);
  if (width !== 1024 || height !== 1024) {
    throw new Error(`entry.png must be exactly 1024x1024, got ${width}x${height}`);
  }
  if (data.length > 1048576) {
    throw new Error(`entry.png must be <= 1 MiB, got ${data.length} bytes`);
  }
  // A whole PNG ends with the IEND chunk; reject truncated files the gate would refuse.
  if (data.toString("ascii", data.length - 8, data.length - 4) !== "IEND") {
    throw new Error(`${path} is truncated (no IEND chunk)`);
  }
  return { width, height, bytes: data.length };
}

if (!existsSync(source)) throw new Error(`missing bundled image: ${source}`);
const info = checkPng(source);
mkdirSync(outputDir, { recursive: true });
copyFileSync(source, destination);

const srcHash = sha256(source);
const dstHash = sha256(destination);
if (srcHash !== dstHash) throw new Error("copy verification failed: sha256 mismatch");
checkPng(destination);

console.log(
  `entry.png ${info.width}x${info.height} ${statSync(destination).size} bytes sha256=${dstHash} -> ${destination}`
);
