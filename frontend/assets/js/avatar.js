// Avatar học sinh ảo cạnh khung chat: model Live2D (nếu avatar có khai "model") hoặc ảnh tĩnh có biểu cảm.
// Biểu cảm (mood) do backend trả theo trạng thái hiểu: confident (còn tin mình đúng) | confused (bắt đầu nghi ngờ) | happy (đã hiểu).
//
// Thêm model Live2D (Cubism 3/4, file .model3.json):
//   1. Bỏ thư mục model vào frontend/assets/models/<ten>/
//   2. Trong data/avatars.json, điền "model": "assets/models/<ten>/<ten>.model3.json"
//   3. (Tùy chọn) "expressions": {"confident": "...", "confused": "...", "happy": "..."} là tên expression trong model,
//      "talk_motion": "TapBody" là nhóm motion phát khi học sinh trả lời, "scale": 1.1 phóng to / thu nhỏ.
// Lưu ý bản quyền: Cubism Core được tải từ trang chính thức của Live2D (không đóng gói vào repo), và model mẫu của Live2D
// có giấy phép riêng, kiểm tra trước khi đưa lên repo công khai.

const CUBISM_CORE = "https://cubism.live2d.com/sdk-web/cubismcore/live2dcubismcore.min.js";
const PIXI_JS = "https://cdn.jsdelivr.net/npm/pixi.js@6.5.10/dist/browser/pixi.min.js";
const LIVE2D_JS = "https://cdn.jsdelivr.net/npm/pixi-live2d-display@0.4.0/dist/cubism4.min.js";

export const MOOD_LABEL = { confident: "Đang tin bài mình đúng", confused: "Bắt đầu thấy có gì đó chưa ổn", happy: "Đã hiểu ra lỗi sai" };

const loaded = {};
function loadScript(src) {
  if (!loaded[src]) {
    loaded[src] = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src; el.async = true;
      el.onload = resolve;
      el.onerror = () => { delete loaded[src]; reject(new Error("Không tải được " + src)); };
      document.head.appendChild(el);
    });
  }
  return loaded[src];
}

async function loadLive2D() {
  await loadScript(CUBISM_CORE);
  await loadScript(PIXI_JS);
  await loadScript(LIVE2D_JS);
  if (!window.PIXI?.live2d?.Live2DModel) throw new Error("Thư viện Live2D chưa sẵn sàng");
  return window.PIXI;
}

// ---------- ảnh tĩnh (mặc định, hoặc khi model lỗi) ----------
function mountStatic(box, avatar) {
  box.innerHTML = `<div class="stage-static"><img src="${avatar?.image || "assets/img/shark-nam.svg"}" alt="" /><span class="mood-badge"></span></div>`;
  const wrap = box.firstElementChild;
  let talkTimer = null;
  return {
    setMood(mood) { wrap.dataset.mood = mood || "confident"; },
    talk() {
      wrap.classList.remove("talking"); void wrap.offsetWidth; wrap.classList.add("talking");
      clearTimeout(talkTimer); talkTimer = setTimeout(() => wrap.classList.remove("talking"), 1600);
    },
    destroy() { clearTimeout(talkTimer); },
  };
}

// ---------- Live2D ----------
async function mountLive2D(box, avatar) {
  const PIXI = await loadLive2D();
  const { Live2DModel } = PIXI.live2d;
  if (Live2DModel.registerTicker) Live2DModel.registerTicker(PIXI.Ticker);
  box.innerHTML = `<canvas class="stage-canvas"></canvas>`;
  const canvas = box.firstElementChild;
  const app = new PIXI.Application({ view: canvas, backgroundAlpha: 0, antialias: true, autoDensity: true,
    resolution: window.devicePixelRatio || 1, resizeTo: box });
  const model = await Live2DModel.from(avatar.model, { autoInteract: false });
  app.stage.addChild(model);

  const fit = () => {
    const w = box.clientWidth, h = box.clientHeight;
    const s = Math.min(w / model.internalModel.width, h / model.internalModel.height) * (avatar.scale || 1);
    model.scale.set(s);
    model.x = (w - model.internalModel.width * s) / 2;
    model.y = h - model.internalModel.height * s;
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(box);

  // Mấp máy môi giả khi học sinh trả lời (chưa có giọng nói thật)
  let talkUntil = 0;
  const mouth = () => {
    const open = performance.now() < talkUntil ? 0.3 + 0.7 * Math.abs(Math.sin(performance.now() / 90)) : 0;
    try { model.internalModel.coreModel.setParameterValueById("ParamMouthOpenY", open); } catch { /* model không có tham số miệng */ }
  };
  app.ticker.add(mouth);

  const expressions = avatar.expressions || {};
  return {
    setMood(mood) {
      const name = expressions[mood];
      if (name) { try { model.expression(name); } catch { /* model không có expression này */ } }
    },
    talk() {
      talkUntil = performance.now() + 1600;
      if (avatar.talk_motion) { try { model.motion(avatar.talk_motion); } catch { /* bỏ qua */ } }
    },
    destroy() { ro.disconnect(); app.ticker.remove(mouth); app.destroy(false, { children: true }); },
  };
}

/** Gắn avatar vào box. Trả về {setMood, talk, destroy}. Model lỗi / không tải được -> tự dùng ảnh tĩnh. */
export async function mountAvatar(box, avatar, mood) {
  let ctl = null;
  if (avatar?.model) {
    try { ctl = await mountLive2D(box, avatar); } catch (e) { console.warn("[avatar] Dùng ảnh tĩnh vì không tải được model:", e.message); }
  }
  if (!ctl) ctl = mountStatic(box, avatar);
  ctl.setMood(mood);
  return ctl;
}
