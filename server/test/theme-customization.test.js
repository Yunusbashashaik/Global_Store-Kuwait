import { DEFAULT_WEBSITE_THEME, WEBSITE_THEMES, INTRO_TIMINGS, isWebsiteTheme, normalizeWebsiteTheme, websiteFooterScene } from "../../shared/websiteTheme.js";
import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { CARD_THEMES, FOOTER_THEMES, DEFAULT_CARD_THEME, DEFAULT_FOOTER_THEME,
  isThemeSettings, normalizeThemeSettings, isOriginalTheme, normalizePopular, CARD_BORDER_GLOW_STYLES, CARD_ADVANCED_DEFAULTS, CARD_ADVANCED_RANGES, CARD_GLOW_FIELDS, isCardMaterialField } from '../../shared/themeCustomization.js';
import { BUTTON_HOVER_EFFECTS, DEFAULT_BUTTON_HOVER, normalizeButtonHover } from '../../shared/buttonHover.js';
import { isActiveOffer, isExpiredOffer, normalizeOfferType } from '../../shared/offers.js';
import { createSchema, getSettings, validateSettings, validateService, serviceFromRow } from '../src/mysql/store.js';
import { createApp } from '../src/mysql/app.js';
import { hashPassword } from '../src/mysql/auth.js';

test('eight independent themes preserve original default and validate all values', () => {
  assert.equal(CARD_THEMES.length,8);assert.equal(FOOTER_THEMES.length,8);
  for (const item of CARD_THEMES) assert.ok(isThemeSettings('cardTheme',{...DEFAULT_CARD_THEME,theme:item.id}));
  for (const item of FOOTER_THEMES) assert.ok(isThemeSettings('footerTheme',{...DEFAULT_FOOTER_THEME,theme:item.id}));
  assert.ok(isOriginalTheme('cardTheme',undefined));assert.ok(isOriginalTheme('footerTheme',undefined));
  assert.deepEqual(normalizeThemeSettings('cardTheme',null),DEFAULT_CARD_THEME);
  for (const cardTheme of [{width:159},{height:561},{width:'220'},{layout:'diagonal'},{sizeMode:'random'},{theme:'other'},{colorValue:'url(https://example.com)'},{animation:'false'},{intensity:101},{button:'invalid'}]) {
    assert.throws(()=>validateSettings({cardTheme}),/Invalid cardTheme/);
  }
  for (const footerTheme of [{primary:'#abc'},{density:'max'},{speed:'turbo'},{glow:-1},{developer:1},{unknown:true}]) {
    assert.throws(()=>validateSettings({footerTheme}),/Invalid footerTheme/);
  }
});

test('nine rounded border glow styles and legacy defaults validate independently', () => {
  assert.equal(CARD_BORDER_GLOW_STYLES.length,9);
  for (const item of CARD_BORDER_GLOW_STYLES) {
    const cardTheme={glowStyle:item.id,glow:true,glowStrength:72,glowColorMode:"custom",glowColor:"#ffcc80",glowColor2:"#de7be2",glowColor3:"#34ccee",glowSpeed:"fast"};
    assert.ok(isThemeSettings("cardTheme",cardTheme));
    assert.equal(validateSettings({cardTheme}).cardTheme.glowStyle,item.id);
    assert.equal(normalizeThemeSettings("cardTheme",cardTheme).glowColor,"#ffcc80");
    assert.equal(normalizeThemeSettings("cardTheme",cardTheme).glowColor2,"#de7be2");
    assert.equal(normalizeThemeSettings("cardTheme",cardTheme).glowColor3,"#34ccee");
  }
  const legacy=normalizeThemeSettings("cardTheme",{glow:false,glowColorMode:"custom",glowColor:"#123456",transparency:62,width:300});
  assert.equal(legacy.glow,false);assert.equal(legacy.glowStyle,"orbit");assert.equal(legacy.transparency,62);assert.equal(legacy.width,300);
  assert.equal(legacy.glowColor,"#123456");assert.equal(legacy.glowColor2,DEFAULT_CARD_THEME.glowColor2);assert.equal(legacy.glowColor3,DEFAULT_CARD_THEME.glowColor3);
  for (const cardTheme of [{glowStyle:"arbitrary"},{glowColor:"url(x)"},{glowColor2:"url(x)"},{glowColor3:"#123"},{glowSpeed:"turbo"},{glowColorMode:"brand"},{glowStrength:101}]) assert.throws(()=>validateSettings({cardTheme}),/Invalid cardTheme/);
  for (const key of CARD_GLOW_FIELDS) assert.equal(isCardMaterialField(key),false);
});
test('advanced card controls honor theme sentinels and reject invalid values', () => {
  for (const [key,[min,max]] of Object.entries(CARD_ADVANCED_RANGES)) {
    assert.equal(CARD_ADVANCED_DEFAULTS[key],0);
    for(const value of [0,min,max]) assert.equal(validateSettings({cardTheme:{[key]:value}}).cardTheme[key],value);
    for(const value of [-1,max+1,"12",min+.5]) assert.throws(()=>validateSettings({cardTheme:{[key]:value}}),/Invalid cardTheme/);
  }
  const options={imageFit:"contain",textAlign:"right",textColorMode:"custom",textColor:"#ffffff",priceColorMode:"custom",priceColor:"#ae7920",buttonColorMode:"custom",buttonColor:"#eeeeee"};
  assert.ok(isThemeSettings("cardTheme",options));
  assert.deepEqual(normalizeThemeSettings("cardTheme",options),{...DEFAULT_CARD_THEME,...options});
  for(const key of Object.keys(CARD_ADVANCED_DEFAULTS)) assert.equal(isCardMaterialField(key),false);
  assert.equal(isCardMaterialField("blur"),true);
  for(const cardTheme of [{imageFit:"stretch"},{textAlign:"justify"},{textColorMode:"invalid"},{priceColor:"red"},{buttonColorMode:"brand"},{buttonColor:"#fff"}]) assert.throws(()=>validateSettings({cardTheme}),/Invalid cardTheme/);
});

test('all five independent hover choices validate and old settings stay unchanged', () => {
  assert.equal(BUTTON_HOVER_EFFECTS.length,5);
  assert.equal(normalizeButtonHover(undefined),DEFAULT_BUTTON_HOVER);
  assert.equal(normalizeButtonHover('invalid'),DEFAULT_BUTTON_HOVER);
  for(const item of BUTTON_HOVER_EFFECTS)assert.equal(validateSettings({buttonHover:item.id}).buttonHover,item.id);
  for(const buttonHover of ['invalid',{},true,null,'<script>'])assert.throws(()=>validateSettings({buttonHover}),/Invalid button hover/);
});

test('seven website designs plus original, validated custom accents and slower intro', () => {
  assert.equal(WEBSITE_THEMES.length,8);
  assert.equal(normalizeWebsiteTheme(undefined).theme,'original');
  assert.equal(INTRO_TIMINGS[DEFAULT_WEBSITE_THEME.introSpeed].hold+INTRO_TIMINGS[DEFAULT_WEBSITE_THEME.introSpeed].reveal,4300);
  for(const item of WEBSITE_THEMES) {
    const websiteTheme={...DEFAULT_WEBSITE_THEME,theme:item.id};
    assert.ok(isWebsiteTheme(websiteTheme));assert.deepEqual(validateSettings({websiteTheme}).websiteTheme,websiteTheme);
  }
  for(const websiteTheme of [null,true,'jade',[],{theme:'invalid'},{introSpeed:'turbo'},{primaryColor:'url(x)'},{secondaryColor:'#xyz'},{introEnabled:'false'},{cardOverride:1},{__unexpected:'bad'}]){
    assert.throws(()=>validateSettings({websiteTheme}),/Invalid website theme/);
  }
  const choice={...DEFAULT_WEBSITE_THEME,theme:'jade',introSpeed:'cinematic',primaryColor:'#81e6b3'};
  assert.deepEqual(normalizeWebsiteTheme({cardOverride:true},choice),{...choice,cardOverride:true});
  assert.deepEqual(normalizeWebsiteTheme({theme:'bad',primaryColor:'invalid'}),DEFAULT_WEBSITE_THEME);
});

test('Popular and New Year offer are independent, old rows default to false, expiry follows existing offers', () => {
  assert.equal(normalizePopular('true'),true);assert.equal(normalizePopular('0'),false);
  assert.throws(()=>normalizePopular('yes'),/Popular/);
  assert.equal(serviceFromRow({id:'old',price_month:1,price_year:8}).popular,false);
  const future=new Date(Date.now()+86400000).toISOString();
  const service=validateService({nameEn:'Fixture',prices:{month:1,year:8},popular:'true',offerType:'newYear',offerExpiresAt:future});
  assert.equal(service.popular,true);assert.equal(service.offerType,'newYear');assert.ok(isActiveOffer(service));
  assert.ok(isExpiredOffer(service,Date.parse(future)+1));
  assert.equal(normalizeOfferType('New Year Offer'),'newYear');
  assert.equal(validateService({descriptionEn:'Other edit'},service).popular,true);
  assert.equal(validateService({popular:false},service).offerType,'newYear');
  assert.throws(()=>validateService({nameEn:'Fixture',prices:{month:1,year:8},offerType:'newYear'}),/expiry/);
});

test('MySQL additive schema upgrade runs only when Popular column is missing', async()=>{
  let exists=false,alters=0;
  const db={query:async sql=>{
    if(sql.startsWith('SHOW COLUMNS')) return [exists?[{Field:'popular'}]:[]];
    if(sql.startsWith('ALTER TABLE services')){exists=true;alters++;}
    return [[]];
  }};
  await createSchema(db);await createSchema(db);
  assert.equal(alters,1);
});

test('API saves theme settings independently, protects authentication, and preserves values after restart/reset',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'kuwait-theme-test-'));
  const rows=new Map([['complaintEmail','"original@example.com"'],['seasonal',JSON.stringify({enabled:true,season:'autumn',speed:'slow',size:'medium',density:'high'})]]);
  const hash=await hashPassword('test-only-password-123');
  const db={
    query:async sql=>{assert.match(sql,/SELECT .key., value FROM settings/);return [[...rows].map(([key,value])=>({key,value}))];},
    execute:async(sql,args)=>{
      if(sql.startsWith('SELECT * FROM admin_users'))return [[{id:1,password_hash:hash}]];
      if(sql.startsWith('SELECT id FROM admin_users'))return [[{id:1}]];
      assert.match(sql,/INSERT INTO settings/);rows.set(args[0],args[1]);return [{affectedRows:1}];
    },
    beginTransaction:async()=>{},commit:async()=>{},rollback:async()=>{},release:()=>{},
  };
  const pool={...db,getConnection:async()=>db};
  let app;
  try {
    app=await createApp(pool,dir);
    const cardTheme={...DEFAULT_CARD_THEME,theme:'gold',layout:'horizontal',sizeMode:'custom',width:310,height:220};
    const footerTheme={...DEFAULT_FOOTER_THEME,theme:'aurora',primary:'#25e9b0',secondary:'#7959ff',speed:'fast'};
    await request(app).put('/api/admin/settings').send({cardTheme}).expect(401);
    await request(app).put('/api/admin/settings').send({buttonHover:'liquid'}).expect(401);
    await request(app).put('/api/admin/settings').send({websiteTheme:{theme:'jade'}}).expect(401);
    assert.deepEqual((await getSettings(pool)).websiteTheme,DEFAULT_WEBSITE_THEME);
    assert.equal((await getSettings(pool)).buttonHover,'existing');
    assert.equal(rows.has('cardTheme'),false);
    const token=(await request(app).post('/api/admin/login').send({username:'testadmin',password:'test-only-password-123'}).expect(200)).body.token;
    const auth={Authorization:`Bearer ${token}`};
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({footerTheme}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({buttonHover:'liquid'}).expect(200);
    const websiteTheme={...DEFAULT_WEBSITE_THEME,theme:'prism',introSpeed:'cinematic',secondaryColor:'#00f9c2'};
    for(const item of WEBSITE_THEMES) await request(app).put('/api/admin/settings').set(auth).send({websiteTheme:{theme:item.id}}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({websiteTheme}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({websiteTheme:{cardOverride:true}}).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({websiteTheme:{introSpeed:'bad'}}).expect(400);
    assert.deepEqual((await getSettings(pool)).websiteTheme,{...websiteTheme,cardOverride:true});
    await request(app).put('/api/admin/settings').set(auth).send({buttonHover:'incorrect'}).expect(400);
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme:{width:999},footerTheme:{theme:'gold'}}).expect(400);
    assert.deepEqual((await getSettings(pool)).cardTheme,cardTheme);
    assert.deepEqual((await getSettings(pool)).footerTheme,footerTheme);
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme:{speed:'slow'}}).expect(200);
    assert.deepEqual((await getSettings(pool)).cardTheme,{...cardTheme,speed:'slow'});
    await request(app).put('/api/admin/settings').set(auth).send({cardTheme:DEFAULT_CARD_THEME}).expect(200);
    app.locals.cleanup();app=await createApp(pool,dir);
    const result=(await request(app).get('/api/settings').expect(200)).body.settings;
    assert.deepEqual(result.cardTheme,DEFAULT_CARD_THEME);assert.deepEqual(result.footerTheme,footerTheme);
    assert.equal(result.buttonHover,'liquid');
    assert.deepEqual(result.websiteTheme,{...websiteTheme,cardOverride:true});
    const freshToken=(await request(app).post('/api/admin/login').send({username:'testadmin',password:'test-only-password-123'}).expect(200)).body.token;
    await request(app).put('/api/admin/settings').set('Authorization','Bearer '+freshToken).send({websiteTheme:DEFAULT_WEBSITE_THEME}).expect(200);
    assert.deepEqual((await getSettings(pool)).websiteTheme,DEFAULT_WEBSITE_THEME);
    assert.deepEqual((await getSettings(pool)).footerTheme,footerTheme);
    assert.equal((await getSettings(pool)).buttonHover,'liquid');
    assert.equal(result.complaintEmail,'original@example.com');assert.equal(result.seasonal.season,'autumn');
  }finally {app?.locals.cleanup();await fs.rm(dir,{recursive:true,force:true});}
});

test('full-site footer follows every preset and preserves the independent override', () => {
  for (const item of WEBSITE_THEMES) {
    assert.equal(websiteFooterScene({theme:item.id}), item.id === "original" ? null : item.id);
    assert.equal(websiteFooterScene({theme:item.id,footerOverride:true}), null);
    assert.equal(websiteFooterScene({theme:item.id,footerOverride:false,cardOverride:true}), item.id === "original" ? null : item.id);
  }
  assert.equal(websiteFooterScene({theme:"unknown"}), null);
  assert.equal(websiteFooterScene(undefined), null);
});


test('resumed Kuwait session upgrades only after verified migration marker', async () => {
  const { managedSession } = await import('../src/mysql/continuity.js');
  const identity = {};
  let ready = false;
  let prepared = 0;
  const db = {
    connection: identity,
    execute: async () => [[{value:'true'}]],
    query: async () => { assert.ok(ready); return [[]]; },
    release: () => {},
    destroy: () => {},
  };
  const session=managedSession({getConnection:async()=>db},async verified => {
    assert.equal(verified,db);prepared++;ready=true;
  });
  await session.query('SELECT 1');await session.query('SELECT 1');
  assert.equal(prepared,1);
});
