commit 278e998b6d3543da0bff5391777b0e7486564404
Author: fisherdaddy <fisherai100001@gmail.com>
Date:   Sat Feb 21 02:23:19 2026 +0800

    fix: 修复模型供应商中的一些 bug
    
    - 修复 OpenAI 接口的兼容性 bug
    - 修复 minimax 的接口兼容性 bug
    - 修复 ollama 需要 key 的 bug

diff --git a/tests/coworkOpenAICompatProxy.sseBoundary.test.mjs b/tests/coworkOpenAICompatProxy.sseBoundary.test.mjs
new file mode 100644
index 0000000..98caef9
--- /dev/null
+++ b/tests/coworkOpenAICompatProxy.sseBoundary.test.mjs
@@ -0,0 +1,32 @@
+import assert from 'node:assert/strict';
+import test from 'node:test';
+import { createRequire } from 'node:module';
+
+const require = createRequire(import.meta.url);
+const proxyModule = require('../dist-electron/libs/coworkOpenAICompatProxy.js');
+const testUtils = proxyModule.__openAICompatProxyTestUtils;
+
+if (!testUtils?.findSSEPacketBoundary) {
+  throw new Error('findSSEPacketBoundary is not available in __openAICompatProxyTestUtils');
+}
+
+test('findSSEPacketBoundary detects LF packet separator', () => {
+  const boundary = testUtils.findSSEPacketBoundary('data: 1\n\ndata: 2\n\n');
+  assert.ok(boundary);
+  assert.equal(boundary.index, 7);
+  assert.equal(boundary.separatorLength, 2);
+});
+
+test('findSSEPacketBoundary detects CRLF packet separator', () => {
+  const boundary = testUtils.findSSEPacketBoundary('data: 1\r\n\r\ndata: 2\r\n\r\n');
+  assert.ok(boundary);
+  assert.equal(boundary.index, 7);
+  assert.equal(boundary.separatorLength, 4);
+});
+
+test('findSSEPacketBoundary returns earliest separator in mixed input', () => {
+  const boundary = testUtils.findSSEPacketBoundary('data: 1\r\n\r\ndata: 2\n\n');
+  assert.ok(boundary);
+  assert.equal(boundary.index, 7);
+  assert.equal(boundary.separatorLength, 4);
+});
