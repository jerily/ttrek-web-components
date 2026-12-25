import * as api from "./api.js";

export * from "./api.js";

// The page registers this bundle before its own script with "asset use three".
if (typeof window !== "undefined") {
  globalThis.ttrekThree = Object.freeze({ ...api });
}
