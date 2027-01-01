const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");

const html = fs.readFileSync(
  path.join(__dirname, "../index.html"),
  "utf8"
);

// HTML内の実際の関数を取り出す
function loadFunction(name) {
  const pattern = new RegExp(
    `function ${name}\\s*\\([^)]*\\)\\s*\\{[\\s\\S]*?\\n\\}`,
    "m"
  );

  const match = html.match(pattern);

  assert.ok(match, `${name} が index.html に存在すること`);

  const context = {};
  vm.runInNewContext(
    `${match[0]}; this.result = ${name};`,
    context
  );

  return context.result;
}

const roomId = loadFunction("roomId");
const parseRoom = loadFunction("parseRoom");
const clamp = loadFunction("clamp");

test("区画IDを正しく生成する", () => {
  assert.equal(roomId(1, 0, 0), "1-0-0");
  assert.equal(roomId(5, 3, 4), "5-3-4");
});

test("区画IDを正しく分解する", () => {
  assert.deepEqual(
    { ...parseRoom("3-2-4") },
    { floor: 3, row: 2, col: 4 }
  );
});

test("数値を指定範囲内に制限する", () => {
  assert.equal(clamp(5, 1, 10), 5);
  assert.equal(clamp(-1, 1, 10), 1);
  assert.equal(clamp(15, 1, 10), 10);
});
