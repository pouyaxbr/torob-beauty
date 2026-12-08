import test from "node:test";
import assert from "node:assert/strict";
import { publicServicesFor } from "../src/lib/beauty/catalog.ts";
import { demoSlots } from "../src/lib/beauty/demo.ts";
import { applyReferralObservation, parseReferralPage, selectedReferral } from "../src/lib/beauty-crawler/referrals.ts";

test("the men's hair list contains only services offered for that audience and category", () => {
  assert.deepEqual(publicServicesFor("men","hair").map(s=>s.id), ["full-grooming","haircut","beard","color","hair-styling","groom","hair-straighten"]);
  const haircut = audience => publicServicesFor(audience,"hair").find(service=>service.id==="haircut")?.label;
  assert.equal(haircut("men"),"اصلاح مو");
  assert.equal(haircut("women"),"کوتاهی مو");
  assert.deepEqual(publicServicesFor("men","nails"), []);
  assert.equal(publicServicesFor("women","nails").length, 2);
});

test("doctorcut publishes service prices in toman and does not use working hours as availability", () => {
  const page = '<button wire:key="service-1" wire:click="selectService(1)"><span><span>اصلاح سر و صورت</span><span>۴۵ دقیقه</span></span><span>۵۵۰٬۰۰۰ تومان</span></button>'
    + '<button wire:key="service-2" wire:click="selectService(2)"><span><span>اصلاح صورت</span><span>۱۵ دقیقه</span></span><span>۱۵۰٬۰۰۰ تومان</span></button>';
  const report = parseReferralPage("doctorcut", page, "men");
  assert.deepEqual(report.services.map(({serviceId,price,durationMinutes})=>[serviceId,price,durationMinutes]), [["full-grooming",550000,45],["beard",150000,15]]);
  assert.deepEqual(report.appointments, []);
});

test("referrals can use a standard offer catalog without a site-specific service selector", () => {
  const schema = {
    "@type": "HairSalon",
    openingHours: "Mo-Su 11:00-20:00",
    makesOffer: [{ price: "1500000", priceCurrency: "IRR", itemOffered: { name: "اصلاح صورت", duration: "PT15M" } }],
  };
  const page = '<script type="application/ld+json">' + JSON.stringify(schema) + "</script>";
  const report = parseReferralPage("loooi", page, "men");
  assert.deepEqual(report.services.map(({ serviceId, price, durationMinutes }) => [serviceId, price, durationMinutes]),
    [["beard", 150000, 15]]);
  assert.deepEqual(report.appointments, []);
  assert.equal(report.coverage, undefined);
});

test("a nail design called amber does not become a hair price, and price ranges use their lower bound", () => {
  const row = (name, price) => `<div><div><p class="work-name">${name}</p></div><div class="price-box">${price}</div></div>`;
  const page = "<h3>ناخن کاشت</h3>" + row("آمبره", "۴۰٬۰۰۰ تومان")
    + "<h3>مو</h3>" + row("آمبره", "از ۱٬۲۰۰٬۰۰۰ تومان") + row("براشینگ", "۸۰٬۰۰۰ تا ۲٬۰۰۰٬۰۰۰ تومان");
  const report = parseReferralPage("farimah",page,"women");
  assert.deepEqual(report.services.map(s=>[s.serviceId,s.price]),[["hair-lightening",1200000],["blowdry",80000]]);
});

test("goodiflow time and haircut price are visible only for the verified day and fresh data", () => {
  const date="2026-12-17";
  const days = [{date,closed:false,slots:[{startMinute:450,durationMinutes:90,haircutPriceToman:19000000,available:true,addons:[{title:"اصلاح ریش"}]},
    {startMinute:540,durationMinutes:90,haircutPriceToman:19000000,available:false}]}];
  const page = '<script>self.__next_f.push(' + JSON.stringify([1,"7:"+JSON.stringify(["$", "root", null, {days}])+"\n"]) + ')</script>';
  const report = parseReferralPage("goodiflow",page,"men");
  assert.equal(report.appointments.length,1);
  assert.equal(report.services[0].name,"اصلاح مو");
  assert.deepEqual(report.addons,["اصلاح ریش"]);
  const observedAt="2026-12-17T06:00:00+03:30";
  const venue=applyReferralObservation(selectedReferral("goodiflow"),"goodiflow",report,observedAt);
  assert.deepEqual(venue.source.addons,["اصلاح ریش"]);
  const selection={audience:"men",category:"hair",serviceId:"haircut",date};
  assert.deepEqual(demoSlots(venue,selection,date,Date.parse(observedAt)).map(s=>[s.time,s.price]),[["07:30",19000000]]);
  assert.deepEqual(demoSlots(venue,selection,"2026-12-18",Date.parse(observedAt)),[]);
  assert.deepEqual(demoSlots(venue,selection,date,Date.parse(observedAt)+3600001),[]);
});

test("a verified referral time remains available when its price is missing", async () => {
  const { todayTehran } = await import("../src/lib/sport/club-calendar.ts");
  const { shiftDate } = await import("../src/lib/sport/catalog.ts");
  const { daySummary, pricedBeautySlots, referralDayKnown } = await import("../src/lib/beauty/demo.ts");
  const now = Date.now();
  const date = shiftDate(todayTehran(now), 1);
  const days = [{ date, closed: false, slots: [{ startMinute: 450, durationMinutes: 90, available: true }] }];
  const payload = JSON.stringify([1, "7:" + JSON.stringify(["$", "root", null, { days }]) + "\n"]);
  const report = parseReferralPage("goodiflow", "<script>self.__next_f.push(" + payload + ")</script>", "men");
  assert.equal(report.appointments[0].price, null);
  const venue = applyReferralObservation(selectedReferral("goodiflow"), "goodiflow", report, new Date(now).toISOString());
  const selection = { audience: "men", category: "hair", serviceId: "haircut", date };
  const slots = demoSlots(venue, selection, date, now);
  assert.deepEqual(slots.map(slot => [slot.time, slot.priceUnavailable]), [["07:30", true]]);
  assert.deepEqual(pricedBeautySlots(slots), []);
  assert.equal(referralDayKnown(venue, date, ["haircut"], now), true);
  assert.deepEqual(daySummary(selection, date, venue), {
    ready: true, count: 1, minimum: null, from: 450, to: 540,
  });
});

test("pilot persists checked days, removes taken appointments, and retains the previous observation on failure", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { createReferralCatalog } = await import("../src/lib/server/referral-catalog.ts");
  const db = new PGlite();
  try {
    let now = Date.parse("2026-12-17T06:00:00+03:30");
    const date = "2026-12-17", selection = {audience:"men",category:"hair",serviceId:"haircut",date};
    const appointment = {date,time:"09:00",duration:90,price:2000000,serviceId:"haircut"};
    const { referralDayKnown } = await import("../src/lib/beauty/demo.ts");
    let response = { services:[{serviceId:"haircut",category:"hair",name:"اصلاح مو",price:null,durationMinutes:null}],
      appointments:[appointment], coverage:{serviceId:"haircut",dates:[date]}, amenities:[] };
    const catalog = await createReferralCatalog(db, async () => {
      if (!response) throw Error("http_503");
      return response;
    }, () => now);
    assert.deepEqual((await catalog.read()).report, null);
    const runs = await Promise.all([catalog.run(), catalog.run()]);
    assert.deepEqual(runs.map(r=>r.status).sort(), ["ok","skipped"]);
    let saved = await catalog.read();
    assert.equal(demoSlots(saved.venue,selection,date,now).length,1);
    now += 900001;
    response = {...response,appointments:[]};
    assert.equal((await catalog.run()).appointments,0);
    saved = await catalog.read();
    assert.deepEqual(demoSlots(saved.venue,selection,date,now),[]);
    assert.equal(referralDayKnown(saved.venue,date,["haircut"],now),true);
    assert.equal(referralDayKnown(saved.venue,"2026-12-18",["haircut"],now),false);
    now += 900001;
    response = null;
    assert.equal((await catalog.run()).reason,"http_503");
    const after = await catalog.read();
    assert.equal(after.venue.source.observedAt,saved.venue.source.observedAt);
    assert.equal(referralDayKnown(after.venue,date,["haircut"],now+3600000),false);
  } finally { await db.close(); }
});

test("a valid closed day and a changed booking-page schema yield different results", () => {
  const day = {date:"2026-12-17",closed:true,slots:[]};
  const page = '<script>self.__next_f.push(' + JSON.stringify([1,"7:"+JSON.stringify(["$", "root", null, {days:[day]}])+"\n"]) + ')</script>';
  const good = parseReferralPage("goodiflow",page,"men");
  assert.deepEqual(good.coverage.dates,["2026-12-17"]);
  assert.deepEqual(good.appointments,[]);
  assert.equal(parseReferralPage("goodiflow","<html>جدول تغییر کرده</html>","men").coverage,undefined);
});
