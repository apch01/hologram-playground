import assert from "node:assert/strict";
import sharp from "sharp";
import wardrobe from "../lib/studio-wardrobe.json" with {type:"json"};
import sheets from "../lib/wardrobe-sheets.json" with {type:"json"};
const counts={top:20,bottom:16,hat:12,shoes:16,accessory:12};
const products=[];
for(const [key,group] of Object.entries(wardrobe)){
  const ids=Object.keys(group.items);
  const pieces=ids.filter(id=>id!=="none");
  assert.equal(pieces.length,counts[key]);
  products.push(...pieces);
  for(const id of ids) {
    const prompt=buildLookbookPrompt({[key]:id});
    assert.ok(prompt.includes(group.items[id][1]));
  }
}
assert.equal(new Set(products).size,76);
const illustrated=[];
for(const [name,rows] of Object.entries(sheets)){
  const {width,height}=await sharp("public/wardrobe-"+name+".webp").metadata();
  const cols=rows[0].length;
  assert.ok(rows.every(row=>row.length===cols));
  assert.ok(Math.abs(width/cols-height/rows.length)<1);
  illustrated.push(...rows.flat().filter(Boolean));
}
assert.deepEqual(illustrated.sort(),products.sort());
console.log("Verified all 76 wardrobe thumbnails and prompt descriptions");
import qr from "qrcode";
import portrait from "../api/portrait.js";
import { buildLookbookPrompt } from "../lib/studio-lookbook.js";

process.env.OPENROUTER_API_KEY = "test-lookbook-key";
process.env.STUDIO_OPERATOR_CODE = "12345678";
const image = "data:image/jpeg;base64,/9j/AA==";
const valid = { top: "denim", bottom: "cargo", hat: "beanie", shoes: "loafers" };
assert.match(buildLookbookPrompt(valid), /denim jacket[\s\S]+cargo trousers[\s\S]+ribbed knit beanie[\s\S]+suede loafers/);
for (const invalid of [null, {}, [], { top: "custom sentence" }, { shoes: "denim" }, { shoes: "constructor" }, { unknown: true }])
  assert.equal(buildLookbookPrompt(invalid), null);

assert.match(await qr.toDataURL("https://example.com/style-studio-sample.svg"), /^data:image\/png;base64,/);

function response() {
  return { headers: {}, status(code) { this.code = code; return this; },
    setHeader(k,v) { this.headers[k] = v; }, send(v) { this.data = v; },
    json(v) { this.data = v; }, end() {} };
}
const generated = await sharp({ create: { width: 540, height: 960, channels: 3, background: "white" } }).jpeg().toBuffer();
let requests = 0;
globalThis.fetch = async (url, options) => {
  requests++;
  const request = JSON.parse(options.body);
  assert.equal(url, "https://openrouter.ai/api/v1/chat/completions");
  assert.equal(request.n, 1);
  assert.equal(request.image_config.aspect_ratio, "9:16");
  assert.equal(request.messages[0].content[1].image_url.url, image);
  const text = request.messages[0].content[0].text;
  assert.match(text, /front-facing 9:16 portrait/);
  assert.doesNotMatch(text, /LEFT:|CENTER:|RIGHT:/);
  assert.match(text, /denim jacket/);
  assert.doesNotMatch(text, /CLIENT INSTRUCTION/);
  return Response.json({ choices:[{ message:{ images:[{image_url:{url:"data:image/jpeg;base64," + generated.toString("base64")}}] } }] });
};
const payload = { pieces: valid, image, prompt:"CLIENT INSTRUCTION" };
for (const origin of ["https://hologram-playground.vercel.app", "https://apch01.github.io"]) {
  async function post(body, token) {
    const res = response();
    await portrait({ method:"POST", body, headers:{ origin, authorization:"Bearer " + token } }, res);
    return res;
  }
  assert.equal((await post(payload)).code, 401);
  const session = await post({ action:"unlock", code:"12345678" });
  assert.equal((await post({ ...payload, pieces:{ "hat": "custom" } }, session.data.token)).code, 400);
  const before = requests;
  const res = await post(payload, session.data.token);
  assert.equal(requests, before + 1);
  assert.equal(res.code, 200);
  assert.equal(res.headers["Content-Type"], "image/jpeg");
  assert.equal(res.headers["X-Studio-Share"], undefined);
  assert.equal((await sharp(res.data).metadata()).width, 540);
}
console.log("Style Studio: one request per lookbook, approved wardrobe choices, demo QR encoding and JPEG delivery passed");
