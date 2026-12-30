import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { DEFAULT_SETTINGS } from "../../shared/defaultSettings.js";
import { DESIGN_SECTIONS, DEFAULT_WEBSITE_DESIGN, designSnapshotFromSettings, isDesignOverrides, isWebsiteDesign, normalizeWebsiteDesign, publicWebsiteDesign } from "../../shared/websiteDesign.js";
import { createApp } from "../src/mysql/app.js";
import { getSettings, validateSettings } from "../src/mysql/store.js";
import { hashPassword } from "../src/mysql/auth.js";
import { inspectDesignAsset } from "../src/mysql/designAssets.js";
import { sendStorefront } from "../src/storefront.js";

const PNG=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2lIAAAAASUVORK5CYII=","base64");
test("typed full-site overrides reject unsafe fields and preserve theme defaults",()=>{
  assert.ok(isWebsiteDesign(DEFAULT_WEBSITE_DESIGN));
  assert.deepEqual(normalizeWebsiteDesign(null),DEFAULT_WEBSITE_DESIGN);
  for(const section of DESIGN_SECTIONS)for(const field of section.fields){
    const valid=field.type==="number"?[0,field.min,field.max]:field.type==="color"?["","#aabbcc"]:field.type==="text"?["","Fixture"]:field.type==="select"?field.options:field.type==="order"?[[],[...field.options].reverse()]:["","https://example.test/image.png","/api/design-assets/"+"a".repeat(32)];
    for(const value of valid)assert.ok(isDesignOverrides({[section.id]:{[field.key]:value}}),section.id+"."+field.key);
  }
  for(const bad of [
    {palette:{wallpaper:"javascript:alert(1)"}},{palette:{wallpaper:"data:image/svg+xml;base64,xx"}},
    {palette:{primary:"red;url(x)"}},{header:{menuOrder:["home","home"]}},{home:{headlineSize:1000}},
    {admin:{loginWidth:-2}},{home:{headlineEn:"bad\u0000"}},{header:{rawCss:"body{x:y}"}}
  ])assert.equal(isDesignOverrides(bad),false);
  const initial=designSnapshotFromSettings(DEFAULT_SETTINGS);
  assert.equal("complaintEmail" in initial,false);assert.equal("ownersEn" in initial,false);
  assert.equal("services" in initial,false);
  assert.equal(inspectDesignAsset(Buffer.from("<svg onload=alert(1)>"),"image/png"),null);
  assert.equal(inspectDesignAsset(PNG,"image/svg+xml"),null);
  assert.equal(inspectDesignAsset(Buffer.alloc(2*1024*1024+1),"image/png"),null);
  assert.equal(inspectDesignAsset(PNG,"image/png").mime,"image/png");
});

test("authenticated settings, profiles, restoration and uploaded assets persist without exposing private history",async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"kw-website-design-"));
  const rows=new Map([["complaintEmail",JSON.stringify("fixture@example.test")],["ownersEn",JSON.stringify("Fixture Owner")]]);
  const hash=await hashPassword("test-only-password-123");
  const db={
    query:async sql=>{assert.match(sql,/SELECT .key., value FROM settings/);return [[...rows].filter(([key])=>!key.startsWith("designAsset:")).map(([key,value])=>({key,value}))];},
    execute:async(sql,args)=>{
      if(sql.startsWith("SELECT * FROM admin_users"))return [[{id:1,password_hash:hash}]];
      if(sql.startsWith("SELECT id FROM admin_users"))return [[{id:1}]];
      if(sql.startsWith("SELECT value FROM settings"))return [rows.has(args[0])?[{value:rows.get(args[0])}]:[]];
      assert.match(sql,/INSERT INTO settings/);rows.set(args[0],args[1]);return [{affectedRows:1}];
    },beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
  };
  const pool={...db,getConnection:async()=>db};let app;
  const login=async()=>({Authorization:"Bearer "+(await request(app).post("/api/admin/login").send({username:"fixture",password:"test-only-password-123"}).expect(200)).body.token});
  try {
    app=await createApp(pool,dir);
    await request(app).put("/api/admin/settings").send({websiteDesign:DEFAULT_WEBSITE_DESIGN}).expect(401);
    await request(app).post("/api/admin/design-assets").attach("image",PNG,{filename:"sample.png",contentType:"image/png"}).expect(401);
    const auth=await login();
    await request(app).post("/api/admin/design-assets").set(auth).attach("image",Buffer.from("<svg onload=alert(1)>"),{filename:"fake.png",contentType:"image/png"}).expect(400);
    const uploaded=(await request(app).post("/api/admin/design-assets").set(auth).attach("image",PNG,{filename:"sample.png",contentType:"image/png"}).expect(201)).body.url;
    assert.match(uploaded,/^\/api\/design-assets\/[a-f0-9]{32}$/);
    const duplicate=(await request(app).post("/api/admin/design-assets").set(auth).attach("image",PNG,{filename:"same.png",contentType:"image/png"}).expect(201)).body.url;
    assert.equal(duplicate,uploaded);assert.equal([...rows.keys()].filter(k=>k.startsWith("designAsset:")).length,1);
    let asset=await request(app).get(uploaded).expect(200).expect("Content-Type",/image\/png/).expect("X-Content-Type-Options","nosniff");
    assert.deepEqual(asset.body,PNG);
    await request(app).get("/api/design-assets/not-real").expect(404);
    await request(app).put("/api/admin/settings").set(auth).send({cardTheme:{glowColorMode:"custom",glowColor:"#1246ef",glowColor2:"#f7aa22",glowColor3:"#22efb9"}}).expect(200);
    const before=designSnapshotFromSettings(await getSettings(pool));
    assert.equal(before.cardTheme.glowColor2,"#f7aa22");assert.equal(before.cardTheme.glowColor3,"#22efb9");
    const design=structuredClone(DEFAULT_WEBSITE_DESIGN);
    design.overrides.header.nameEn="Global Fixture";design.overrides.header.logo=uploaded;design.overrides.home.heroVisible="hide";
    design.overrides.palette.wallpaper=uploaded;design.overrides.responsive.mobileColumns=2;
    design.previous=before;
    design.profiles=[{id:"private-one",name:"Private Profile",design:before}];design.activeProfileId="private-one";
    assert.ok(isWebsiteDesign(design));
    await request(app).put("/api/admin/settings").set(auth).send({websiteDesign:design}).expect(200);
    await request(app).put("/api/admin/settings").set(auth).send({websiteDesign:{...design,overrides:{palette:{primary:"bad"}}}}).expect(400);
    const api=(await request(app).get("/api/settings").expect(200)).body.settings;
    assert.deepEqual(api.websiteDesign,publicWebsiteDesign(design));
    assert.equal(api.websiteDesign.profiles.length,0);assert.equal(api.websiteDesign.previous,null);
    assert.equal(api.complaintEmail,"fixture@example.test");assert.equal(api.ownersEn,"Fixture Owner");
    const privateSettings=(await request(app).get("/api/admin/settings").set(auth).expect(200)).body.settings;
    assert.deepEqual(privateSettings.websiteDesign,normalizeWebsiteDesign(design));
    assert.equal(privateSettings.websiteDesign.profiles[0].design.cardTheme.glowColor3,"#22efb9");
    assert.equal(privateSettings.websiteDesign.previous.cardTheme.glowColor2,"#f7aa22");
    // A restart drops authentication sessions, but the same settings table and
    // uploaded asset remain available. Restore uses only prior appearance.
    app.locals.cleanup();app=await createApp(pool,dir);
    assert.deepEqual((await request(app).get("/api/settings").expect(200)).body.settings.websiteDesign,publicWebsiteDesign(design));
    asset=await request(app).get(uploaded).expect(200);assert.deepEqual(asset.body,PNG);
    const freshAuth=await login();
    const restored={...design,overrides:before.overrides,previous:designSnapshotFromSettings(await getSettings(pool))};
    await request(app).put("/api/admin/settings").set(freshAuth).send({websiteDesign:restored,websiteTheme:before.websiteTheme,cardTheme:before.cardTheme,seasonal:before.seasonal,footerTheme:before.footerTheme,buttonHover:before.buttonHover}).expect(200);
    assert.deepEqual((await getSettings(pool)).websiteDesign.overrides,before.overrides);
    assert.equal((await getSettings(pool)).cardTheme.glowColor2,"#f7aa22");assert.equal((await getSettings(pool)).cardTheme.glowColor3,"#22efb9");
    assert.equal((await getSettings(pool)).ownersEn,"Fixture Owner");
    // Bootstrap never leaks private saved profiles or previous restore data.
    const dist=path.join(dir,"fixture-dist");await fs.mkdir(dist);await fs.writeFile(path.join(dist,"index.html"),"<html><head></head><body></body></html>");
    let html="";const res={set(){return this},type(){return this},send(value){html=value;return this}};
    await sendStorefront({path:"/",query:{}},res,dist,()=>[],()=>getSettings(pool));
    assert.match(html,/initial-website-design/);assert.ok(!html.includes("Private Profile"));assert.ok(!html.includes("private-one"));
    assert.equal(validateSettings({websiteDesign:restored}).websiteDesign.version,1);
  }finally {app?.locals.cleanup();await fs.rm(dir,{recursive:true,force:true});}
});
