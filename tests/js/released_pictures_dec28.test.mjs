// Card pictures released while a screen still points at them get a stand-in (anime style on a Pixel 10, Discord Dec 28).
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => vi.unstubAllGlobals());

describe("released card pictures", () => {
  it("shows the stand-in where a released picture would be broken", async () => {
    let onError;
    vi.stubGlobal("document", {
      addEventListener: (_type, listener) => (onError = listener),
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.resetModules();
    const { releasePicture } =
      await import("../../android/web/src/cards/released-pictures.js");
    releasePicture("blob:old", () => "assets/cards/1.jpg");
    const picture = (src) => ({
      tagName: "IMG",
      src,
      getAttribute: () => src,
    });
    const broken = picture("blob:old"),
      other = picture("assets/cards/2.jpg");
    onError({ target: broken });
    onError({ target: other });
    expect(broken.src).toBe("assets/cards/1.jpg");
    expect(other.src).toBe("assets/cards/2.jpg");
  });
});
