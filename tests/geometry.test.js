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

// =========================================================
// 第2段階：実際の建物・区画生成テスト
// =========================================================

// generateBuilding() などの関数本体をHTMLから取得
function extractFunctionSource(name) {
  const start = html.indexOf(`function ${name}(`);

  assert.notEqual(
    start,
    -1,
    `${name} が index.html に存在すること`
  );

  const open = html.indexOf("{", start);
  let depth = 0;
  let end = -1;

  for (let i = open; i < html.length; i++) {
    if (html[i] === "{") depth++;
    if (html[i] === "}") depth--;

    if (depth === 0) {
      end = i + 1;
      break;
    }
  }

  assert.notEqual(end, -1, `${name} の関数が閉じていること`);

  return html.slice(start, end);
}

// 実際のHTML内の関数を使うテスト環境
function createBuildingHarness(floors = 5, floorShapes = null) {
  const state = {
    building: {
      floors,
      floorHeight: 3,
      cellWidth: 5,
      cellDepth: 5,
      floorShapes: floorShapes || Array.from(
        { length: floors },
        (_, i) => ({
          floor: i + 1,
          shape: "rectangle"
        })
      )
    },
    zones: [],
    accessPoints: [{ id: "old-ap" }],
    results: [{ id: "old-result" }],
    selectedFloor: 1
  };

  const context = {
    state,
    SHAPE_CELLS: shapeCells,
    roomId,
    clamp,
    updateBuildingSummary() {},
    updateFloorSelectors() {}
  };

  const source = [
    extractFunctionSource("getFloorShape"),
    extractFunctionSource("getShapeCells"),
    extractFunctionSource("generateBuilding"),
    "this.runGenerateBuilding = generateBuilding;"
  ].join("\n");

  vm.runInNewContext(source, context);

  return {
    state,
    generateBuilding: context.runGenerateBuilding
  };
}

test("初期設定の5階建て長方形で120区画生成される", () => {
  const { state, generateBuilding } = createBuildingHarness();

  generateBuilding();

  assert.equal(state.zones.length, 120);

  for (let floor = 1; floor <= 5; floor++) {
    assert.equal(
      state.zones.filter(zone => zone.floor === floor).length,
      24
    );
  }
});

test("生成された区画IDに重複がない", () => {
  const { state, generateBuilding } = createBuildingHarness();

  generateBuilding();

  const ids = state.zones.map(zone => zone.id);

  assert.equal(new Set(ids).size, state.zones.length);

  for (const zone of state.zones) {
    assert.equal(
      zone.id,
      `${zone.floor}-${zone.row}-${zone.col}`
    );
  }
});

test("生成された区画のXYZ座標が設定値と一致する", () => {
  const { state, generateBuilding } = createBuildingHarness();

  state.building.cellWidth = 6;
  state.building.cellDepth = 4;
  state.building.floorHeight = 3.5;

  generateBuilding();

  for (const zone of state.zones) {
    assert.equal(
      zone.x,
      (zone.col + 0.5) * 6
    );

    assert.equal(
      zone.y,
      (zone.floor - 0.5) * 3.5
    );

    assert.equal(
      zone.z,
      (zone.row + 0.5) * 4
    );
  }
});

test("階ごとに異なる形状を指定すると区画数が正しく合計される", () => {
  const floorShapes = [
    { floor: 1, shape: "rectangle" },
    { floor: 2, shape: "L" },
    { floor: 3, shape: "T" },
    { floor: 4, shape: "U" },
    { floor: 5, shape: "step" }
  ];

  const { state, generateBuilding } =
    createBuildingHarness(5, floorShapes);

  generateBuilding();

  const expectedCounts = [24, 15, 20, 18, 21];

  assert.equal(state.zones.length, 98);

  for (let floor = 1; floor <= 5; floor++) {
    assert.equal(
      state.zones.filter(zone => zone.floor === floor).length,
      expectedCounts[floor - 1]
    );
  }
});

test("階数変更後に区画数と選択階が正しく更新される", () => {
  const { state, generateBuilding } =
    createBuildingHarness(10);

  state.selectedFloor = 8;
  generateBuilding();

  assert.equal(state.zones.length, 240);
  assert.equal(state.selectedFloor, 8);

  state.building.floors = 2;
  state.building.floorShapes = [
    { floor: 1, shape: "rectangle" },
    { floor: 2, shape: "rectangle" }
  ];

  generateBuilding();

  assert.equal(state.zones.length, 48);
  assert.equal(state.selectedFloor, 2);

  assert.equal(state.accessPoints.length, 0);
  assert.equal(state.results.length, 0);
});

// =========================================================
// 第3段階：建物設定変更テスト
// =========================================================

function createSettingsHarness() {
  const { state, generateBuilding } =
    createBuildingHarness(5);

  state.selectedFloor = 5;
  state.selectedZoneId = "1-0-0";

  const values = {
    floorCount: { value: "3" },
    floorHeight: { value: "4" },
    cellWidth: { value: "6" },
    cellDepth: { value: "7" },
    editFloor: {
      value: "3",
      innerHTML: "",
      appendChild() {}
    }
  };

  const shapes = {
    1: { value: "L" },
    2: { value: "T" },
    3: { value: "cross" }
  };

  let recalculateCount = 0;
  let renderCount = 0;

  const context = {
    state,
    Math,
    Number,
    getElement(id) {
      return values[id] || null;
    },
    document: {
      querySelector(selector) {
        const match = selector.match(/data-floor="(\d+)"/);
        return match ? shapes[match[1]] || null : null;
      },
      createElement() {
        return {
          value: "",
          textContent: ""
        };
      }
    },
    generateBuilding,
    generateZones() {
      generateBuilding();
      return state.zones;
    },
    renderFloorShapeControls() {
      renderCount++;
    },
    recalculateAll() {
      recalculateCount++;
    }
  };

  vm.runInNewContext(
    extractFunctionSource("applyBuildingSettings") +
    "\nthis.runApply = applyBuildingSettings;",
    context
  );

  return {
    state,
    values,
    runApply: context.runApply,
    getCounts() {
      return { recalculateCount, renderCount };
    }
  };
}

test("建物設定変更で階数・寸法・階別形状が反映される", () => {
  const { state, runApply, getCounts } =
    createSettingsHarness();

  runApply();

  assert.equal(state.building.floors, 3);
  assert.equal(state.building.floorHeight, 4);
  assert.equal(state.building.cellWidth, 6);
  assert.equal(state.building.cellDepth, 7);

  assert.equal(
  JSON.stringify(
    state.building.floorShapes.map(item => [
      item.floor,
      item.shape
    ])
  ),
  JSON.stringify([
    [1, "L"],
    [2, "T"],
    [3, "cross"]
  ])
);),
    [
      { floor: 1, shape: "L" },
      { floor: 2, shape: "T" },
      { floor: 3, shape: "cross" }
    ]
  );

  assert.equal(state.zones.length, 47);
  assert.equal(state.selectedFloor, 3);
});

test("設定変更後にAP・選択区画がリセットされ再計算される", () => {
  const { state, runApply, getCounts } =
    createSettingsHarness();

  state.accessPoints = [{ id: "test-ap" }];

  runApply();

  assert.equal(state.accessPoints.length, 0);
  assert.equal(state.ap, state.accessPoints);
  assert.equal(state.selectedZoneId, null);

  assert.deepEqual(
    getCounts(),
    {
      recalculateCount: 1,
      renderCount: 1
    }
  );
});

test("建物設定の数値が許容範囲内に制限される", () => {
  const { state, values, runApply } =
    createSettingsHarness();

  values.floorCount.value = "25";
  values.floorHeight.value = "99";
  values.cellWidth.value = "1";
  values.cellDepth.value = "50";

  runApply();

  assert.equal(state.building.floors, 20);
  assert.equal(state.building.floorHeight, 8);
  assert.equal(state.building.cellWidth, 2);
  assert.equal(state.building.cellDepth, 20);

  assert.equal(state.zones.length, 480);
});
