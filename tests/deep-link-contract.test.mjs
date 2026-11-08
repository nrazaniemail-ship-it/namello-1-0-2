import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [app, native, androidConfig] = await Promise.all([
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../native/android/MainActivity.java.tpl", import.meta.url), "utf8"),
  readFile(new URL("../scripts/configure-android.mjs", import.meta.url), "utf8"),
]);

test("Android deep links map supported Namello layers to app tabs", () => {
  assert.match(app, /namello-open-section/);
  assert.match(app, /journal:\s*"journal"/);
  assert.match(app, /dashboard:\s*"dashboard"/);
  assert.match(app, /finance:\s*"dashboard"/);
  assert.match(app, /sessions:\s*"live"/);
});

test("native activity accepts cold and warm deep-link launches", () => {
  assert.match(native, /parseDeepLinkSection\(getIntent\(\)\)/);
  assert.match(native, /onNewIntent\(Intent intent\)/);
  assert.match(native, /consumePendingSection\(\)/);
  assert.match(native, /namello-open-section/);
});

test("Android manifest configuration registers a browsable singleTask deep-link target", () => {
  assert.match(androidConfig, /android:scheme="namello"/);
  assert.match(androidConfig, /android:host="open"/);
  assert.match(androidConfig, /android:launchMode="singleTask"/);
});
