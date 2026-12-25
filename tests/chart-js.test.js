import assert from "node:assert/strict";
import { test } from "node:test";
import { Chart } from "../assets/chart-js/index.js";

test("the chart-js entry registers the built-in charts without a setup step", () => {
  const { registry } = Chart;
  for (const type of ["bar", "line", "pie", "doughnut", "scatter", "bubble", "radar", "polarArea"]) {
    assert.equal(registry.getController(type).id, type);
  }
  for (const scale of ["category", "linear", "radialLinear"]) {
    assert.equal(registry.getScale(scale).id, scale);
  }
  for (const plugin of ["filler", "legend", "tooltip"]) {
    assert.equal(registry.getPlugin(plugin).id, plugin);
  }
});
