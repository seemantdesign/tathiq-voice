import { describe, expect, it } from "vitest";
import { fromAzureText } from "./azure";

describe("text from Azure's listening", () => {
  it("puts back an 'Oh' that was written as a zero", () => {
    expect(fromAzureText("0I forgot to mention I had typhoid")).toBe(
      "Oh, I forgot to mention I had typhoid",
    );
    expect(fromAzureText("Yes 0okay")).toBe("Yes Oh, okay");
  });

  it("leaves real numbers alone", () => {
    expect(fromAzureText("34.")).toBe("34.");
    expect(fromAzureText("In 2010 I had dengue")).toBe("In 2010 I had dengue");
    expect(fromAzureText("0 days")).toBe("0 days");
  });
});
