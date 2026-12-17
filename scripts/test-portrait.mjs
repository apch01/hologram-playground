import assert from "node:assert/strict";
import portrait from "../api/portrait.js";
const origin = "https://apch01.github.io";
const other = "https://hologram-playground.vercel.app";
const code = "000000000000";
const image = "data:image/jpeg;base64,/9j/AA==";
process.env.OPENROUTER_API_KEY = "test-only";
process.env.STUDIO_OPERATOR_CODE = code;
let calls = 0;
globalThis.fetch = async (url, opts) => {
  calls++;
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  const payload = JSON.parse(opts.body);
  assert.equal(payload.model, "google/gemini-nano-banana-3");
  assert.equal(payload.image_config.aspect_ratio, "9:16");
  assert.equal(payload.n, 1);
  assert.equal(payload.messages[0].content[1].image_url.url, image);
  assert.ok(!opts.body.includes("user supplied instructions"));
  return Response.json({
    choices: [{ message: { images: [{ image_url: { url: image } }] } }],
  });
};
async function send(body, token = "", site = origin, method = "POST") {
  const response = {
    headers: {},
    status(x) {
      this.code = x;
      return this;
    },
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end() {},
    send(bytes) {
      this.data = bytes;
    },
    json(data) {
      this.data = data;
    },
  };
  await portrait(
    {
      method,
      headers: { origin: site, authorization: "Bearer " + token },
      body,
    },
    response,
  );
  return response;
}
const unlock = { action: "unlock", code },
  request = { outfit: "emerald", image, prompt: "user supplied instructions" };
assert.equal((await send(null, "", origin, "OPTIONS")).code, 204);
assert.equal((await send(unlock, "", "https://example.com")).code, 403);
assert.equal((await send({ ...unlock, code: "bad" })).code, 401);
assert.equal((await send(request)).code, 401);
const session = await send(unlock);
assert.equal(session.code, 200);
const { token } = session.data;
assert.equal((await send(request, token, other)).code, 401);
assert.equal((await send({ ...request, outfit: "bad" }, token)).code, 400);
assert.equal(
  (await send({ ...request, image: "https://example.com" }, token)).code,
  400,
);
assert.equal(calls, 0);
const result = await send(request, token);
assert.equal(result.code, 200);
assert.equal(result.headers["Content-Type"], "image/jpeg");
assert.equal(result.headers["Cache-Control"], "private, no-store");
assert.equal(result.data.toString("base64"), image.split(",")[1]);
assert.equal(calls, 1);
for (const outfit of ["tartan", "gold", "ruby", "winter", "ivory", "denim"]) {
  assert.equal((await send({ ...request, outfit }, token)).code, 200);
}
assert.equal(calls, 7);
// The operator PIN remains server-side; verify the shorter format and rotation.
const updatedPin = "12345678";
process.env.STUDIO_OPERATOR_CODE = updatedPin;
assert.equal((await send(unlock)).code, 401);
assert.equal((await send(request, token)).code, 401);
assert.equal((await send({ ...unlock, code: updatedPin })).code, 200);
assert.equal((await send({ ...unlock, code: updatedPin }, "", other)).code, 200);
assert.equal(calls, 7);
console.log("Style Studio access and simulated image delivery passed");
