/* ==========================================================================
   메이플 재획·드메 효율 계산기 — 계산 로직
   순수 함수 computeMaple(입력) 하나로 계산하고, 화면 연결은 아래에서 따로 한다.
   근거(2026.12.16 확인):
     - 아이템 드롭률: 기본 100%, 장비 잠재 최대 +200%, 소모품·이벤트 최대 +100%
     - 메소 획득량: 기본 100%, 장비 잠재 최대 +100%, 소모품 최대 +100%, 전체 최대 400%
     - 재물 획득의 비약(재획비): 메획은 곱연산(×1.2), 아획은 +20% 가산
     - 2026.04.16 드롭률 개편: 일반 드롭률에 상시 +24% (상한·아이템별 축소와 별개로 더해짐)
     - 솔 에르다 조각은 표시 아획의 50%만 반영, 상시 24%는 그대로 반영
   ※ 넥슨 공식 공식 문서·커뮤니티 검증값을 단순화한 근사 모델이다. 실제 게임 내 표시와
     1~2%p 차이가 날 수 있다.
   ========================================================================== */
"use strict";

var MAPLE_DEFAULTS = {
  equipMeso: 100,        // 장비 잠재 메획 % (0~100)
  equipDrop: 100,        // 장비 잠재 아획 % (0~200)
  abilityMeso: 15,       // 어빌리티 메획 % (0~20)
  abilityDrop: 15,       // 어빌리티 아획 % (0~20)
  artifact: false,       // 유니온 아티팩트 10레벨 (+12% / +12%) — 본서버
  holysym: true,         // 쓸만한 홀리 심볼 30레벨 (아획 +24%)
  mesoPotion: true,      // 재물 획득의 비약 (아획 +20%, 메획 ×1.2)
  unionWealth: false,    // 유니온의 부 (메획 +50%)
  unionLuck: false,      // 유니온의 행운 (아획 +50%)
  baseDrop24: true,      // 2026.04.16 이후 상시 드롭률 +24%
  challengerBuff: true,  // 챌린저스 시즌5 사파이어 이상 (메획·아획 각 +20%)
  killsPerHour: 5000,    // 시간당 처치 마릿수
  hours: 2,              // 재획 시간
  baseMeso: 2500,        // 몬스터 1마리 기본 메소(메획 0% 기준)
  baseFragmentRate: 0.04,// 솔 에르다 조각 기본 드롭률 % (아획 0% 기준)
  fragmentPrice: 5300000 // 조각 1개 시세(메소)
};

function computeMaple(input) {
  var o = {};
  for (var k in MAPLE_DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(MAPLE_DEFAULTS, k)) {
      o[k] = (input && input[k] !== undefined && input[k] !== null)
        ? input[k]
        : MAPLE_DEFAULTS[k];
    }
  }
  var clamp = function (v, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  };

  /* --- 메획 --- */
  var equipMeso = clamp(o.equipMeso, 0, 100);          // 장비 잠재 한도 100%
  var consumMesoRaw = o.unionWealth ? 50 : 0;           // 유니온의 부 = 소모품 분류
  var consumMeso = Math.min(100, consumMesoRaw);        // 소모품 한도 100%
  var otherMeso = clamp(o.abilityMeso, 0, 20) + (o.artifact ? 12 : 0) + (o.challengerBuff ? 20 : 0);

  var mesoSum = 100 + equipMeso + consumMeso + otherMeso;      // 합연산 구간
  var mesoTotalRaw = o.mesoPotion ? mesoSum * 1.2 : mesoSum;   // 재획비 곱연산
  var mesoTotalCapped = Math.min(400, mesoTotalRaw);
  var mesoMult = mesoTotalCapped / 100;                        // 실제 메소 배율

  /* --- 아획 --- */
  var equipDrop = clamp(o.equipDrop, 0, 200);           // 장비 잠재 한도 200%
  var consumDrop = Math.min(100, (o.unionLuck ? 50 : 0));
  var otherDrop = clamp(o.abilityDrop, 0, 20)
    + (o.artifact ? 12 : 0)
    + (o.holysym ? 24 : 0)
    + (o.challengerBuff ? 20 : 0);

  var displayDrop = equipDrop + consumDrop + otherDrop + (o.mesoPotion ? 20 : 0); // 스탯창 표시 아획
  displayDrop = Math.min(400, displayDrop);
  var bonusDrop = o.baseDrop24 ? 24 : 0;                 // 상한과 별개로 더해지는 상시분
  var totalDrop = displayDrop + bonusDrop;               // 최종 적용 아획

  /* --- 사냥 결과 --- */
  var kills = Math.max(0, Number(o.killsPerHour) || 0) * Math.max(0, Number(o.hours) || 0);
  var pouchChance = Math.min(100, 60 * (1 + totalDrop / 100));      // 메소 주머니 확률(%)
  var fragMult = 1 + (displayDrop * 0.5) / 100 + bonusDrop / 100;   // 조각: 아획 50% 반영 + 상시 24%
  var baseMeso = Math.max(0, Number(o.baseMeso) || 0);
  var baseFrag = Math.max(0, Number(o.baseFragmentRate) || 0);

  var meso = kills * (pouchChance / 100) * baseMeso * mesoMult;
  var fragments = kills * (baseFrag / 100) * fragMult;
  var fragPrice = Math.max(0, Number(o.fragmentPrice) || 0);
  var fragmentMeso = fragments * fragPrice;
  var totalMeso = meso + fragmentMeso;

  /* --- 비교용: 아무 효과 없는 기준선 --- */
  var baselineMeso = kills * (60 / 100) * baseMeso * 1;             // 메획 0%, 주머니 60%
  var baselineFrag = kills * (baseFrag / 100) * 1;                  // 아획 0%, 상시 24% 없음
  var baselineTotal = baselineMeso + baselineFrag * fragPrice;

  /* --- 한 줄 더(+20%)의 가치 --- */
  var withMesoLine = computeRaw(kills, baseMeso, fragPrice,
    equipMeso + 20 > 100 ? 100 : equipMeso + 20, equipDrop, consumMeso, otherMeso,
    consumDrop, otherDrop, o.mesoPotion, bonusDrop, baseFrag);
  var withDropLine = computeRaw(kills, baseMeso, fragPrice,
    equipMeso, equipDrop + 20 > 200 ? 200 : equipDrop + 20, consumMeso, otherMeso,
    consumDrop, otherDrop, o.mesoPotion, bonusDrop, baseFrag);

  return {
    equipMeso: equipMeso,
    equipDrop: equipDrop,
    consumMeso: consumMeso,
    otherMeso: otherMeso,
    mesoSum: mesoSum,
    mesoMult: mesoMult,
    mesoIncrease: mesoTotalCapped - 100,     // 기본 100% 대비 증가분
    mesoCapHit: mesoTotalRaw >= 400,
    equipMesoOver: Number(o.equipMeso) > 100,
    equipDropOver: Number(o.equipDrop) > 200,
    consumDrop: consumDrop,
    otherDrop: otherDrop,
    displayDrop: displayDrop,
    bonusDrop: bonusDrop,
    totalDrop: totalDrop,
    pouchChance: pouchChance,
    pouchFull: pouchChance >= 99.999,
    fragMult: fragMult,
    kills: kills,
    meso: meso,
    fragments: fragments,
    fragmentMeso: fragmentMeso,
    totalMeso: totalMeso,
    perHour: o.hours ? totalMeso / o.hours : 0,
    baselineTotal: baselineTotal,
    gainVsBaseline: baselineTotal > 0 ? (totalMeso / baselineTotal - 1) * 100 : 0,
    mesoLineGain: withMesoLine.total - totalMeso,
    dropLineGain: withDropLine.total - totalMeso,
    mesoLineMesoGain: withMesoLine.meso - meso,
    dropLineFragGain: withDropLine.fragments - fragments
  };
}

/* 내부 재계산용 (한 줄 추가 시나리오) */
function computeRaw(kills, baseMeso, fragPrice, equipMeso, equipDrop, consumMeso, otherMeso,
  consumDrop, otherDrop, mesoPotion, bonusDrop, baseFrag) {
  var mesoSum = 100 + equipMeso + consumMeso + otherMeso;
  var mesoMult = Math.min(400, mesoPotion ? mesoSum * 1.2 : mesoSum) / 100;
  var displayDrop = Math.min(400, equipDrop + consumDrop + otherDrop + (mesoPotion ? 20 : 0));
  var totalDrop = displayDrop + bonusDrop;
  var pouch = Math.min(100, 60 * (1 + totalDrop / 100));
  var fragMult = 1 + (displayDrop * 0.5) / 100 + bonusDrop / 100;
  var meso = kills * (pouch / 100) * baseMeso * mesoMult;
  var fragments = kills * (baseFrag / 100) * fragMult;
  return { meso: meso, fragments: fragments, total: meso + fragments * fragPrice };
}

/* ---------------------------------------------------------------- 화면 연결 */
if (typeof document !== "undefined" && document.getElementById("maple-form")) {
  (function () {
    var form = document.getElementById("maple-form");
    var $ = function (id) { return document.getElementById(id); };
    /* app.js(GD)가 없어도 숫자 모양이 깨지지 않도록 최소 포매터를 내장 */
    var U = (typeof window !== "undefined" && window.GD) ? window.GD : (function () {
      function sep(v, d) {
        var neg = v < 0 ? "-" : "";
        var s = Math.abs(v).toFixed(d || 0).split(".");
        s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return neg + s.join(".");
      }
      return {
        num: function (n, d) { return isFinite(n) ? sep(n, d) : "–"; },
        won: function (n) {
          if (!isFinite(n)) return "–";
          var a = Math.abs(n);
          if (a >= 100000000) return sep(n / 100000000, 2) + "억";
          if (a >= 10000) return sep(n / 10000, a >= 1000000 ? 0 : 1) + "만";
          return sep(n, 0);
        },
        meso: function (n) {
          if (!isFinite(n)) return "–";
          var a = Math.abs(n);
          if (a >= 100000000) return sep(n / 100000000, 2) + "억 메소";
          if (a >= 10000) return sep(n / 10000, 0) + "만 메소";
          return sep(n, 0) + " 메소";
        }
      };
    })();

    function readInputs() {
      // 값이 비어 있거나 숫자가 아니면 기본값을 쓴다 (select 초기값·입력 삭제 대비)
      function n(id, dflt) {
        var raw = $(id).value;
        var v = Number(raw);
        return (raw === "" || raw === null || !isFinite(v)) ? dflt : v;
      }
      var o = {};
      o.equipMeso = n("equipMeso", 100);
      o.equipDrop = n("equipDrop", 100);
      o.abilityMeso = n("abilityMeso", 15);
      o.abilityDrop = n("abilityDrop", 15);
      o.artifact = $("artifact").checked;
      o.holysym = $("holysym").checked;
      o.mesoPotion = $("mesoPotion").checked;
      o.unionWealth = $("unionWealth").checked;
      o.unionLuck = $("unionLuck").checked;
      o.baseDrop24 = $("baseDrop24").checked;
      o.challengerBuff = $("challengerBuff").checked;
      o.killsPerHour = n("killsPerHour", 5000);
      o.hours = n("hours", 2);
      o.baseMeso = n("baseMeso", 2500);
      o.baseFragmentRate = n("baseFragmentRate", 0.04);
      o.fragmentPrice = n("fragmentPrice", 5300000);
      return o;
    }

    function render() {
      var o = readInputs();
      var r = computeMaple(o);

      /* 슬라이더 옆 숫자 */
      $("equipMesoOut").textContent = U.num(r.equipMeso) + "%";
      $("equipDropOut").textContent = U.num(r.equipDrop) + "%";

      /* 핵심 결과 */
      $("totalMeso").textContent = U.meso(r.totalMeso);
      $("totalMesoSub").textContent =
        "메소 " + U.won(r.meso) + " + 조각 " + U.num(r.fragments, 1) + "개 (" + U.won(r.fragmentMeso) + ")";
      $("mesoMult").textContent = "×" + U.num(r.mesoMult, 2);
      $("mesoIncrease").textContent = "+" + U.num(r.mesoIncrease) + "%";
      $("displayDrop").textContent = U.num(r.displayDrop) + "%";
      $("totalDrop").textContent = U.num(r.totalDrop) + "%";
      $("pouchChance").textContent = U.num(r.pouchChance, 1) + "%";
      $("fragCount").textContent = U.num(r.fragments, 1) + "개";
      $("perHour").textContent = U.meso(r.perHour);
      $("gainVsBaseline").textContent = "+" + U.num(r.gainVsBaseline) + "%";

      /* 용어 설명이 붙은 상세 표 */
      $("rowMesoEquip").textContent = U.num(r.equipMeso) + "%";
      $("rowMesoConsum").textContent = U.num(r.consumMeso) + "%";
      $("rowMesoOther").textContent = U.num(r.otherMeso) + "%";
      $("rowMesoSum").textContent = U.num(r.mesoSum) + "%";
      $("rowMesoMult").textContent = "×" + U.num(r.mesoMult, 2);
      $("rowDropEquip").textContent = U.num(r.equipDrop) + "%";
      $("rowDropConsum").textContent = U.num(r.consumDrop) + "%";
      $("rowDropOther").textContent = U.num(r.otherDrop) + "%";
      $("rowDropDisplay").textContent = U.num(r.displayDrop) + "%";
      $("rowDropBonus").textContent = "+" + U.num(r.bonusDrop) + "%";
      $("rowDropTotal").textContent = U.num(r.totalDrop) + "%";
      $("rowFragMult").textContent = "×" + U.num(r.fragMult, 2);
      $("rowKills").textContent = U.num(r.kills) + "마리";
      $("rowMeso").textContent = U.meso(r.meso);
      $("rowFrag").textContent = U.num(r.fragments, 1) + "개";
      $("rowFragMeso").textContent = U.meso(r.fragmentMeso);

      /* 한 줄 더의 가치 */
      $("mesoLineGain").textContent =
        r.mesoLineGain > 0.5 ? "+" + U.meso(r.mesoLineGain) : "이미 한도";
      $("dropLineGain").textContent =
        r.dropLineGain > 0.5 ? "+" + U.meso(r.dropLineGain) : "이미 한도";

      /* 경고/안내 */
      var warn = [];
      if (r.mesoCapHit) {
        warn.push("메획이 전체 상한(400%)에 닿아 재획비·버프 일부가 버려집니다.");
      }
      if (r.equipMesoOver) {
        warn.push("장비 메획은 100%까지만 적용됩니다. 100%를 넘는 옵션은 메소가 되지 않습니다.");
      }
      if (r.equipDropOver) {
        warn.push("장비 아획은 200%까지만 적용됩니다.");
      }
      if (r.pouchFull) {
        warn.push("메소 주머니 확률이 100%에 도달했습니다. 아획을 더 올려도 주머니에서는 이득이 없고, 조각·드롭템에서만 이득입니다.");
      }
      if (!warn.length) {
        warn.push("상한에 걸린 항목이 없습니다. 지금 설정은 입력한 효과가 모두 반영됩니다.");
      }
      var box = $("mapleWarnings");
      box.innerHTML = warn.map(function (t) {
        return '<div class="notice ' + (warn.length === 1 && t.indexOf("없습니다") > -1 ? "good" : "warn") + '">' + t + "</div>";
      }).join("");

      /* 복사용 텍스트 */
      $("mapleCopy").textContent =
        "[게임덱] 메이플 재획 시뮬레이션\n" +
        "장비 메획 " + U.num(r.equipMeso) + "% · 장비 아획 " + U.num(r.equipDrop) + "%\n" +
        "총 메획 배율 ×" + U.num(r.mesoMult, 2) + " (기본 대비 +" + U.num(r.mesoIncrease) + "%)\n" +
        "표시 아획 " + U.num(r.displayDrop) + "% · 상시 24% 포함 최종 " + U.num(r.totalDrop) + "%\n" +
        "메소 주머니 확률 " + U.num(r.pouchChance, 1) + "%\n" +
        "사냥 " + U.num(r.kills) + "마리 기준\n" +
        "예상 메소 " + U.meso(r.meso) + "\n" +
        "예상 솔 에르다 조각 " + U.num(r.fragments, 1) + "개 (" + U.meso(r.fragmentMeso) + ")\n" +
        "합계 " + U.meso(r.totalMeso) + " / 시간당 " + U.meso(r.perHour) + "\n" +
        "계산: gamedeck.kr/tools/maple-drop-meso.html";
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });

    /* 프리셋 */
    Array.prototype.forEach.call(document.querySelectorAll("[data-preset]"), function (btn) {
      btn.addEventListener("click", function () {
        var p = btn.getAttribute("data-preset");
        if (p === "none") {
          $("equipMeso").value = 0;
          $("equipDrop").value = 0;
          $("abilityMeso").value = 0;
          $("abilityDrop").value = 0;
          ["artifact", "holysym", "mesoPotion", "unionWealth", "unionLuck", "challengerBuff"].forEach(function (id) {
            $(id).checked = false;
          });
          $("baseDrop24").checked = true;
        } else if (p === "drme5") {          // 드메 5부위: 메획 100% + 아획 60%
          $("equipMeso").value = 100;
          $("equipDrop").value = 60;
          $("abilityMeso").value = 15;
          $("abilityDrop").value = 15;
          $("holysym").checked = true;
          $("mesoPotion").checked = true;
          $("baseDrop24").checked = true;
        } else if (p === "full") {           // 풀드메: 메획 100% + 아획 200%
          $("equipMeso").value = 100;
          $("equipDrop").value = 200;
          $("abilityMeso").value = 15;
          $("abilityDrop").value = 15;
          $("holysym").checked = true;
          $("mesoPotion").checked = true;
          $("unionWealth").checked = true;
          $("baseDrop24").checked = true;
        } else if (p === "challenger") {     // 챌섭 사파이어
          $("equipMeso").value = 100;
          $("equipDrop").value = 100;
          $("abilityMeso").value = 15;
          $("abilityDrop").value = 15;
          $("holysym").checked = true;
          $("mesoPotion").checked = true;
          $("baseDrop24").checked = true;
          $("challengerBuff").checked = true;
        }
        render();
      });
    });

    render();
  })();
}
