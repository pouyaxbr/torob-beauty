import {createHash,timingSafeEqual} from "node:crypto";
import {createInventoryStore,InventoryError} from "./inventory-store.ts";
import type {Database, SqlExecutor} from "./database.ts";
import { compactSalonAddress } from "../beauty/address.ts";
import { neighborhoodAt } from "../booking/neighborhoods.ts";
import type {InventorySnapshot} from "../booking/inventory-actions.ts";
import {createInventoryOutbox, inventoryWebhookConfig} from "./inventory-webhook.ts";

async function limitedBody(request:Request,limit:number){
 const reader=request.body?.getReader();if(!reader)return "";
 let bytes=0;const chunks:Uint8Array[]=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>limit){await reader.cancel();throw new InventoryError("درخواست بیش از حد بزرگ است.",413);}chunks.push(value);}}finally{reader.releaseLock();}
 return Buffer.concat(chunks).toString("utf8");
}
export async function createInventoryService(db:Database,key:string, webhook = inventoryWebhookConfig()){
 if(key.length<24)throw Error("Inventory service key must be configured");
const outbox = webhook && await createInventoryOutbox(db, webhook);
const store = await createInventoryStore(db, Date.now, outbox ? publishInventory : undefined);
const { createMixinAccounts } =
  await import("./mixin-accounts.ts");
const { scopedInventory } = await import("../booking/mixin-model.ts");
const accounts = await createMixinAccounts(db);
const { createResourceImages } = await import("./resource-images.ts");
const images = await createResourceImages(db);
const {createShopperAccounts,shopperOrders}=await import("./shopper-account.ts");
const shoppers=await createShopperAccounts(db);
const {createSalonReviews,reviewEligible}=await import("./salon-reviews.ts");
const reviews=await createSalonReviews(db, outbox ? publishCurrentInventory : undefined);
async function publishInventory(tx: SqlExecutor, snapshot: InventorySnapshot) {
  await outbox?.enqueue(tx, await reviews.enrich(snapshot, tx));
}
async function publishCurrentInventory(tx: SqlExecutor) {
  const { rows: [snapshot] } = await tx.query<InventorySnapshot>(
    "select data,revision from sport_demo_inventory where id=1 for update",
  );
  await publishInventory(tx, snapshot);
}
if (outbox) await db.transaction(publishCurrentInventory);
const {createBookingHandoff}=await import("./booking-handoff.ts");
const handoff=await createBookingHandoff(db);
const {createBeautyCatalog}=await import("./beauty-catalog.ts");
const beautyCatalog=await createBeautyCatalog(db);
const {createReferralCatalog}=await import("./referral-catalog.ts");
const referralCatalog=await createReferralCatalog(db);

 const checkout=async(input:any)=>{
  const profile=await shoppers.profile(input.visitorId),customer={firstName:profile.firstName,lastName:profile.lastName,phone:profile.phone};
  const action=input.items?{type:'beauty-cart-checkout' as const,venueId:input.venueId,items:input.items,total:input.total,customer,visitorId:input.visitorId,paymentId:input.requestId,voucher:input.voucher,gatewayType:input.gatewayType}:{type:'demo-checkout' as const,venueId:input.venueId,date:input.date,courtId:input.courtId,time:input.time,total:input.total,extras:input.extras,customer,visitorId:input.visitorId,paymentId:input.requestId,voucher:input.voucher,gatewayType:input.gatewayType};
  const result=await store.mutate(action,input.revision,input.requestId);
  const orders=Object.values(result.data.schedules).flat().filter(s=>s.payment?.gateway?.transactionId===input.requestId);
  return {orderNumber:orders[0]?.bookingOrderNumber||orders[0]?.orderNumber,orderNumbers:[...new Set(orders.map(o=>o.bookingOrderNumber||o.orderNumber))],appointmentCount:orders.length,total:orders.reduce((s,o)=>s+(o.payment?.received||0),0)};
 };
 const {createDemoPayments}=await import('./demo-payment.ts');
 const payments=await createDemoPayments(db,checkout);

 await db.exec("create table if not exists sport_service_attempts(id text primary key,count integer not null,expires_at timestamptz not null)");
 async function consumeAttempt(value:string,limit:number){
  const id=createHash("sha256").update(value).digest("hex");
  const r=await db.query<{count:number}>(`insert into sport_service_attempts values($1,1,now()+interval '5 minutes') on conflict(id) do update set count=case when sport_service_attempts.expires_at<now() then 1 else sport_service_attempts.count+1 end,expires_at=case when sport_service_attempts.expires_at<now() then now()+interval '5 minutes' else sport_service_attempts.expires_at end returning count`,[id]);
  return r.rows[0].count<=limit;
 }
 return async function handle(request:Request){
 const reply=(status:number,data:unknown)=>Response.json(data,{status,headers:{"cache-control":"no-store"}});
  const supplied = Buffer.from(
    request.headers.get("authorization")?.replace(/^Bearer /, "") || "",
  );
  const expected = Buffer.from(key);
  if (
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  )
    return reply(401, { error: "unauthorized" });
  const url = new URL(request.url);
  if (url.pathname === "/inventory-webhook-deliver" && request.method === "POST") {
    return reply(200, { delivery: outbox ? await outbox.deliver() : "disabled" });
  }
  const token = request.headers.get("x-mixin-session") || undefined;
  if(url.pathname==="/referral-catalog"&&request.method==="GET")return reply(200,await referralCatalog.read());
  if(url.pathname==="/referral-crawl"&&request.method==="POST")return reply(200,await referralCatalog.run());
  if(url.pathname==="/beauty-catalog"&&request.method==="GET")return reply(200,await beautyCatalog.publicList());
  if(url.pathname==="/beauty-crawl"&&request.method==="POST")return reply(200,await beautyCatalog.run());
  if (url.pathname !== "/inventory") {
    try {
      const account = await accounts.current(
        typeof token === "string" ? token : undefined,
      );
      if(request.method==="GET" && url.pathname==="/shopper-account") {
        const visitorId=url.searchParams.get("visitorId"),slug=url.searchParams.get("slug");
        if(visitorId!=="demo-athlete")return reply(401,{error:"ابتدا وارد حسابت شو."});
        const snapshot=await store.read(),venue=snapshot.data.venues.find(v=>v.siteSlug===slug && v.published);
        if(!venue)return reply(404,{error:"سالن پیدا نشد."});
        const mine=await reviews.mine(venue.id,visitorId);
        return reply(200,{profile:await shoppers.profile(visitorId),orders:shopperOrders(snapshot.data,venue.id,visitorId).map(o=>({...o,reviewEligible:reviewEligible(o),review:mine.find(r=>r.orderNumber===o.orderNumber)}))});
      }
      if(request.method==="GET" && url.pathname==="/public-reviews") {
        const snapshot=await store.read(),venue=snapshot.data.venues.find(v=>v.id===url.searchParams.get("venueId") && v.published!==false && v.connection==="mixin");
        if(!venue)return reply(404,{error:"سالن پیدا نشد."});
        return reply(200,{reviews:await reviews.publicList(venue.id)});
      }
      if(request.method==="GET" && url.pathname==="/owner-reviews") {
        if(!account?.venueId)return reply(401,{error:"ابتدا وارد حسابت شو."});
        return reply(200,{reviews:await reviews.ownerList(account.venueId)});
      }
      if (request.method === "GET" && url.pathname === "/session")
        return reply(200, { account });
      if (request.method === "GET" && url.pathname === "/owner-inventory") {
        if (!account?.venueId)
          return reply(401, {
            error: "ابتدا وارد حساب و اطلاعات مجموعه را کامل کن.",
          });
        return reply(200, {
          ...scopedInventory(await reviews.enrich(await store.read()), account.venueId, false, true),
          canEdit: true,
          account,
        });
      }
      if (request.method === "GET" && url.pathname === "/site") {
        const snapshot = await store.read();
        const venue = snapshot.data.venues.find(
          (v) =>
            v.siteSlug === url.searchParams.get("slug") &&
            (v.published || v.id === account?.venueId),
        );
        if (!venue)
          return reply(404, { error: "سایت هنوز منتشر نشده یا پیدا نشد." });
        const site = scopedInventory(await reviews.enrich(snapshot), venue.id);
        if (venue.beauty) {
          site.data.venues = site.data.venues.map(salon => ({
            ...salon,
            addressSummary: compactSalonAddress(salon.district, neighborhoodAt(salon.coordinate)),
          }));
        }
        return reply(200, site);
      }
      if (request.method === "GET" && url.pathname === "/image") {
        const image = await images.read(
          url.searchParams.get("id") || "",
          account?.venueId || undefined,
        );
        if (!image) return reply(404, { error: "تصویر پیدا نشد." });
        return reply(200, image);
      }
      if (request.method !== "POST" && request.method !== "PATCH")
        return reply(404, { error: "not_found" });
      const body=await limitedBody(request,url.pathname==="/images"?3000000:32768);
      const input = JSON.parse(body || "{}");
      if (["/register", "/login"].includes(url.pathname)) {
        const client=request.headers.get("x-client-address") || "local";
        if(!await consumeAttempt("auth:"+client,20))return reply(429,{error:"تعداد تلاش ها زیاد است؛ چند دقیقه دیگر امتحان کن."});
        return reply(
          200,
          await accounts[url.pathname === "/register" ? "register" : "login"](
            input,
          ),
        );
      }
      if (url.pathname === "/logout") {
        if (token) await accounts.logout(token);
        return reply(200, { ok: true });
      }
      if(url.pathname==="/issue-handoff"){
        if(input.visitorId!=="demo-athlete")return reply(401,{error:"ابتدا وارد حسابت شو."});
        const snapshot=await store.read();
        try{return reply(200,{ticket:await handoff.issue(snapshot.data,input)});}catch{return reply(400,{error:"سالن در دسترس نیست."});}
      }
      if(url.pathname==="/consume-handoff"){
        const result=await handoff.consume(input.ticket);
        return result?reply(200,result):reply(410,{error:"مهلت انتقال تمام شده؛ دوباره از ترب بیوتی اقدام کن."});
      }
      if(url.pathname==="/shopper-review") {
        if(input.visitorId!=="demo-athlete")return reply(401,{error:"ابتدا وارد حسابت شو."});
        const snapshot=await store.read(),venue=snapshot.data.venues.find(v=>v.siteSlug===input.slug && v.published);
        if(!venue)return reply(404,{error:"سالن پیدا نشد."});
        return reply(200,{review:await reviews.submit(snapshot.data,venue.id,input.visitorId,input)});
      }
      if(url.pathname==="/shopper-profile") {
        if(input.visitorId!=="demo-athlete")return reply(401,{error:"ابتدا وارد حسابت شو."});
        try{return reply(200,{profile:await shoppers.update(input.visitorId,input)});}catch(e){return reply(400,{error:e instanceof Error?e.message:"درخواست انجام نشد."});}
      }
      if(url.pathname==="/public-discount") {
        const {discountQuote}=await import("../booking/discounts.ts");
        const {todayTehran}=await import("../booking/calendar.ts");
        const snapshot=await store.read(),venue=snapshot.data.venues.find(v=>v.id===input.venueId && v.published);
        if(!venue)return reply(404,{error:"سالن پیدا نشد."});
        try{return reply(200,{discount:discountQuote(venue.discounts,input.code,input.subtotal,todayTehran())});}catch(e){return reply(400,{error:e instanceof Error?e.message:"درخواست انجام نشد."});}
      }
      if(url.pathname==="/public-checkout") {
        if(input.visitorId!=="demo-athlete")return reply(401,{error:"ابتدا وارد حسابت شو."});
        return reply(200,await checkout(input));
      }
      if(url.pathname==='/payment-create'){
        const snapshot=await store.read(),venue=snapshot.data.venues.find(v=>v.id===input.venueId&&v.published);
        if(!venue?.siteSlug)return reply(404,{error:'سالن پیدا نشد.'});
        const {salonPath}=await import('../beauty/site.ts');return reply(200,await payments.issue(input,salonPath(venue)));
      }
      if(url.pathname==='/payment-status')return reply(200,await payments.status(input.token,input.visitorId));
      if(url.pathname==='/payment-complete')return reply(200,await payments.complete(input.token,input.visitorId,input.outcome));

      if (!account) return reply(401, { error: "ابتدا وارد حسابت شو." });
      if(url.pathname==="/owner-reviews" && account.venueId){await reviews.moderate(account.venueId,input);return reply(200,{reviews:await reviews.ownerList(account.venueId)});}
      if (url.pathname === "/password") {
        const attemptKey="password:"+account.id;
        if(!await consumeAttempt(attemptKey,10))return reply(429,{error:"تعداد تلاش ها زیاد است؛ چند دقیقه دیگر امتحان کن."});
        await accounts.changePassword(account, input, token!);
        await db.query("delete from sport_service_attempts where id=$1",[createHash("sha256").update(attemptKey).digest("hex")]);
        return reply(200, { ok: true });
      }
      if (url.pathname === "/profile") {
        await accounts.updateProfile(account, input);
        return reply(200, { account: await accounts.current(token) });
      }
      if (url.pathname === "/images" && account.venueId) {
        return reply(200, { id: await images.upload(account.venueId, input) });
      }
      if (url.pathname === "/onboarding") {
        await accounts.onboard(account, input);
        return reply(200, { account: await accounts.current(token) });
      }
      if (url.pathname === "/owner-inventory" && account.venueId) {
        let action=input.action;
        const result = await store.mutate(
          action,
          input.revision,
          input.requestId,
          account.venueId,
        );
        return reply(200, {
          ...scopedInventory(result, account.venueId, false, true),
          canEdit: true,
        });
      }
      return reply(404, { error: "not_found" });
    } catch (error) {
      return reply(error instanceof InventoryError ? error.status : 400, {
        error:
          error instanceof InventoryError
            ? error.message
            : "درخواست انجام نشد.",
      });
    }
  }
  try {
    if (request.method === "GET") return reply(200, await reviews.enrich(await store.read()));
    if (request.method !== "PATCH")
      return reply(405, { error: "method_not_allowed" });
    const body=await limitedBody(request,32768);
    const { action, revision, requestId } = JSON.parse(body);
    return reply(200, await store.mutate(action, revision, requestId));
  } catch (error) {
    return reply(error instanceof InventoryError ? error.status : 500, {
      error:
        error instanceof InventoryError ? error.message : "ذخیره انجام نشد.",
    });
  }
 };
}
