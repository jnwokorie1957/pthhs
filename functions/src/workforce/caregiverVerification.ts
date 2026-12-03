import {createHash, randomBytes} from "node:crypto";
import {getApp} from "firebase-admin/app";
import {getAuth} from "firebase-admin/auth";
import {getFirestore} from "firebase-admin/firestore";
import {WorkforceError} from "./policy.js";
import type {Request} from "firebase-functions/v2/https";
import type {Response} from "express";

const serviceId = "VAae72ba09fd47eb0bb35628c16107fc81";
const day = 86400000;
const digest = (s:string) => createHash("sha256").update(s).digest("hex");
const uidDoc = (uid:string) => getFirestore().collection("workforcePhoneVerification").doc(uid);
const devices = () => getFirestore().collection("workforceVerifiedBrowsers");
const fail = (status:number,code:string) => new WorkforceError(status,code);
export function mobile(value:unknown) {
  if(typeof value!=="string" || !/^[+\d().\s-]{10,24}$/.test(value)) return "";
  const digits=value.replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"");
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits)?"+1"+digits:"";
}
export function deviceValid(data:FirebaseFirestore.DocumentData|undefined, uid:string, authTime:number, revoked:string, now:number) {
  return !!data && data.uid===uid && data.expires>now && data.revokedAt===revoked &&
    (data.remember===true || data.authTime===authTime);
}
function cookie(req:Request) {return (req.get("cookie")||"").split(/;\s*/).find(p=>/^__session=[0-9a-f]{64}$/.test(p))?.slice(10);}
async function identity(req:Request,uid:string){
  const token=await getAuth().verifyIdToken(req.get("authorization")!.slice(7),true);
  if(token.uid!==uid||token.firebase.sign_in_provider==="phone")throw fail(403,"primary_signin_required");
  const user=await getAuth().getUser(uid);
  return {authTime:token.auth_time,revoked:user.tokensValidAfterTime||"",email:user.email!};
}
export function codeVerifiedForSignIn(data:FirebaseFirestore.DocumentData|undefined,authTime:number,now:number) {
  return !!data && data.authTime===authTime && Number.isFinite(data.verified)
    && data.verified<=now && now-data.verified<15*60*1000;
}
export async function requireCaregiverDevice(req:Request,uid:string){
  const key=cookie(req);if(!key)throw fail(401,"phone_verification_required");
  const [doc,who]=await Promise.all([devices().doc(digest(key)).get(),identity(req,uid)]);
  const grant=doc.data(),now=Date.now();
  if(!deviceValid(grant,uid,who.authTime,who.revoked,now))throw fail(401,"phone_verification_required");
  return codeVerifiedForSignIn(grant,who.authTime,now);
}
async function verifyRequest(endpoint:string,fields:Record<string,string>) {
  const credential=getApp().options.credential;
  if(!credential)throw fail(503,"sms_unavailable");
  const token=await credential.getAccessToken();
  const secret=await fetch("https://secretmanager.googleapis.com/v1/projects/primetimehomehealthservices/secrets/primetime-sms-credentials/versions/latest:access",{headers:{Authorization:"Bearer "+token.access_token},redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!secret.ok)throw fail(503,"sms_unavailable");
  const config=JSON.parse(Buffer.from((await secret.json()).payload.data,"base64").toString("utf8"));
  const response=await fetch("https://verify.twilio.com/v2/Services/"+serviceId+"/"+endpoint,{method:"POST",redirect:"error",signal:AbortSignal.timeout(12000),headers:{Authorization:"Basic "+Buffer.from(config.accountSid+":"+config.authToken).toString("base64")},body:new URLSearchParams(fields)});
  if(!response.ok)throw fail(response.status===429?429:response.status===404&&endpoint==="VerificationCheck"?400:503,response.status===429?"sms_rate_limited":response.status===404&&endpoint==="VerificationCheck"?"invalid_sms_code":"sms_unavailable");
  return response.json() as Promise<{sid:string;status:string;to:string;service_sid:string}>;
}
async function destination(uid:string,email:string,approved:string,offered:unknown){
  const saved=(await uidDoc(uid).get()).data();
  if(saved?.phone)return {phone:saved.phone as string,enroll:false};
  if(mobile(approved))return {phone:mobile(approved),enroll:false};
  const db=getFirestore(),key=digest(email.trim().toLowerCase());
  const [links,source,application]=await Promise.all([db.collection("workforceHhaLinks").doc(uid).get(),db.collection("workforceHhaProfiles").where("emailKey","==",key).limit(2).get(),db.collection("workforceApplications").doc(uid).get()]);
  if(links.exists||source.size||application.exists)throw fail(403,"office_phone_required");
  return {phone:mobile(offered),enroll:true};
}
async function limit(ids:string[]){
  const db=getFirestore(),now=Date.now();
  await db.runTransaction(async tx=>{
    const refs=ids.map(id=>db.collection("workforceVerificationLimits").doc(digest(id)));
    const snaps=await tx.getAll(...refs);
    snaps.forEach((snap,i)=>{const old=snap.data();const count=(old?.since??0)>now-3600000?old!.count:0;
      if(count>=(i===2?25:5)||i===0&&(old?.last??0)>now-60000)throw fail(429,"sms_rate_limited");
      tx.set(refs[i]!,{since:count?old!.since:now,count:count+1,last:now});});
  });
}
export async function caregiverVerification(req:Request,res:Response,uid:string,action:string,approved:string){
  const who=await identity(req,uid),ref=uidDoc(uid);
  if(action==="status"&&req.method==="GET"){
    const target=await destination(uid,who.email,approved,"");res.json({enroll:target.enroll,last4:target.phone.slice(-4)});return;
  }
  if(req.method!=="POST"||!req.is("application/json")||req.rawBody.length>500)throw fail(400,"invalid_request");
  if(action==="forget"||action==="leave"){
    const key=cookie(req);if(key){const d=devices().doc(digest(key));const snap=await d.get();if(snap.data()?.uid===uid){if(action==="leave"&&snap.data()?.remember===true){res.json({ok:true});return;}await d.delete();}}
    res.set("Set-Cookie","__session=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0");res.json({ok:true});return;
  }
  if(action==="send"){
    const target=await destination(uid,who.email,approved,req.body.phone);
    if(!target.phone||req.body.consent!==true)throw fail(400,"invalid_sms_phone");
    await limit(["user:"+uid,"phone:"+target.phone,"ip:"+req.ip]);
    const sent=await verifyRequest("Verifications",{To:target.phone,Channel:"sms"});
    if(sent.status!=="pending"||sent.to!==target.phone||sent.service_sid!==serviceId||!/^VE[\da-f]{32}$/i.test(sent.sid))throw fail(503,"sms_unavailable");
    const id=randomBytes(24).toString("hex");
    await ref.set({challenge:{id,sid:sent.sid,phone:target.phone,authTime:who.authTime,expires:Date.now()+600000,attempts:0}},{merge:true});res.json({id,last4:target.phone.slice(-4)});return;
  }
  if(action!=="check"||!/^\d{6}$/.test(String(req.body.code))||typeof req.body.id!=="string"||typeof req.body.remember!=="boolean")throw fail(400,"invalid_sms_code");
  const db=getFirestore(),challenge=await db.runTransaction(async tx=>{
    const data=(await tx.get(ref)).data(),c=data?.challenge;
    if(!c||c.id!==req.body.id||c.authTime!==who.authTime||c.expires<=Date.now()||c.attempts>=5)throw fail(400,"invalid_sms_code");
    tx.update(ref,{"challenge.attempts":c.attempts+1});return c;
  });
  const result=await verifyRequest("VerificationCheck",{VerificationSid:challenge.sid,Code:req.body.code});
  if(result.status!=="approved"||result.to!==challenge.phone||result.sid!==challenge.sid||result.service_sid!==serviceId)throw fail(400,"invalid_sms_code");
  const remember=req.body.remember===true,key=randomBytes(32).toString("hex"),now=Date.now();
  await db.runTransaction(async tx=>{const data=(await tx.get(ref)).data();if(!data||data.challenge?.id!==challenge.id||data.challenge.expires<=Date.now()||data.phone&&data.phone!==challenge.phone)throw fail(400,"invalid_sms_code");
    tx.set(ref,{phone:challenge.phone,challenge:null},{merge:true});tx.create(devices().doc(digest(key)),{uid,remember,verified:now,authTime:who.authTime,revokedAt:who.revoked,expires:now+(remember?30*day:12*3600000)});});
  res.set("Set-Cookie","__session="+key+"; Path=/; Secure; HttpOnly; SameSite=Strict"+(remember?"; Max-Age=2592000":""));res.json({verified:true});
}

