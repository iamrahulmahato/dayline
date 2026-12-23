import { describe, expect, it } from "vitest";
import { categoryFor } from "@/lib/category";

describe("task categories", () => {
  it.each([
    ["Call the dentist", "call"],
    ["Pay the electricity bill", "money"],
    ["Send the invoice to Ortega & Co", "money"],
    ["Reply to Maya about the venue", "mail"],
    ["Coffee with Priya", "food"],
    ["Dinner with Sam", "food"],
    ["Buy a birthday card", "shop"],
    ["Book train tickets to Leeds", "travel"],
    ["Renew the passport", "travel"],
    ["Morning run", "health"],
    ["Read The Overstory", "study"],
    ["Water the plants", "home"],
    ["Fix the bike light", "home"],
    ["Finish the quarterly report draft", "work"],
    ["Team planning", "work"],
    ["Think about it", "task"],
  ])("%s is %s", (title, category) => {
    expect(categoryFor(title)).toBe(category);
  });

  it("matches whole words only", () => {
    expect(categoryFor("Recall the details")).toBe("task");
    expect(categoryFor("Prepay nothing")).toBe("task");
  });
});
