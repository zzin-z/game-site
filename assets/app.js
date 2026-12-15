/* 게임덱 공용 스크립트 — 모바일 내비게이션, 숫자 포맷, 결과 복사 */
(function () {
  "use strict";

  /* 숫자 포맷 유틸 (계산기 스크립트에서도 사용) */
  function num(n, digits) {
    if (!isFinite(n)) return "–";
    var d = typeof digits === "number" ? digits : 0;
    return n.toLocaleString("ko-KR", {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    });
  }

  /* 원 단위 축약: 1.23억 / 4,500만 */
  function won(n) {
    if (!isFinite(n)) return "–";
    var abs = Math.abs(n);
    if (abs >= 100000000) {
      return num(n / 100000000, abs >= 1000000000 ? 1 : 2) + "억";
    }
    if (abs >= 10000) {
      return num(n / 10000, abs >= 1000000 ? 0 : 1) + "만";
    }
    return num(n, 0);
  }

  function meso(n) {
    if (!isFinite(n)) return "–";
    if (Math.abs(n) >= 100000000) return num(n / 100000000, 2) + "억 메소";
    if (Math.abs(n) >= 10000) return num(n / 10000, 0) + "만 메소";
    return num(n, 0) + " 메소";
  }

  function usd(n) {
    if (!isFinite(n)) return "–";
    return "$" + n.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function clamp(v, lo, hi) {
    if (!isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  }

  var utils = {
    num: num,
    won: won,
    meso: meso,
    usd: usd,
    clamp: clamp
  };

  if (typeof window !== "undefined") {
    window.GD = utils;
  }

  if (typeof document === "undefined") return;

  /* 모바일 내비 토글 */
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target && e.target.tagName === "A") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* 결과 복사 버튼: data-copy-target 의 텍스트를 클립보드로 */
  document.addEventListener("click", function (e) {
    var btn = e.target.closest ? e.target.closest("[data-copy-target]") : null;
    if (!btn) return;
    e.preventDefault();
    var sel = btn.getAttribute("data-copy-target");
    var node = document.querySelector(sel);
    if (!node) return;
    var text = (node.innerText || node.textContent || "").trim();
    var done = function () {
      var old = btn.getAttribute("data-label") || btn.textContent;
      btn.setAttribute("data-label", old);
      btn.textContent = "복사했어요";
      setTimeout(function () {
        btn.textContent = old;
      }, 1800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () {
        fallbackCopy(text, done);
      });
    } else {
      fallbackCopy(text, done);
    }
  });

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      done();
    } catch (err) {
      /* 복사 실패는 조용히 무시 */
    }
  }

  /* 푸터 연도 */
  var y = document.getElementById("year");
  if (y) y.textContent = String(new Date().getFullYear());
})();
