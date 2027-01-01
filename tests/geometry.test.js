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

// SHAPE_CELLSの形状データをHTMLから抽出
const shapeStart = html.indexOf("const SHAPE_CELLS =");

assert.notEqual(
  shapeStart,
  -1,
  "SHAPE_CELLS が index.html に存在すること"
);

const objectStart = html.indexOf("{", shapeStart);

let depth = 0;
let objectEnd = -1;

for (let i = objectStart; i < html.length; i++) {
  if (html[i] === "{") depth++;
  if (html[i] === "}") depth--;

  if (depth === 0) {
    objectEnd = i + 1;
    break;
  }
}

assert.notEqual(objectEnd, -1, "形状データが正しく閉じていること");

const shapeSource = html.slice(objectStart, objectEnd);

const shapeContext = {};
vm.runInNewContext(
  `this.result = (${shapeSource});`,
  shapeContext
);

const shapeCells = shapeContext.result;

// 6種類の形状と区画数を検査
test("6種類の建物形状と区画数が正しい", () => {
  const expectedCounts = {
    rectangle: 24,
    L: 15,
    T: 20,
    U: 18,
    step: 21,
    cross: 12
  };

  assert.deepEqual(
    Object.keys(shapeCells).sort(),
    Object.keys(expectedCounts).sort()
  );

  for (const [shape, expectedCount] of Object.entries(expectedCounts)) {
    assert.equal(
      shapeCells[shape].length,
      expectedCount,
      `${shape} の区画数`
    );
  }
});

// 各形状の座標重複を検査
test("建物形状の座標に重複がない", () => {
  for (const [shape, cells] of Object.entries(shapeCells)) {
    const coordinates = cells.map(
      ([row, col]) => `${row}-${col}`
    );

    assert.equal(
      new Set(coordinates).size,
      cells.length,
      `${shape} に重複座標がないこと`
    );
  }
});

// 座標データの形式を検査
test("すべての形状座標が整数の行・列で構成される", () => {
  for (const [shape, cells] of Object.entries(shapeCells)) {
    for (const cell of cells) {
      assert.equal(cell.length, 2, `${shape} の座標要素数`);

      assert.ok(Number.isInteger(cell[0]), `${shape} の行番号`);
      assert.ok(Number.isInteger(cell[1]), `${shape} の列番号`);
    }
  }
});
