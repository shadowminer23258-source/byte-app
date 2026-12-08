import { test } from "node:test";
import assert from "node:assert/strict";
import { classify, extractHashtags, FALLBACK_BOARD } from "./classify.ts";

test("never matches 'ai' inside ordinary words", () => {
  for (const text of [
    "She said she would wait, again and again, against all odds",
    "I'm afraid the train was delayed in Spain",
    "Maintain the chain, then explain it",
  ]) {
    assert.notEqual(classify({ text }), "ai", text);
  }
  assert.equal(classify({ text: "She said she would wait again" }), FALLBACK_BOARD);
});

test("recognizes real AI posts", () => {
  assert.equal(classify({ text: "Made this short with Midjourney and Kling" }), "ai");
  assert.equal(classify({ text: "AI generated music video, wild" }), "ai");
  assert.equal(classify({ text: "testing a new model", tags: ["aiart"] }), "ai");
  assert.equal(classify({ text: "fun with machine learning" }), "ai");
});

test("lowercase 'ai' interjection is not AI", () => {
  assert.notEqual(classify({ text: "ai que lindo esse gatinho" }), "ai");
});

test("'art' only on word boundaries and not in 'state of the art'", () => {
  assert.notEqual(classify({ text: "Let's start the party" }), "art");
  assert.equal(classify({ text: "state of the art GPU unboxing" }), "gear");
  assert.equal(classify({ text: "speedpaint of my oc #digitalart" }), "art");
  assert.notEqual(classify({ text: "martial arts training" }), "art");
});

test("specific boards", () => {
  assert.equal(classify({ text: "any% speedrun of Hollow Knight #gaming" }), "gaming");
  assert.equal(classify({ text: "my cat doing zoomies at 3pm" }), "pets");
  assert.equal(classify({ text: "Official trailer for the new A24 film" }), "movies");
  assert.equal(classify({ text: "POV: you're the group chat at 2am", tags: ["skit"] }), "skits");
  assert.equal(classify({ text: "tingles and soft spoken tapping #asmr" }), "asmr");
  assert.equal(classify({ text: "sourdough recipe that finally worked" }), "food");
  assert.equal(classify({ text: "leg day, new deadlift personal record" }), "fitness");
  assert.equal(classify({ text: "storm chasing a tornado in Kansas" }), "field");
  assert.equal(classify({ text: "a hummingbird at the bird feeder" }), "nature");
  assert.equal(classify({ text: "storytime: so this happened at work" }), "stories");
  assert.equal(classify({ text: "Season finale of Severance tonight" }), "tv");
  assert.equal(classify({ text: "new choreography, dance challenge" }), "dance");
});

test("alt text and hashtags count", () => {
  assert.equal(classify({ text: "look at this", alt: "a golden retriever puppy catching a ball" }), "pets");
  assert.equal(classify({ text: "new one #perfectloop" }), "loops");
});

test("Loopable Stuff is only the fallback", () => {
  assert.equal(classify({ text: "wow" }), "cuts");
  assert.equal(classify({ text: "" }), "cuts");
  assert.equal(classify({ text: "check this out, wild" }), "cuts");
});

test("a source hint lifts a weak match but not over a strong one", () => {
  assert.equal(classify({ text: "watch this", hint: "skits" }), "skits");
  assert.equal(classify({ text: "my dog and my cat #catsofbluesky", hint: "gaming" }), "pets");
});

test("extracts hashtags", () => {
  assert.deepEqual(extractHashtags("hi #Gaming and #art_daily, not a#tag"), ["gaming", "art_daily"]);
});
