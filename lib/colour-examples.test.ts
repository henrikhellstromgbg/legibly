import test from "node:test";
import assert from "node:assert/strict";
import { COLOUR_EXAMPLES } from "./colour-examples.ts";
import {
  buildPalette,
  checkPalette,
  contrastPair,
  formatHex,
  parseColour,
  suggestContrast,
} from "./colour.ts";
import { analyseVisionPalette } from "./colour-distinction.ts";

test("shared colour examples retain the existing exact inputs and calculator behaviour", () => {
  const { contrast, contrastFixer, legacyContrast } = COLOUR_EXAMPLES;
  assert.equal(contrast.foreground, "#8A8A8A");
  assert.equal(
    contrastPair(contrast.foreground, contrast.background, contrast.canvas).aa,
    false,
  );
  assert.ok(
    contrastPair(legacyContrast.foreground, legacyContrast.background).ratio >
      4.5,
  );
  const fixed = suggestContrast({
    ...contrast,
    foreground: contrastFixer.foreground,
    lock: "background",
    target: 4.5,
  });
  assert.ok(fixed);
  assert.equal(COLOUR_EXAMPLES.brand, "#2EC27E");
  assert.equal(buildPalette(COLOUR_EXAMPLES.brand).colours.accent, "#2ec27e");
  assert.equal(checkPalette([...COLOUR_EXAMPLES.palette]).pairs.length, 10);
  assert.equal(formatHex(COLOUR_EXAMPLES.conversion), "#005fcccc");
  const result = analyseVisionPalette(
    COLOUR_EXAMPLES.visionPalette.map(parseColour),
  );
  const warning = result.warnings.find(
    (item) => item.first === 0 && item.second === 1 && item.type === "deutan",
  )!;
  assert.ok(warning);
  assert.ok(Math.abs(warning.normalDistance - 0.3058903036879166) < 1e-12);
  assert.ok(Math.abs(warning.simulatedDistance - 0.0679943986072564) < 1e-12);
});
