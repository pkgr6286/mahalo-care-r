import test from "node:test";
import assert from "node:assert/strict";
import { mergeRecords } from "./merge-records.ts";
test("server-confirmed signatures replace a draft immediately, with no duplicate", () => {
  const old = [{ id: "a", status: "draft" }, { id: "b", status: "draft" }];
  const signed = { id: "a", status: "signed" };
  assert.deepEqual(mergeRecords(old, [signed]), [signed, old[1]]);
  assert.equal(old[0].status, "draft");
});
test("confirmed new rows are inserted once and replay is idempotent", () => {
  const old = [{ id: "a" }];
  const rows = [{ id: "b" }, { id: "b" }];
  const first = mergeRecords(old, rows);
  assert.deepEqual(first, [{ id: "b" }, { id: "a" }]);
  assert.deepEqual(mergeRecords(first, rows), first);
});
test("when a response repeats an id, the last confirmed value wins", () => {
  assert.deepEqual(mergeRecords([], [{ id: "a", status: "draft" }, { id: "a", status: "signed" }]), [{ id: "a", status: "signed" }]);
});
