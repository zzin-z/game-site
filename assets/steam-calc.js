/* ==========================================================================
   스팀 인디게임 수익·손익 계산기 — 계산 로직
   정산 순서(스팀웍스 Taxes FAQ 기준 단순화):
     총매출(부가세 포함) → 환불·차지백 차감 → 부가세 제외 → 스팀 수수료
     → (미국 매출분) 원천징수 → 개발자 몫
   근거(2026.12.16 확인):
     - 수수료 구간: 게임별 누적 조정 매출 $10M까지 30%, $10M~$50M 25%, 그 이상 20%
     - 환불: 구매 후 14일 이내 + 플레이 2시간 미만
     - 부가세: 스팀 가격은 세금 포함가 (한국 10%)
     - 한미 조세조약 저작권 로열티 원천징수 10% (세금 인터뷰 미이행 시 30%)
     - Steam Direct 등록비 $100, 조정 매출 $1,000 달성 시 회수
   ========================================================================== */
"use strict";

var STEAM_DEFAULTS = {
  price: 9.99,      // 판매가 USD (부가세 포함 표시가)
  units: 3000,      // 예상 판매량
  discount: 15,     // 평균 할인율 %
  refund: 8,        // 환불률 %
  vat: 10,          // 부가세 %
  fee: 30,          // 스팀 수수료 %
  usShare: 35,      // 미국 매출 비중 %
  wh: 10,           // 원천징수 %
  fx: 1344.4,       // 원/달러
  devCost: 0        // 개발·마케팅 비용 (원)
};

function computeSteam(input) {
  var o = {};
  for (var k in STEAM_DEFAULTS) {
    if (Object.prototype.hasOwnProperty.call(STEAM_DEFAULTS, k)) {
      o[k] = (input && input[k] !== undefined && input[k] !== null && input[k] !== "")
        ? Number(input[k])
        : STEAM_DEFAULTS[k];
    }
  }
  var clamp = function (v, lo, hi) {
    if (!isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  };

  var price = Math.max(0, o.price);
  var units = Math.max(0, o.units);
  var discount = clamp(o.discount, 0, 95);
  var refund = clamp(o.refund, 0, 80);
  var vat = clamp(o.vat, 0, 30);
  var fee = clamp(o.fee, 0, 40);
  var usShare = clamp(o.usShare, 0, 100);
  var wh = clamp(o.wh, 0, 30);
  var fx = o.fx > 0 ? o.fx : STEAM_DEFAULTS.fx;
  var devCost = Math.max(0, o.devCost);

  var gross = price * units * (1 - discount / 100);          // 실제 결제된 총액
  var refundAmt = gross * (refund / 100);
  var afterRefund = gross - refundAmt;
  var vatAmt = afterRefund * (vat / 100) / (1 + vat / 100);  // 표시가에 포함된 세금
  var net = afterRefund - vatAmt;                             // 조정 매출(순수익)
  var steamCut = net * (fee / 100);
  var beforeWh = net - steamCut;
  var whAmt = beforeWh * (usShare / 100) * (wh / 100);
  var devUsd = beforeWh - whAmt;
  var devKrw = devUsd * fx;

  var registerFee = net >= 1000 ? 0 : 100;                    // $1,000 미달이면 회수 전
  var devAfterFeeKrw = devKrw - registerFee * fx;

  var paidUnits = units * (1 - refund / 100);
  var perUnitKrw = paidUnits > 0 ? devKrw / paidUnits : 0;
  var takeRate = gross > 0 ? (1 - devUsd / gross) * 100 : 0;

  var netPerUnitUsd = price * (1 - discount / 100) * (1 - refund / 100) *
    (1 - vat / (100 + vat)) * (1 - fee / 100) * (1 - (usShare / 100) * (wh / 100));
  var breakevenUnits = netPerUnitUsd > 0
    ? Math.ceil((devCost / fx + 100) / netPerUnitUsd)
    : 0;

  var profit = devAfterFeeKrw - devCost;

  return {
    gross: gross,
    refundAmt: refundAmt,
    vatAmt: vatAmt,
    net: net,
    steamCut: steamCut,
    whAmt: whAmt,
    devUsd: devUsd,
    devKrw: devKrw,
    registerFee: registerFee,
    devAfterFeeKrw: devAfterFeeKrw,
    perUnitKrw: perUnitKrw,
    takeRate: takeRate,
    paidUnits: paidUnits,
    breakevenUnits: breakevenUnits,
    profit: profit,
    devCost: devCost,
    fx: fx,
    price: price,
    units: units,
    discount: discount,
    refund: refund,
    vat: vat,
    fee: fee,
    usShare: usShare,
    wh: wh,
    /* 한 장 더 팔 때 늘어나는 실수령(원) */
    marginalKrw: netPerUnitUsd * fx
  };
}

/* ---------------------------------------------------------------- 화면 연결 */
if (typeof document !== "undefined" && document.getElementById("steam-form")) {
  (function () {
    var form = document.getElementById("steam-form");
    var $ = function (id) { return document.getElementById(id); };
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
          if (a >= 10000) return sep(n / 10000, 1) + "만";
          return sep(n, 0);
        },
        usd: function (n) { return isFinite(n) ? "$" + sep(n, 2) : "–"; }
      };
    })();

    function readInputs() {
      function n(id, dflt) {
        var raw = $(id).value;
        var v = Number(raw);
        return (raw === "" || raw === null || !isFinite(v)) ? dflt : v;
      }
      return {
        price: n("price", 9.99),
        units: n("units", 0),
        discount: n("discount", 15),
        refund: n("refund", 8),
        vat: n("vat", 10),
        fee: n("fee", 30),
        usShare: n("usShare", 35),
        wh: n("wh", 10),
        fx: n("fx", 1344.4),
        devCost: n("devCost", 0) * 10000  // 만 원 단위 입력
      };
    }

    function render() {
      var r = computeSteam(readInputs());

      $("devKrw").textContent = U.won(r.devAfterFeeKrw) + "원";
      $("devKrwSub").textContent = U.usd(r.devUsd) + " × " + U.num(r.fx, 1) + "원";
      $("perUnit").textContent = U.num(r.perUnitKrw, 0) + "원";
      $("takeRate").textContent = U.num(r.takeRate, 1) + "%";
      $("profitVal").textContent = (r.profit >= 0 ? "+" : "") + U.won(r.profit) + "원";
      $("profitVal").className = "v " + (r.profit >= 0 ? "good" : "bad");
      $("breakeven").textContent = r.breakevenUnits > 0 ? U.num(r.breakevenUnits) + "장" : "–";

      $("rowGross").textContent = U.usd(r.gross);
      $("rowRefund").textContent = "−" + U.usd(r.refundAmt);
      $("rowVat").textContent = "−" + U.usd(r.vatAmt);
      $("rowNet").textContent = U.usd(r.net);
      $("rowFee").textContent = "−" + U.usd(r.steamCut);
      $("rowWh").textContent = "−" + U.usd(r.whAmt);
      $("rowDev").textContent = U.usd(r.devUsd);
      $("rowKrw").textContent = U.won(r.devKrw) + "원";
      $("rowFeeUsd").textContent = U.usd(r.registerFee);

      var notes = [];
      if (r.breakevenUnits > 0) {
        if (r.devCost > 0) {
          notes.push("개발비 " + U.won(r.devCost) + "원을 포함한 본전 판매량은 약 " +
            U.num(r.breakevenUnits) + "장입니다(등록비 $100 포함).");
        } else {
          notes.push("개발비를 넣지 않으면 등록비 $100까지 회수하는 데 약 " +
            U.num(r.breakevenUnits) + "장이 필요합니다.");
        }
      }
      if (r.registerFee > 0) {
        notes.push("조정 매출이 $1,000을 넘지 않아 Steam Direct 등록비 $100이 아직 회수되지 않은 상태로 계산했습니다.");
      }
      if (r.fee <= 30) {
        notes.push("수수료 30% 구간은 게임 하나의 누적 조정 매출 1,000만 달러($10M)까지입니다. 대부분의 인디 게임이 이 구간에 머뭅니다.");
      }
      if (r.wh > 10) {
        notes.push("원천징수 " + U.num(r.wh, 1) + "%는 세금 인터뷰(W-8BEN)를 하지 않았거나 조약 적용을 못 받은 경우입니다. 10%로 낮추면 실수령이 늘어납니다.");
      }
      $("steamNotes").innerHTML = notes.map(function (t) {
        return '<div class="notice">' + t + "</div>";
      }).join("");

      $("steamCopy").textContent =
        "[게임덱] 스팀 수익 시뮬레이션\n" +
        "판매가 $" + U.num(r.price, 2) + " · 판매량 " + U.num(r.units) + "장 · 평균 할인 " + U.num(r.discount, 1) + "%\n" +
        "환불 " + U.num(r.refund, 1) + "% · 부가세 " + U.num(r.vat, 1) + "% · 수수료 " + U.num(r.fee) + "%\n" +
        "총 결제액 " + U.usd(r.gross) + " → 개발자 몫 " + U.usd(r.devUsd) + "\n" +
        "실수령 " + U.won(r.devAfterFeeKrw) + "원 (1장당 " + U.num(r.perUnitKrw, 0) + "원)\n" +
        "실효 차감률 " + U.num(r.takeRate, 1) + "%\n" +
        "계산: gamedeck.kr/tools/steam-indie-roi.html";
    }

    form.addEventListener("input", render);
    form.addEventListener("change", render);
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });

    Array.prototype.forEach.call(document.querySelectorAll("[data-price]"), function (btn) {
      btn.addEventListener("click", function () {
        $("price").value = btn.getAttribute("data-price");
        render();
      });
    });

    render();
  })();
}
