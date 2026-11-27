import {test} from "node:test";
import assert from "node:assert/strict";
import {backgroundErrorEvidence} from "./background-error";

test("background diagnostics find safe database codes inside wrapped errors", () => {
  const cause = Object.assign(new Error("private database detail"), {code: "42501", query: "private SQL"});
  const wrapped = new Error("query and patient parameters", {cause});
  assert.deepEqual(backgroundErrorEvidence(wrapped), {
    errorType: "Error", errorCategory: "database_permission", databaseCode: "42501",
  });
});

test("background diagnostics retain TypeError without claiming an underlying database cause", () => {
  assert.deepEqual(backgroundErrorEvidence(new TypeError("private contents")), {
    errorType: "TypeError", errorCategory: "unclassified",
  });
});

test("background diagnostics exclude arbitrary names, codes, messages, stacks and SQL", () => {
  const error = Object.assign(new Error("patient-private-message"), {
    name: "patient-private-name", code: "patient-private-code", query: "private SQL", parameters: ["secret"],
  });
  const evidence = backgroundErrorEvidence(error);
  assert.deepEqual(evidence, {errorType: "unknown", errorCategory: "unclassified"});
  assert.equal(JSON.stringify(evidence).includes("private"), false);
});

test("background diagnostics classify a bounded list of network failures", () => {
  assert.deepEqual(backgroundErrorEvidence(Object.assign(new Error("host and credentials"), {code: "ECONNRESET"})), {
    errorType: "Error", errorCategory: "connection", connectionCode: "ECONNRESET",
  });
});

test("background diagnostics terminate for cyclic, deep and non-error causes", () => {
  const cycle: {cause?: unknown} = {};
  cycle.cause = cycle;
  assert.equal(backgroundErrorEvidence(cycle).errorCategory, "unclassified");
  let deep: unknown = {code: "42P01"};
  for (let i = 0; i < 8; i++) deep = {cause: deep};
  assert.equal(backgroundErrorEvidence(deep).errorCategory, "unclassified");
  for (const value of [null, undefined, "private", 5, {}]) {
    assert.deepEqual(backgroundErrorEvidence(value), {errorType: "unknown", errorCategory: "unclassified"});
  }
});

test("background diagnostics never mistake inherited property names for known database codes", () => {
  assert.equal(backgroundErrorEvidence({code: "constructor"}).errorCategory, "unclassified");
  assert.equal(backgroundErrorEvidence({code: "toString"}).errorCategory, "unclassified");
});

test("code-less pg driver failures are classified through wrappers without leaking messages",()=>{
  for(const [message,category] of [
    ["timeout exceeded when trying to connect","database_pool_timeout"],
    ["Connection terminated due to connection timeout","database_connection_timeout"],
    ["timeout expired","database_connection_timeout"],
    ["Connection terminated unexpectedly","database_connection"],
    ["Connection terminated","database_connection"],
    ["Query read timeout","database_query_timeout"],
  ]){
    const evidence=backgroundErrorEvidence(new Error("SQL and secret parameters",{cause:new Error(message)}));
    assert.equal(evidence.errorCategory,category);
    assert.equal(JSON.stringify(evidence).includes(message!),false);
    assert.equal(JSON.stringify(evidence).includes("secret"),false);
  }
});

test("driver messages require exact matches and deeper codes take precedence",()=>{
  assert.equal(backgroundErrorEvidence(new Error("Query read timeout: patient private")).errorCategory,"unclassified");
  assert.equal(backgroundErrorEvidence(new Error("constructor")).errorCategory,"unclassified");
  const error=new Error("Connection terminated",{cause:{code:"42501"}});
  assert.equal(backgroundErrorEvidence(error).errorCategory,"database_permission");
});
