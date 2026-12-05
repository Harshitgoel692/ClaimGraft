const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
const { test } = require("node:test");
const { RequestContext } = require("../policy-service/node_modules/graftcode-context");
const { PolicyRuleCore } = require("../policy-service");

const originalToken = process.env.NODE_CALL_TOKEN;
const validToken = randomBytes(32).toString("base64url");
process.env.NODE_CALL_TOKEN = validToken;

function invokeWithHeaders(headers, callback) {
  return RequestContext.run({ getHeaders: () => headers }, callback);
}

const mutations = [
  [
    "recordAdjudication",
    () => PolicyRuleCore.recordAdjudication("CLM-0000", 0, 0, 0, "", "[]"),
  ],
  [
    "submitHospitalBill",
    () => PolicyRuleCore.submitHospitalBill("POL-882", "", "", "", 0, 1, "[]"),
  ],
  ["approveException", () => PolicyRuleCore.approveException("CLM-0000", 1, "")],
  ["waiveRoomRentCap", () => PolicyRuleCore.waiveRoomRentCap("POL-000")],
  ["resetDemoData", () => PolicyRuleCore.resetDemoData()],
];

test("all Node mutators reject a missing or invalid request token", async (t) => {
  for (const [name, mutate] of mutations) {
    await t.test(`${name} rejects missing headers`, () => {
      assert.throws(
        () => invokeWithHeaders({}, mutate),
        /Unauthorized Node mutation/,
      );
    });

    await t.test(`${name} rejects an invalid token`, () => {
      assert.throws(
        () => invokeWithHeaders({ "x-node-call-token": "invalid" }, mutate),
        /Unauthorized Node mutation/,
      );
    });
  }
});

test("Node mutators fail closed when the expected token is missing", () => {
  delete process.env.NODE_CALL_TOKEN;
  try {
    assert.throws(
      () =>
        invokeWithHeaders(
          { "x-node-call-token": validToken },
          () => PolicyRuleCore.submitHospitalBill("POL-882", "", "", "", 0, 1, "[]"),
        ),
      /Unauthorized Node mutation/,
    );
  } finally {
    process.env.NODE_CALL_TOKEN = validToken;
  }
});

test("a valid token authorizes a Node mutation", () => {
  const response = invokeWithHeaders(
    { "x-node-call-token": validToken },
    () =>
      PolicyRuleCore.submitHospitalBill(
        "POL-882",
        "Test Hospital",
        "Synthetic Test Patient",
        "Test Procedure",
        1000,
        1,
        JSON.stringify([
          {
            code: "TEST-1",
            description: "Synthetic test item",
            category: "ASSOCIATED_MEDICAL",
            billed: 1000,
          },
        ]),
      ),
  );

  assert.equal(JSON.parse(response).ok, true);
});

test.after(() => {
  if (originalToken === undefined) {
    delete process.env.NODE_CALL_TOKEN;
  } else {
    process.env.NODE_CALL_TOKEN = originalToken;
  }
});
