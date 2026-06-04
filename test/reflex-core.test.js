import test from "node:test";
import assert from "node:assert/strict";
import {
  buildChatMessages,
  compactProject,
  fallbackSuggestions,
  parseImprovementJson,
  sanitizeSuggestions
} from "../src/reflex-core.js";

test("compacts project context for AI prompts", () => {
  const compact = compactProject({
    name: "Launch plan",
    notes: [{ title: "Long note", body: "x".repeat(1000) }],
    tasks: [{ title: "Ship MVP", status: "doing" }]
  });
  assert.equal(compact.name, "Launch plan");
  assert.equal(compact.notes[0].body.length, 700);
  assert.equal(compact.tasks[0].status, "doing");
});

test("builds chat messages with project context", () => {
  const messages = buildChatMessages({ name: "Capstone" }, "What next?");
  assert.equal(messages.length, 2);
  assert.match(messages[0].content, /self-evolving/i);
  assert.match(messages[1].content, /Capstone/);
});

test("parses model JSON suggestions safely", () => {
  const suggestions = parseImprovementJson("Here:\n[{\"title\":\"Add rule\",\"type\":\"rule\",\"rationale\":\"x\",\"change\":\"y\",\"applyTo\":\"rule\"}]");
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].type, "rule");
});

test("parses wrapped model JSON suggestions", () => {
  const suggestions = parseImprovementJson("{\"suggestions\":[{\"title\":\"Add workflow\",\"type\":\"workflow\",\"rationale\":\"x\",\"change\":\"y\",\"applyTo\":\"workflow\"}]}");
  assert.equal(suggestions.length, 1);
  assert.equal(suggestions[0].applyTo, "workflow");
});

test("sanitizes invalid suggestion types", () => {
  const suggestions = sanitizeSuggestions([{ title: "Bad", type: "other", applyTo: "other", change: "x" }]);
  assert.equal(suggestions[0].type, "note");
  assert.equal(suggestions[0].applyTo, "note");
});

test("fallback suggestions are useful without AI", () => {
  const suggestions = fallbackSuggestions({ activity: [{ type: "friction", text: "bad answer" }] });
  assert.equal(suggestions.length, 3);
  assert.ok(suggestions.some((item) => item.type === "task"));
});
