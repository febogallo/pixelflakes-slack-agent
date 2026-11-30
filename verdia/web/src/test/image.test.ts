import { describe, expect, it } from "vitest";
import { assertAcceptableImage, fitWithin, ImageInputError, MAX_EDGE, MAX_INPUT_BYTES } from "../lib/image";

describe("image limits", () => {
  it("downscales the longest edge to <= 1568 px", () => {
    expect(fitWithin(4000, 3000, MAX_EDGE)).toEqual({ width: 1568, height: 1176 });
    expect(fitWithin(800, 600, MAX_EDGE)).toEqual({ width: 800, height: 600 });
  });
  it("rejects non-images, empty and oversized files before decoding", () => {
    expect(() => assertAcceptableImage(new Blob(["x"], { type: "application/pdf" }))).toThrow(ImageInputError);
    expect(() => assertAcceptableImage(new Blob([], { type: "image/jpeg" }))).toThrow(ImageInputError);
    const big = { type: "image/jpeg", size: MAX_INPUT_BYTES + 1 } as Blob;
    expect(() => assertAcceptableImage(big)).toThrow(ImageInputError);
    expect(() => assertAcceptableImage(new Blob(["abc"], { type: "image/jpeg" }))).not.toThrow();
    expect(() => assertAcceptableImage(new Blob(["abc"]))).not.toThrow(); // some pickers give no type
  });
});
