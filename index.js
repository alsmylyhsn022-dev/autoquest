(()=>{
/**
 * AutoQuest 1.6.0 by sy — Endcord only.
 * Shape: fade cogs/quests.py + modifyself/headers.py + utils/headers desktop pins.
 * Headers: DiscordDesktop UA, X-Super-Properties (launch_signature, client_launch_id,
 *   client_heartbeat_session_id, has_client_mods:false), quest-home Referer, locale/tz.
 * API: GET /quests/@me · POST enroll · video-progress · heartbeat
 */
var storage=vendetta.plugin.storage,logger=vendetta.logger,metro=vendetta.metro,ui=vendetta.ui||{};
function log(){try{var a=["[AutoQuest]"];for(var i=0;i<arguments.length;i++)a.push(arguments[i]);if(logger&&logger.log)logger.log.apply(logger,a);}catch(_e){}}
function toast(m){try{if(ui.toasts&&ui.toasts.showToast)ui.toasts.showToast(String(m));}catch(_e){}log("toast:",m);}
function fbp(){try{if(metro.findByProps)return metro.findByProps.apply(metro,arguments);}catch(_e){}return null;}
function fbs(n){try{if(metro.findByStoreName)return metro.findByStoreName(n);}catch(_e){}return null;}

var API="https://discord.com/api/v9";
var UA="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9266 Chrome/156.0.8078.80 Electron/42.11.11 Safari/537.36";
var SEC_CH="\"Chromium\";v=\"156\", \"Not_A Brand\";v=\"24\", \"Google Chrome\";v=\"156\"";
var BUILD=675174;
var quests={};
var progressCache={};
var running=false;
var runId=0;
var lastError="";
var lastStatus="idle";
var blockUntil=0;
var suspendUntil=0;
var stats={enrolled:0,ticked:0,completed:0,fetches:0,httpErr:0};
var M={React:null,RN:null,Forms:null,Auth:null};

function uuid(){
  try{if(typeof crypto!=="undefined"&&crypto.randomUUID)return crypto.randomUUID();}catch(_e){}
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==="x"?r:(r&0x3|0x8)).toString(16);});
}

function ensure(){
  try{
    if(typeof storage.auto!=="boolean")storage.auto=false;
    if(typeof storage.prefer!=="string")storage.prefer="any";
    if(typeof storage.maxEnroll!=="number"||!(storage.maxEnroll>0))storage.maxEnroll=8;
    if(typeof storage.locale!=="string")storage.locale="en-US";
    if(typeof storage.timezone!=="string")storage.timezone="America/New_York";
    if(typeof storage.client_launch_id!=="string"||!storage.client_launch_id)storage.client_launch_id=uuid();
    if(typeof storage.launch_signature!=="string"||!storage.launch_signature)storage.launch_signature=uuid();
    if(typeof storage.client_heartbeat_session_id!=="string"||!storage.client_heartbeat_session_id)storage.client_heartbeat_session_id=uuid();
    if(typeof storage.installation_id!=="string"||!storage.installation_id)storage.installation_id=uuid();
  }catch(_e){}
}

function resolveMods(){
  try{M.React=(metro.common&&metro.common.React)||fbp("useState","useEffect","createElement");}catch(_e){}
  try{M.RN=(ui.components&&ui.components.General)||(metro.common&&metro.common.ReactNative)||fbp("View","Text","ScrollView");}catch(_e2){}
  try{M.Forms=(ui.components&&ui.components.Forms)||fbp("FormSection","FormRow","FormSwitch")||fbp("FormRow","FormInput");}catch(_e3){}
  try{M.Auth=fbs("AuthenticationStore")||fbp("getToken")||fbp("getToken","getId");}catch(_e4){}
}

function getToken(){
  try{if(M.Auth&&typeof M.Auth.getToken==="function"){var t=M.Auth.getToken();if(t&&String(t).length>20)return String(t).replace(/^Bot\s+/i,"").trim();}}catch(_e){}
  try{var m=fbp("getToken");if(m&&typeof m.getToken==="function"){var t2=m.getToken();if(t2&&String(t2).length>20)return String(t2).replace(/^Bot\s+/i,"").trim();}}catch(_e2){}
  return "";
}

function sleep(ms){return new Promise(function(r){setTimeout(r,Math.max(0,ms|0));});}
function rand(a,b){return a+Math.random()*(b-a);}

/* modifyself Properties + fade quests _default_xsp desktop */
function superProps(){
  ensure();
  return {
    os:"Windows",
    browser:"Discord Client",
    device:"",
    system_locale:storage.locale||"en-US",
    has_client_mods:false,
    browser_user_agent:UA,
    browser_version:"42.11.11",
    os_version:"10.0.19045",
    referrer:"",
    referring_domain:"",
    referrer_current:"",
    referring_domain_current:"",
    release_channel:"stable",
    client_build_number:BUILD,
    client_event_source:null,
    client_version:"1.0.9266",
    os_arch:"x64",
    app_arch:"x64",
    client_launch_id:storage.client_launch_id,
    launch_signature:storage.launch_signature,
    client_heartbeat_session_id:storage.client_heartbeat_session_id,
    client_app_state:"focused"
  };
}

function b64(o){
  var s=JSON.stringify(o);
  try{return btoa(unescape(encodeURIComponent(s)));}catch(_e){try{return btoa(s);}catch(_e2){return"";}}
}

/* fade quests._headers — desktop identity + quest-home referer */
function headers(){
  var t=getToken();
  var pr=superProps();
  var h={
    "Authorization":t||"",
    "Content-Type":"application/json",
    "Accept":"*/*",
    "Origin":"https://discord.com",
    "Referer":"https://discord.com/quest-home",
    "User-Agent":UA,
    "X-Super-Properties":b64(pr),
    "X-Discord-Locale":pr.system_locale||"en-US",
    "X-Discord-Timezone":storage.timezone||"America/New_York",
    "X-Debug-Options":"bugReporterEnabled",
    "X-Installation-Id":storage.installation_id||"",
    "Sec-Ch-Ua":SEC_CH,
    "Sec-Ch-Ua-Mobile":"?0",
    "Sec-Ch-Ua-Platform":'"Windows"'
  };
  return h;
}

function request(method, path, body){
  var url=API+path;
  var h=headers();
  if(!h.Authorization)return Promise.resolve({status:401,data:null,error:"no token"});
  var hasBody=body!==undefined&&body!==null&&method!=="GET"&&method!=="HEAD";
  if(!hasBody){try{delete h["Content-Type"];}catch(_e){}}
  var opts={method:method,headers:h};
  if(hasBody)opts.body=typeof body==="string"?body:JSON.stringify(body);
  if(typeof fetch==="function"){
    return fetch(url,opts).then(function(r){
      return r.text().then(function(txt){
        var data=null;
        try{data=txt?JSON.parse(txt):null;}catch(_e){}
        if(r.status>=400)stats.httpErr++;
        return {status:r.status,data:data};
      });
    }).catch(function(e){stats.httpErr++;return {status:0,data:null,error:String(e)};});
  }
  return new Promise(function(resolve){
    try{
      var x=new XMLHttpRequest();
      x.open(method,url,true);
      var k;for(k in h)if(Object.prototype.hasOwnProperty.call(h,k)&&h[k]!=="")x.setRequestHeader(k,h[k]);
      x.onload=function(){
        var data=null;
        try{data=x.responseText?JSON.parse(x.responseText):null;}catch(_e){}
        if(x.status>=400)stats.httpErr++;
        resolve({status:x.status,data:data});
      };
      x.onerror=function(){stats.httpErr++;resolve({status:0,error:"network"});};
      x.send(hasBody?(typeof body==="string"?body:JSON.stringify(body)):null);
    }catch(e){stats.httpErr++;resolve({status:0,error:String(e)});}
  });
}

function taskTypeFromConfig(config){
  if(!config||typeof config!=="object")return "Unknown";
  var keys={};
  ["task_config_v2","taskConfigV2","task_config","taskConfig"].forEach(function(ck){
    var tasks=(config[ck]||{}).tasks||{};
    if(tasks&&typeof tasks==="object")Object.keys(tasks).forEach(function(k){keys[String(k).toUpperCase()]=1;});
  });
  var K=Object.keys(keys);
  if(keys.WATCH_VIDEO||keys.WATCH_VIDEO_ON_MOBILE||keys.WATCH_VIDEO_ON_TV)return "Watch Video";
  if(keys.PLAY_ON_DESKTOP||keys.PLAY_ON_DESKTOP_V2||keys.PLAY_ON_DESKTOPV2)return "Play on Desktop";
  for(var i=0;i<K.length;i++){
    if(K[i].indexOf("STREAM")===0||K[i].indexOf("ACTIVITY")===0)return "Stream";
    if(K[i].indexOf("PLAY")===0)return "Play on Desktop";
    if(K[i].indexOf("WATCH")===0)return "Watch Video";
  }
  return K.length?K[0]:"Unknown";
}

function extractAppId(config,row){
  if(config){
    var app=config.application||config.application_id;
    if(typeof app==="object"&&app&&app.id)return String(app.id);
    if(typeof app==="string"&&/^\d+$/.test(app))return app;
    var cks=["task_config_v2","taskConfigV2","task_config","taskConfig"];
    for(var i=0;i<cks.length;i++){
      var tasks=(config[cks[i]]||{}).tasks||{};
      if(!tasks||typeof tasks!=="object")continue;
      var tvs=Object.keys(tasks);
      for(var j=0;j<tvs.length;j++){
        var tv=tasks[tvs[j]]||{};
        if(tv.application_id&&/^\d+$/.test(String(tv.application_id)))return String(tv.application_id);
        var apps=tv.applications||[];
        if(Array.isArray(apps)&&apps.length){
          var a=apps[0];
          var id=typeof a==="object"?(a.id||a.application_id||""):a;
          if(id&&/^\d+$/.test(String(id)))return String(id);
        }
      }
    }
  }
  if(row&&row.application&&row.application.id)return String(row.application.id);
  return "";
}

function extractTarget(config,user_status){
  if(user_status&&user_status.progress&&typeof user_status.progress==="object"){
    var pk=Object.keys(user_status.progress);
    for(var i=0;i<pk.length;i++){
      var val=user_status.progress[pk[i]];
      if(val&&typeof val==="object"&&val.target!=null){var t=Number(val.target);if(t>0)return t;}
    }
  }
  if(!config)return 60;
  var cks=["task_config_v2","taskConfigV2","task_config","taskConfig"];
  for(var i=0;i<cks.length;i++){
    var tasks=(config[cks[i]]||{}).tasks||{};
    if(!tasks||typeof tasks!=="object")continue;
    var tvs=Object.keys(tasks);
    for(var j=0;j<tvs.length;j++){
      var tv=tasks[tvs[j]]||{};
      if(typeof tv.target==="number"&&tv.target>0)return tv.target;
      if(typeof tv.target_seconds==="number")return tv.target_seconds;
    }
  }
  return 60;
}

function isSupported(taskType){
  var t=(taskType||"").toLowerCase().replace(/[\s\-]/g,"");
  if(t.indexOf("watch")!==-1||t.indexOf("video")!==-1)return true;
  if(t.indexOf("play")!==-1)return true;
  if(t.indexOf("stream")!==-1||t.indexOf("activity")!==-1)return true;
  return false;
}

function matchesPrefer(q){
  var pref=(storage.prefer||"any").toLowerCase();
  if(pref==="any"||!pref)return true;
  var t=(q.task_type||"").toLowerCase();
  if(pref==="watch"||pref==="video")return t.indexOf("watch")!==-1||t.indexOf("video")!==-1;
  if(pref==="desktop"||pref==="play")return t.indexOf("play")!==-1||t.indexOf("desktop")!==-1;
  if(pref==="stream")return t.indexOf("stream")!==-1||t.indexOf("activity")!==-1;
  return true;
}

function parseLock(val){
  if(!val)return 0;
  try{
    if(typeof val==="number")return val>1e12?val:val*1000;
    var d=Date.parse(String(val));
    return isNaN(d)?0:d;
  }catch(_e){return 0;}
}
function isBlocked(){var now=Date.now();return (blockUntil&&blockUntil>now)||(suspendUntil&&suspendUntil>now);}

function ingestQuestRow(row){
  if(!row||typeof row!=="object")return null;
  var config=row.config||row.quest_config||row.quest||null;
  if(!config&&row.id&&(row.task_config||row.task_config_v2||row.messages))config=row;
  if(!config)config={};
  var questId=String(row.id||row.quest_id||config.id||config.quest_id||"");
  if(!questId||questId==="undefined")return null;
  var msgs=config.messages||{};
  var title=msgs.quest_name||msgs.game_title||config.quest_name||config.name||row.name||questId;
  var task_type=taskTypeFromConfig(config);
  var user_status=row.user_status||row.userStatus||{};
  var q=quests[questId]||{};
  q.id=questId;
  q.title=String(title);
  q.task_type=task_type;
  q.application_id=extractAppId(config,row)||q.application_id||"";
  q.target=extractTarget(config,user_status);
  q.expires_at=config.expires_at||config.expiresAt||row.expires_at||null;
  q.is_expired=false;
  if(q.expires_at){try{var ex=Date.parse(q.expires_at);if(ex&&ex<Date.now())q.is_expired=true;}catch(_e){}}
  if(user_status.completed_at||user_status.completedAt){
    q.status="completed";
    q.completed_at=user_status.completed_at||user_status.completedAt;
  }else if(user_status.enrolled_at||user_status.enrolledAt){
    q.status="enrolled";
    q.enrolled_at=user_status.enrolled_at||user_status.enrolledAt;
  }else if(q.status!=="enrolled"&&q.status!=="completed"){
    q.status="available";
  }
  var prog=user_status.progress||{};
  if(prog&&typeof prog==="object"){
    var pk=Object.keys(prog);
    for(var p=0;p<pk.length;p++){
      var val=prog[pk[p]];
      var v=typeof val==="object"?(val.value!=null?val.value:val.progress):val;
      if(typeof v==="number"){q.progress=v;progressCache[questId]=v;}
    }
  }
  q.supported=isSupported(task_type);
  quests[questId]=q;
  return q;
}

async function getQuests(){
  if(!getToken()){lastError="no token";lastStatus="no token";return false;}
  var res=await request("GET","/quests/@me");
  stats.fetches++;
  log("GET /quests/@me",res.status);
  if(res.status===401||res.status===403){lastError="auth "+res.status;lastStatus="auth fail";return false;}
  if(res.status===401||res.status===403){lastError="auth "+res.status;lastStatus="auth fail";return false;}
  if(res.status!==200||!res.data){lastError="fetch "+res.status+(res.error?" "+res.error:"");lastStatus="fetch fail";return false;}
  var data=res.data;
  var blk=data.quest_enrollment_blocked_until||data.questEnrollmentBlockedUntil;
  if(blk){blockUntil=parseLock(blk);if(blockUntil>Date.now()){lastError="blocked until "+new Date(blockUntil).toISOString();log(lastError);}}
  var sus=data.quest_access_suspended_until||data.questAccessSuspendedUntil;
  if(sus){suspendUntil=parseLock(sus);if(suspendUntil>Date.now()){lastError="suspended until "+new Date(suspendUntil).toISOString();}}

  var list=[];
  if(Array.isArray(data.quests))list=data.quests;
  else if(Array.isArray(data))list=data;
  else if(data.quests&&typeof data.quests==="object")list=Object.values(data.quests);
  var n=0;
  for(var i=0;i<list.length;i++){if(ingestQuestRow(list[i]))n++;}
  lastStatus="fetched "+n;
  lastError="";
  return true;
}

async function enrollQuest(questId){
  if(isBlocked()){log("skip enroll blocked");return false;}
  var locs=[13,7,11,3,1,2,5,6,8,9,10,12];
  for(var i=locs.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var tmp=locs[i];locs[i]=locs[j];locs[j]=tmp;}
  locs=locs.slice(0,1+Math.floor(Math.random()*3));
  var st=0,data=null;
  for(var li=0;li<locs.length;li++){
    var res=await request("POST","/quests/"+questId+"/enroll",{location:locs[li],is_targeted:false});
    st=res.status;data=res.data;
    if(st===200||st===201||st===204){
      log("enrolled",questId,"loc",locs[li]);
      if(quests[questId]){
        quests[questId].status="enrolled";
        quests[questId].enrolled_at=(data&&(data.enrolled_at||data.enrolledAt))||new Date().toISOString();
      }
      stats.enrolled++;
      return true;
    }
    if(st===429)break;
    if(st===400&&data){
      var msg=String(data.message||"");
      var blocked=data.quest_enrollment_blocked_until||data.questEnrollmentBlockedUntil;
      if(blocked)blockUntil=parseLock(blocked);
      if(/suspend|block/i.test(msg))break;
    }
    await sleep(1500+Math.random()*2500);
  }
  if(st===429){
    var ra=5;
    try{if(data&&data.retry_after)ra=parseFloat(data.retry_after)||5;}catch(_e){}
    lastError="enroll 429 "+ra+"s";
    await sleep((ra+0.5)*1000);
  }else if(st){lastError="enroll "+st;}
  return false;
}

async function enrollAll(){
  var maxN=Math.min(20,Number(storage.maxEnroll)||8);
  var candidates=[];
  Object.keys(quests).forEach(function(id){
    var q=quests[id];
    if(!q||q.is_expired)return;
    if(q.status==="enrolled"||q.status==="completed")return;
    if(!q.supported)return;
    if(!matchesPrefer(q))return;
    candidates.push(id);
  });
  candidates.sort(function(a,b){
    function prio(id){var t=(quests[id].task_type||"").toLowerCase();if(t.indexOf("watch")!==-1)return 0;if(t.indexOf("play")!==-1)return 1;return 2;}
    return prio(a)-prio(b);
  });
  var n=0;
  for(var c=0;c<candidates.length&&n<maxN;c++){
    if(isBlocked())break;
    if(await enrollQuest(candidates[c]))n++;
    await sleep(1200+Math.random()*1800);
  }
  return n;
}

async function updateProgress(questId){
  var q=quests[questId];
  if(!q||!q.supported||q.status==="completed")return false;
  if(q.status!=="enrolled"){
    await enrollQuest(questId);
    q=quests[questId];
    if(!q||q.status!=="enrolled")return false;
  }
  var tname=(q.task_type||"").toUpperCase().replace(/\s+/g,"_");
  var appId=String(q.application_id||"").trim();
  if(appId&&!/^\d+$/.test(appId))appId="";

  if(tname.indexOf("WATCH")!==-1){
    var speed=12,maxFuture=14;
    var target=Number(q.target)||60;
    var prev=Number(progressCache[questId]||0);
    if(q.progress&&Number(q.progress)>prev)prev=Number(q.progress);
    var enrolledMs=Date.now()-30000;
    try{if(q.enrolled_at){var ea=Date.parse(String(q.enrolled_at).replace("Z","+00:00"));if(!isNaN(ea))enrolledMs=ea;}}catch(_e){}
    var maxAllowed=Math.floor((Date.now()-enrolledMs)/1000)+maxFuture;
    var candidates=[];
    if(prev>=target){
      candidates=[{timestamp:Math.floor(target),increment_num:Math.max(0,Math.floor(target/speed))},{timestamp:Math.floor(target)}];
    }else{
      var room=maxAllowed-Math.floor(prev);
      if(room<1){log("video gated",questId,prev,target,maxAllowed);return true;}
      var step=Math.max(1,Math.min(speed,room,Math.floor(target-prev)));
      var timestamp=Math.floor(Math.min(target,prev+step));
      candidates=[{timestamp:timestamp,increment_num:Math.max(0,Math.floor(timestamp/speed))},{timestamp:timestamp}];
      progressCache[questId]=timestamp;
      q.progress=timestamp;
    }
    for(var i=0;i<candidates.length;i++){
      var res=await request("POST","/quests/"+questId+"/video-progress",candidates[i]);
      log("video",questId,candidates[i].timestamp,"->",res.status);
      if(res.status===200||res.status===201||res.status===204){
        stats.ticked++;
        if(Number(q.progress)>=target){q.status="completed";stats.completed++;}
        return true;
      }
      if(res.status===429){var ra=1.25;try{if(res.data&&res.data.retry_after)ra=parseFloat(res.data.retry_after)||1.25;}catch(_e){}await sleep(Math.min(ra+0.05,45)*1000);break;}
      await sleep(350+Math.random()*400);
    }
    return false;
  }

  if(tname.indexOf("PLAY")!==-1||tname.indexOf("DESKTOP")!==-1){
    var bodies=[];
    if(appId){
      bodies.push({stream_key:"applications:"+appId+":1",terminal:false});
      bodies.push({stream_key:"applications:"+appId+":0",terminal:false});
    }
    bodies.push({stream_key:null,terminal:false});
    bodies.push({terminal:false});
    for(var b=0;b<bodies.length;b++){
      var hr=await request("POST","/quests/"+questId+"/heartbeat",bodies[b]);
      log("play hb",questId,"->",hr.status);
      if(hr.status===200||hr.status===201||hr.status===204){stats.ticked++;return true;}
      if(hr.status===429){var ra2=1.25;try{if(hr.data&&hr.data.retry_after)ra2=parseFloat(hr.data.retry_after)||1.25;}catch(_e){}await sleep(Math.min(ra2+0.05,45)*1000);break;}
      await sleep(400);
    }
    return false;
  }

  if(tname.indexOf("STREAM")!==-1||tname.indexOf("ACTIVITY")!==-1){
    var streamBodies=[];
    if(appId)streamBodies.push({stream_key:"applications:"+appId+":1",terminal:false});
    streamBodies.push({stream_key:"call:0:1",terminal:false});
    streamBodies.push({terminal:false});
    for(var s=0;s<streamBodies.length;s++){
      var sr=await request("POST","/quests/"+questId+"/heartbeat",streamBodies[s]);
      log("stream hb",questId,"->",sr.status);
      if(sr.status===200||sr.status===201||sr.status===204){stats.ticked++;return true;}
      if(sr.status===429)break;
      await sleep(400);
    }
    return false;
  }
  return false;
}

async function completerLoop(myRun){
  lastStatus="running";
  toast("AutoQuest running");
  while(running&&myRun===runId){
    try{
      if(!getToken()){lastError="no token";lastStatus="no token — stopped";running=false;toast("AutoQuest stopped · no token");break;}
      if(isBlocked()){
        lastStatus="blocked";
        await sleep(60000);
        continue;
      }
      await getQuests();
      if(lastError&&/401|403|auth/i.test(String(lastError))){running=false;lastStatus="stopped · auth";toast("AutoQuest stopped · auth");break;}
      if(!running||myRun!==runId)break;
      var ne=await enrollAll();
      if(ne>0)toast("enrolled "+ne);

      var enrolled=[];
      Object.keys(quests).forEach(function(id){
        var q=quests[id];
        if(q&&q.status==="enrolled"&&q.supported&&!q.is_expired&&matchesPrefer(q))enrolled.push(id);
      });
      if(!enrolled.length){
        lastStatus="idle — no enrolled";
        await sleep(55000+Math.random()*40000);
        continue;
      }
      lastStatus="progress "+enrolled.length+" enrolled";
      for(var e=0;e<enrolled.length;e++){
        if(!running||myRun!==runId||isBlocked())break;
        var qid=enrolled[e];
        var qq=quests[qid];
        if(!qq||qq.status==="completed")continue;
        var t0=Date.now();
        await updateProgress(qid);
        var tt=(qq.task_type||"").toLowerCase();
        var gap=tt.indexOf("watch")!==-1?rand(8.5,13):(tt.indexOf("stream")!==-1?rand(14,22):rand(11,17));
        if(Math.random()<0.12)gap+=rand(8,20);
        await sleep(Math.max(2000,gap*1000-(Date.now()-t0)));
      }
      await sleep(3000+Math.random()*5000);
    }catch(err){
      lastError=String(err&&err.message?err.message:err);
      log("completer",lastError);
      await sleep(20000);
    }
  }
  lastStatus="stopped";
}

function startAuto(){
  ensure();resolveMods();
  if(!getToken()){toast("no token");return;}
  if(running){toast("already running");return;}
  running=true;
  try{storage.auto=true;}catch(_e){}
  var my=++runId;
  completerLoop(my);
}
function stopAuto(){
  running=false;runId++;
  try{storage.auto=false;}catch(_e){}
  lastStatus="stopped";
  toast("AutoQuest stopped");
}

function statusLine(){
  var n=Object.keys(quests).length,en=0,av=0,co=0;
  Object.keys(quests).forEach(function(id){
    var q=quests[id];
    if(q.status==="enrolled")en++;
    else if(q.status==="completed")co++;
    else if(q.status==="available")av++;
  });
  return lastStatus+" · q="+n+" en="+en+" av="+av+" done="+co+" · ticks="+stats.ticked+(lastError?" · "+lastError:"");
}

function onLoad(){
  try{
    ensure();resolveMods();
    log("onLoad AutoQuest 1.6.0 desktop headers");
    toast("AutoQuest 1.6.0");
    if(storage.auto)setTimeout(startAuto,1800);
  }catch(e){log("onLoad",String(e));}
}
function onUnload(){stopAuto();log("onUnload");}

function Settings(){
  resolveMods();
  try{if(vendetta.storage&&vendetta.storage.useProxy)vendetta.storage.useProxy(storage);}catch(_e){}
  ensure();
  var React=M.React,RN=M.RN,Forms=M.Forms;
  if(!React||!React.createElement)return null;
  var line=statusLine();

  if(Forms&&Forms.FormRow){
    try{
      var kids=[];
      kids.push(React.createElement(Forms.FormRow,{label:"AutoQuest 1.6.0",subLabel:line}));
      if(Forms.FormDivider)kids.push(React.createElement(Forms.FormDivider,null));
      if(Forms.FormSwitch){
        kids.push(React.createElement(Forms.FormRow,{
          label:"Auto complete",
          subLabel:running?"running · desktop XSP":"off",
          trailing:React.createElement(Forms.FormSwitch,{value:!!(running||storage.auto),onValueChange:function(v){if(v)startAuto();else stopAuto();}})
        }));
      }
      if(Forms.FormInput){
        kids.push(React.createElement(Forms.FormInput,{title:"Prefer (any / watch / desktop / stream)",value:String(storage.prefer||"any"),onChange:function(v){try{storage.prefer=String(v||"any").toLowerCase().trim();}catch(_e){}}}));
        kids.push(React.createElement(Forms.FormInput,{title:"Max enroll per cycle",value:String(storage.maxEnroll||8),onChange:function(v){var n=parseInt(String(v).replace(/[^\d]/g,""),10);if(n>0)try{storage.maxEnroll=Math.min(20,n);}catch(_e){}}}));
      }
      if(Forms.FormDivider)kids.push(React.createElement(Forms.FormDivider,null));
      kids.push(React.createElement(Forms.FormRow,{label:"Refresh quests",subLabel:"GET /quests/@me + desktop headers",onPress:function(){getQuests().then(function(ok){toast(ok?statusLine():"fetch failed · "+lastError);});}}));
      kids.push(React.createElement(Forms.FormRow,{label:"Enroll available now",subLabel:"prefer "+(storage.prefer||"any"),onPress:function(){getQuests().then(function(){return enrollAll();}).then(function(n){toast("enrolled "+n);});}}));
      kids.push(React.createElement(Forms.FormRow,{label:running?"Stop auto":"Start auto",subLabel:"completer · human gaps",onPress:function(){if(running)stopAuto();else startAuto();}}));
      kids.push(React.createElement(Forms.FormRow,{label:"Status",subLabel:line}));
      Object.keys(quests).slice(0,12).forEach(function(id){
        var q=quests[id];
        kids.push(React.createElement(Forms.FormRow,{label:(q.title||id).slice(0,40),subLabel:q.status+" · "+q.task_type+" · "+(q.progress||0)+"/"+(q.target||"?")+(q.supported?"":" · unsupported")}));
      });
      if(Forms.FormSection)return React.createElement(Forms.FormSection,{title:"Quests (fade + modifyself headers)"},kids);
      return React.createElement(React.Fragment||"div",null,kids);
    }catch(e){log("Forms",String(e));}
  }

  if(RN&&(RN.ScrollView||RN.View)&&RN.Text){
    try{
      var Scroll=RN.ScrollView||RN.View;
      var Touch=RN.TouchableOpacity||RN.Pressable||RN.View;
      var rows=[];
      rows.push(React.createElement(RN.Text,{key:"h",style:{color:"#fff",fontSize:18,fontWeight:"700",margin:16}},"AutoQuest 1.6.0"));
      rows.push(React.createElement(RN.Text,{key:"s",style:{color:"#888",marginHorizontal:16,marginBottom:12}},line));
      function btn(k,lab,col,fn){rows.push(React.createElement(Touch,{key:k,onPress:fn,style:{padding:14,backgroundColor:col,marginHorizontal:16,borderRadius:8,marginTop:8}},React.createElement(RN.Text,{style:{color:"#fff",textAlign:"center",fontWeight:"700"}},lab)));}
      btn("ref","Refresh quests","#4e5058",function(){getQuests().then(function(ok){toast(ok?statusLine():"fetch failed");});});
      btn("en","Enroll available","#5865F2",function(){getQuests().then(function(){return enrollAll();}).then(function(n){toast("enrolled "+n);});});
      btn("go",running?"Stop auto":"Start auto",running?"#ED4245":"#3BA55D",function(){if(running)stopAuto();else startAuto();});
      Object.keys(quests).slice(0,15).forEach(function(id){
        var q=quests[id];
        rows.push(React.createElement(RN.Text,{key:id,style:{color:"#ccc",marginHorizontal:16,marginTop:10,fontSize:13}},(q.title||id).slice(0,48)+"\n"+q.status+" · "+q.task_type+" · "+(q.progress||0)+"/"+(q.target||"?")));
      });
      return React.createElement(Scroll,{style:{flex:1},contentContainerStyle:{paddingBottom:48},keyboardShouldPersistTaps:"handled"},rows);
    }catch(e){log("RN",String(e));}
  }
  return null;
}

return{onLoad:onLoad,onUnload:onUnload,settings:Settings};
})()
