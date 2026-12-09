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
  const { todayTehran } = await import("../src/lib/booking/calendar.ts");
  const { shiftDate } = await import("../src/lib/booking/catalog.ts");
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
    assert.deepEqual((await catalog.read()).find(row => row.id === "goodiflow").report, null);
    const runs = await Promise.all([catalog.runOne("goodiflow"), catalog.runOne("goodiflow")]);
    assert.deepEqual(runs.map(r=>r.status).sort(), ["ok","skipped"]);
    let saved = (await catalog.read()).find(row => row.id === "goodiflow");
    assert.equal(demoSlots(saved.venue,selection,date,now).length,1);
    now += 900001;
    response = {...response,appointments:[]};
    assert.equal((await catalog.runOne("goodiflow")).appointments,0);
    saved = (await catalog.read()).find(row => row.id === "goodiflow");
    assert.deepEqual(demoSlots(saved.venue,selection,date,now),[]);
    assert.equal(referralDayKnown(saved.venue,date,["haircut"],now),true);
    assert.equal(referralDayKnown(saved.venue,"2026-12-18",["haircut"],now),false);
    now += 900001;
    response = null;
    assert.equal((await catalog.runOne("goodiflow")).reason,"http_503");
    const after = (await catalog.read()).find(row => row.id === "goodiflow");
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

test("checked availability and price evidence retain independent freshness", async () => {
  const { newerReferral } = await import("../src/lib/beauty-crawler/referrals.ts");
  const { referralDayKnown, venueServices } = await import("../src/lib/beauty/demo.ts");
  const initial = selectedReferral("goodiflow");
  const date = "2026-12-17", time = Date.parse(date + "T06:00:00+03:30");
  const checked = applyReferralObservation(initial, "goodiflow", {
    services: [{ serviceId: "haircut", category: "hair", name: "اصلاح مو", durationMinutes: 45, price: 600000 }],
    appointments: [], amenities: [], coverage: { serviceId: "haircut", dates: [date] },
  }, new Date(time).toISOString());
  const metadata = applyReferralObservation(initial, "goodiflow", {
    services: [], appointments: [], amenities: ["پارکینگ"],
  }, new Date(time + 500).toISOString());
  const merged = newerReferral(checked, metadata);
  assert.equal(referralDayKnown(merged, date, ["haircut"], time + 600), true);
  assert.equal(referralDayKnown(merged, date, ["haircut"], time + 3600001), false);
  assert.deepEqual(merged.amenities, ["پارکینگ"]);

  const staticPrice = checked.source.services.find(service => service.serviceId === "haircut");
  const stale = { ...checked, source: { ...checked.source, services: [
    { ...staticPrice, priceObservedAt: new Date(Date.now() - 86400001).toISOString() },
  ] } };
  assert.equal(venueServices(stale, { audience: "men", category: "hair", date })[0].price, 0);
});

test("referral refresh isolates source failures and stores observed services without fabricating coverage", async () => {
  const { PGlite } = await import("@electric-sql/pglite");
  const { createReferralCatalog } = await import("../src/lib/server/referral-catalog.ts");
  const db = new PGlite();
  try {
    const catalog = await createReferralCatalog(db, async id => {
      if (id === "farimah") throw Error("http_429");
      return { amenities: [], appointments: [], services: id === "doctorcut" ? [
        { serviceId: "beard", category: "hair", name: "اصلاح ریش", price: 170000, durationMinutes: 15 },
      ] : [] };
    });
    const run = await catalog.run();
    assert.equal(run.reports.length, 6);
    const rows = new Map((await catalog.read()).map(row => [row.id, row]));
    assert.equal(rows.get("farimah").report.reason, "http_429");
    assert.equal(rows.get("farimah").venue, null);
    assert.equal(rows.get("doctorcut").report.availability, "unknown");
    assert.equal(rows.get("doctorcut").venue.source.services.find(s => s.serviceId === "beard").price, 170000);
    assert.equal(rows.get("loooi").report.reason, "no_mapped_public_data");
    assert.equal((await catalog.run()).status, "skipped");
  } finally { await db.close(); }
});

test("the public Elementor price list separates Nourzha services from nail add-ons", () => {
  const section = (title, items) => `<section><div><h2>${title} (تومان)</h2></div>
    <div class="elementor-widget-price-list">${items.map(([name, price]) => `<div class="elementor-price-list-item">
    <span class="elementor-price-list-title">${name}</span><span class="elementor-price-list-price">${price}</span>
    </div>`).join("")}</div></section>`;
  const page = section("خدمات مو", [["کوتاهی", "۱/۵۰۰/۰۰۰"], ["رنگ مو", "از ۱/۰۰۰/۰۰۰"]]) +
    section("خدمات ناخن", [["مانیکور خشک", "۳۵۰/۰۰۰"], ["فرنچ ساده", "۳۵۰/۰۰۰"], ["پدیکور و ژلیش پا", "۹۵۰/۰۰۰"]]);
  const report = parseReferralPage("nourzha", page, "women");
  assert.deepEqual(report.services.map(service => [service.serviceId, service.price]),
    [["haircut", 1500000], ["color", 1000000], ["gel-manicure", null], ["gel-pedicure", 950000]]);
  assert.deepEqual(report.sourceNailPrices, [{ name: "مانیکور خشک", price: 350000 }]);
  assert.deepEqual(report.serviceAddons, [{ category: "nails", name: "فرنچ", price: 350000 }]);
  assert.deepEqual(report.appointments, []);
});

test("Kati shows open radios for mapped services and treats zero price as unknown", () => {
  const slot = (time, unavailable) => `<div class="wokrkings" data-id="2026-12-19">
    <label><input name="turn_id" ${unavailable ? "disabled" : ""}><p><strong>${time}:00</strong>
    تا <strong>${time}:30</strong>${unavailable ? "رزرو شده" : ""}</p></label></div>`;
  const page = `<form>${slot("13", false)}${slot("14", true)}
    <label><input name="services_id_field[]"><div class="service-info">
    <p class="title">شینیون</p><p class="price">0 تومان</p></div></label></form>`;
  const report = parseReferralPage("kati-jafari", page, "women");
  assert.deepEqual(report.appointments, [{ date: "2026-12-19", time: "13:00",
    duration: 30, serviceId: "updo", price: null }]);
  const venue = applyReferralObservation(selectedReferral("kati-jafari"), "kati-jafari", report, "2026-12-19T07:00:00Z");
  assert.equal(venue.source.observedAt, "2026-12-19T07:00:00Z");
  assert.equal(venue.source.coverage, undefined);
});

test("Loooi uses the base haircut price and excludes windows overlapping reservations", async () => {
  const { mapLoooiCalendar } = await import("../src/lib/beauty-crawler/referrals.ts");
  const { mapLoooiPackage } = await import("../src/lib/beauty-crawler/tiktime.ts");
  const sourceBundle = mapLoooiPackage({ name: "پکیج 3", description: "هیرکات تخصصی+استایل+فیشال+ویتامینه",
    duration: 120, sourcePrice: 5000000 });
  assert.equal(sourceBundle.kind, "bundle");
  assert.deepEqual(sourceBundle.serviceIds, ["haircut", "hair-styling", "skin-care"]);
  const vip = mapLoooiPackage({ name: "وی‌آی پی", description: "نرخ اصلاح بصورت وی آی پی",
    duration: 60, sourcePrice: 4000000 });
  assert.equal(vip.kind, "vip");
  assert.deepEqual(vip.serviceIds, ["haircut"]);
  const date = "2026-12-12";
  const report = mapLoooiCalendar({ date, bookingUrl: "https://tiktime.me/loooi", staff: [{
    name: "متخصص", services: [
      { name: "پکیج 1", description: "هیرکات تخصصی + استایل", duration: 60, sourcePrice: 2000000 },
      { name: "پکیج 2", description: "هیرکات تخصصی + استایل + فیشال سطحی", duration: 60, sourcePrice: 3000000 },
    ],
    calendar: [{ date, workingHours: [{ start: "11:00:00", end: "14:00:00" }],
      reserved: [{ start: "11:30:00", duration: 60, end: "12:30:00" }] }],
  }] }, "men");
  assert.deepEqual(report.services.map(service => [service.serviceId, service.price]), [["haircut", 2000000]]);
  assert.deepEqual(report.appointments.map(slot => [slot.time, slot.price]), [["13:00", 2000000]]);
  assert.equal(report.coverage, undefined);
});
