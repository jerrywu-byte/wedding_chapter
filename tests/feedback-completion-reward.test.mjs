import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const app = readFileSync("presentation/feedback/FeedbackApp.tsx", "utf8");
const client = readFileSync("lib/feedbackSubmission.ts", "utf8");
const server = readFileSync("google-apps-script/Feedback.gs", "utf8");

test("回饋完成頁顯示由 Server Token 對應的訪客編號", () => {
  assert.match(server, /serialNumber:\s*invite\.serialNumber/);
  assert.match(client, /serialNumber:\s*string/);
  assert.match(app, /context\?\.serialNumber/);
  assert.match(app, /\{context\.serialNumber\}/);
  assert.doesNotMatch(app, /params\.get\(["']serialNumber["']\)/);
});

test("回訪禮顯示核對與防轉傳限制", () => {
  assert.match(app, /訪客編號/);
  assert.match(app, /哈根達斯冰淇淋 2 杯/);
  assert.match(app, /本招待券限賞廳新人本人兌換，每組限領一次，轉傳、翻拍或重複使用無效。/);
  assert.match(app, /主要聯絡人手機末三碼供現場核對/);
});
