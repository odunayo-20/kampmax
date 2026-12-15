import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  areaMapLink,
  cleanRadius,
  distanceLine,
  mapCoverageNote,
  availabilityText,
  cardFacts,
  chargeRows,
  contactProblem,
  describeHousingError,
  defaultSearchName,
  describeSearch,
  detailFacts,
  distanceText,
  inputFromLinkParam,
  inputFromSavedFilters,
  enquiryProblem,
  existingEnquiryId,
  factsText,
  freshnessText,
  memberSinceText,
  photosOf,
  placeText,
  rentParts,
  rentText,
  reportProblem,
  savedSearchFilters,
} from "./accommodation-text";

describe("listing page rules", () => {
  it("keeps only photos over a secure link", () => {
    const kept = photosOf([
      { url: "https://a/1.jpg", type: "IMAGE" },
      { url: "https://a/2.mp4", type: "VIDEO" },
      { url: "http://a/3.jpg", type: "IMAGE" },
    ]);
    expect(kept.length).toBe(1);
  });

  it("lists the charges that apply and the total", () => {
    const rows = chargeRows({ rent: 200000, cautionFee: 0, agencyFee: 20000, agreementFee: 0, otherCharges: 0, totalUpfront: 220000 });
    expect(rows.map((r) => r.label)).toEqual(["Rent", "Agency fee", "Total to pay up front"]);
    expect(rows[2]).toMatchObject({ value: "₦220,000", bold: true });
  });

  it("says when the agent last confirmed it is free, and since when they are an agent", () => {
    const now = Date.parse("2026-11-26T12:00:00Z");
    expect(availabilityText("2026-11-23T12:00:00Z", now)).toBe("Agent confirmed it is available 3 days ago");
    expect(availabilityText(null, now)).toBeNull();
    expect(memberSinceText("2025-03-10T00:00:00Z")).toBe("Agent since March 2025");
  });

  it("checks the enquiry, the contact choice and the report before sending", () => {
    expect(enquiryProblem("Hi")).toMatch(/at least 10/);
    expect(enquiryProblem("Is it still free next month?")).toBeNull();
    expect(contactProblem("PHONE", { phone: "" })).toMatch(/phone number/);
    expect(contactProblem("IN_APP", null)).toBeNull();
    expect(reportProblem("", "", ["FRAUD", "OTHER"])).toMatch(/Choose why/);
    expect(reportProblem("OTHER", "bad", ["FRAUD", "OTHER"])).toMatch(/Tell us a little/);
    expect(reportProblem("FRAUD", "", ["FRAUD", "OTHER"])).toBeNull();
    expect(existingEnquiryId({ data: { enquiryId: "3f2b1c4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f" } })).toBe("3f2b1c4e-1a2b-4c3d-8e9f-0a1b2c3d4e5f");
    expect(describeHousingError({ status: 409, message: "You already asked about this place." })).toBe("You already asked about this place.");
    expect(describeHousingError({ status: 500, message: "boom" })).toMatch(/didn't go through/);
  });
});

describe("accommodation text", () => {
  it("says the rent in words, not the server's code", () => {
    expect(rentText({ rentAmount: 250000, paymentFrequency: "PER_SEMESTER" })).toBe("₦250,000 a semester");
    expect(rentText({ rentAmount: 250000, paymentFrequency: "ANNUALLY" })).toBe("₦250,000 a year");
    expect(rentText({ rentAmount: 5000, paymentFrequency: "SOMETHING_NEW" })).toBe("₦5,000");
  });

  it("lists the area and the facts plainly", () => {
    expect(placeText({ neighbourhood: "Akoka", city: "Yaba", state: "Lagos" })).toBe("Akoka, Yaba, Lagos");
    expect(placeText({ neighbourhood: null, city: "Yaba", state: " " })).toBe("Yaba");
    expect(factsText({ bedrooms: 1, bathrooms: 1, furnishingStatus: "SEMI_FURNISHED" })).toBe("1 bed · 1 bath · Partly furnished");
    expect(factsText({ bedrooms: 0, bathrooms: 1, furnishingStatus: "UNKNOWN" })).toBe("Studio · 1 bath");
  });
});

describe("how a card and a listing page read (the app says the same)", () => {
  it("splits the price into a big amount and a small label", () => {
    expect(rentParts({ rentAmount: 250000, paymentFrequency: "ANNUALLY" }).per).toBe("a year");
    expect(rentParts({ rentAmount: 90000, paymentFrequency: "SOMETHING_NEW" }).per).toBeNull();
  });

  it("shows beds, baths and furnishing on a card, and Studio for no bedroom", () => {
    expect(cardFacts({ bedrooms: 2, bathrooms: 1, furnishingStatus: "FURNISHED" }).map((f) => f.text)).toEqual(["2 beds", "1 bath", "Furnished"]);
    expect(cardFacts({ bedrooms: 0, bathrooms: 2, furnishingStatus: "UNKNOWN" }).map((f) => f.text)).toEqual(["Studio", "2 baths"]);
    expect(cardFacts({ bedrooms: 1, bathrooms: 1, furnishingStatus: "UNFURNISHED" })[0].text).toBe("1 bed");
  });

  it("gives a listing page four fact tiles in a fixed order", () => {
    const tiles = detailFacts({ bedrooms: 0, bathrooms: 1, occupancyCapacity: 3, furnishingStatus: "SEMI_FURNISHED" });
    expect(tiles.map((t) => t.kind)).toEqual(["bed", "bath", "sleeps", "furnishing"]);
    expect(tiles.map((t) => t.value)).toEqual(["Studio", "1", "3", "Partly furnished"]);
  });

  it("says how far away a place is only when the server measured it", () => {
    expect(distanceText(null)).toBeNull();
    expect(distanceText(0.2)).toBe("200 m away");
    expect(distanceText(1.23)).toBe("1.2 km away");
    expect(distanceText(14.6)).toBe("15 km away");
  });
});

describe("trust on a card and a page", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");

  it("says how fresh the agent's confirmation is, short on a card and in full on a page", () => {
    expect(freshnessText(null, now)).toBeNull();
    expect(freshnessText("2026-12-15T08:00:00Z", now)).toBe("Confirmed today");
    expect(freshnessText("2026-12-10T08:00:00Z", now)).toBe("Confirmed 5 days ago");
    expect(availabilityText("2026-12-14T08:00:00Z", now)).toBe("Agent confirmed it is available yesterday");
    expect(availabilityText("nonsense", now)).toBeNull();
  });
});

describe("saved searches (the app says the same)", () => {
  it("keeps only what was chosen, and a link restores it", () => {
    const filters = savedSearchFilters({ text: " near   gate ", maxRent: "250000", bedrooms: "2", amenities: ["security"], verifiedOnly: true, sort: "price_asc" });
    expect(filters).toEqual({ q: "near gate", maxRent: 250000, bedrooms: 2, amenities: ["security"], verifiedOnly: true });
    expect(savedSearchFilters({ sort: "newest" })).toEqual({});
    const back = inputFromSavedFilters(filters);
    expect(back).toMatchObject({ maxRent: "250000", bedrooms: "2", amenities: ["security"], verifiedOnly: true });
    expect(inputFromLinkParam(JSON.stringify(filters)).amenities).toEqual(["security"]);
  });

  it("opens an empty search from a broken or hostile link", () => {
    expect(inputFromLinkParam("{not json")).toEqual({});
    expect(inputFromLinkParam(null)).toEqual({});
    const odd = inputFromSavedFilters({ maxRent: -5, bedrooms: "two", amenities: [1, "../x", "ok"], verifiedOnly: "yes" });
    expect(odd).toMatchObject({ maxRent: "", bedrooms: "", amenities: ["ok"], verifiedOnly: false });
  });

  it("reads a search as one line and gives it a usable name", () => {
    const line = describeSearch(
      { category: "student-hostel", maxRent: "250000", bedrooms: "2", amenities: ["security", "wifi"], campusId: "c1", verifiedOnly: true },
      { categories: [{ slug: "student-hostel", name: "Student Hostel" }], amenities: [{ slug: "security", name: "Security" }], campusName: "UNILAG" }
    );
    expect(line).toBe("Student Hostel · Under ₦250k · 2+ beds · Security · wifi · Near UNILAG · Verified only");
    expect(defaultSearchName("")).toBe("My search");
    expect(defaultSearchName("x".repeat(200)).length).toBeLessThanOrEqual(80);
  });

  it("counts each facility on the Filters button and ignores the default sort", () => {
    expect(activeFilterCount({})).toBe(0);
    expect(activeFilterCount({ sort: "newest" })).toBe(0);
    expect(activeFilterCount({ maxRent: "100000", amenities: ["a", "b"], verifiedOnly: true, sort: "price_asc" })).toBe(5);
  });

  it("keeps a walking distance only when a campus is chosen", () => {
    expect(cleanRadius({ campusId: "c1", radiusKm: "0.8" })).toBe("0.8");
    expect(cleanRadius({ campusId: undefined, radiusKm: "0.8" })).toBe("");
    expect(cleanRadius({ campusId: "c1", radiusKm: "99" })).toBe("");
    expect(describeSearch({ campusId: "c1", radiusKm: "0.8" }, { campusName: "UNILAG" })).toContain("10 min walk of UNILAG");
  });

  it("says how far a place is, as a walk when it is close", () => {
    expect(distanceLine(0.65)).toBe("650 m \u00b7 about 8 min walk");
    expect(distanceLine(3.2)).toBe("3.2 km away");
    expect(distanceLine(null)).toBeNull();
  });

  it("links to the area, never an address, and only with a position", () => {
    expect(areaMapLink({ latitude: 6.52, longitude: 3.37 })).toContain("query=6.52,3.37");
    expect(areaMapLink(null)).toBeNull();
  });

  it("says when the map is not showing everything", () => {
    expect(mapCoverageNote({ total: 5, mapped: 5, shown: 5 })).toBeNull();
    expect(mapCoverageNote({ total: 400, mapped: 400, shown: 300 })).toContain("newest 300 of 400");
    expect(mapCoverageNote({ total: 6, mapped: 5, shown: 5 })).toContain("1 place has no map position");
  });
});
