import {createHash,randomBytes,randomUUID} from "node:crypto";
import {getFirestore} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import {documentKind} from "./documents.js";
import {validId,WorkforceError} from "./policy.js";
import {IntakeStore} from "./intakeStore.js";

const lifetime=5*60_000;
const hash=(value:string)=>createHash("sha256").update(value).digest("base64url");
const unavailable=()=>new WorkforceError(410,"photo_link_unavailable");
type Slot={uid:string;kind:string;app:string;practice:boolean;proof:string;id:string;expires:number;state:string;issued:number};
export class PhonePhotos {
  constructor(private db=getFirestore(),private intake=new IntakeStore(),private account=(uid:string)=>getAuth().getUser(uid)){}
  private slot(uid:string){return this.db.collection("workforcePhonePhotos").doc(hash("phone-photo:"+uid).slice(0,22));}
  private draft(uid:string,app:string){
    const main=this.db.collection("workforceApplications").doc(uid);
    return app==="primary"?main:main.collection(/^general-[0-9a-f]{32}$/.test(app)?"generalApplications":"positions").doc(app);
  }
  async start(uid:string,input:{kind?:unknown;app?:unknown;practice?:unknown},allowPractice:boolean){
    const kind=documentKind(input?.kind),app=input?.app,practice=input?.practice===true;
    if(!validId(app)||typeof input.practice!=="boolean"||practice&&!allowPractice)throw new WorkforceError(400,"invalid_request");
    const slot=this.slot(uid),secret=randomBytes(32).toString("base64url"),now=Date.now(),id=randomUUID();
    const data:Slot={uid,kind,app,practice,proof:hash(secret),id,expires:now+lifetime,issued:now,state:"waiting"};
    await this.db.runTransaction(async tx=>{
      const old=(await tx.get(slot)).data();
      if(old?.state==="uploading"&&old.expires>now)throw new WorkforceError(409,"photo_upload_pending");
      if(!practice){const draft=(await tx.get(this.draft(uid,app))).data();if(draft?.state!=="draft"||draft.uid!==uid)throw unavailable();}
      tx.set(slot,data);
    });
    return {id,token:slot.id+"."+secret,expires:data.expires};
  }
  async owner(uid:string,id:unknown,cancel:boolean){
    if(!validId(id))throw unavailable();
    const slot=this.slot(uid);
    return this.db.runTransaction(async tx=>{
      const data=(await tx.get(slot)).data() as Slot|undefined;
      if(!data||data.id!==id||data.uid!==uid)throw unavailable();
      if(cancel&&data.state==="waiting"){tx.update(slot,{state:"cancelled"});return {state:"cancelled"};}
      if(data.state==="uploading"&&!data.practice){
        const receipt=(await tx.get(this.db.collection("workforcePrivateDocuments").doc(data.id))).data();
        if(receipt?.uid===uid&&receipt.kind===data.kind&&["pending_review","pending_security_review"].includes(receipt.state)){
          tx.update(slot,{state:"received"});return {state:"received",kind:data.kind,practice:false};
        }
      }
      return {state:data.expires<=Date.now()&&data.state!=="received"?"expired":data.state,kind:data.kind,practice:data.practice};
    });
  }
  async phone(token:string|undefined,send:boolean,bytes:Buffer,contentType:string|undefined,allowed:(uid:string)=>Promise<boolean>){
    if(!token||!/^[-_A-Za-z0-9]{22}\.[-_A-Za-z0-9]{43}$/.test(token))throw unavailable();
    const [key,secret]=token.split("."),ref=this.db.collection("workforcePhonePhotos").doc(key!);
    const verify=(data:Slot|undefined)=>{
      if(!data||data.proof!==hash(secret!)||data.expires<=Date.now()||data.state!=="waiting")throw unavailable();
      return data;
    };
    const data=verify((await ref.get()).data() as Slot|undefined);
    if(!await allowed(data.uid))throw unavailable();
    if(!send)return {kind:data.kind,practice:data.practice,expires:data.expires};
    if(data.practice?bytes.length!==0:contentType!=="image/jpeg"||bytes.length<3||bytes.length>8*1024*1024||!bytes.subarray(0,3).equals(Buffer.from([255,216,255])))throw new WorkforceError(400,"invalid_document_size");
    const account=await this.account(data.uid);
    if(account.disabled||Date.parse(account.tokensValidAfterTime||"")>data.issued)throw unavailable();
    await this.db.runTransaction(async tx=>{
      verify((await tx.get(ref)).data() as Slot|undefined);
      if(!data.practice){const draft=(await tx.get(this.draft(data.uid,data.app))).data();if(draft?.state!=="draft"||draft.uid!==data.uid)throw unavailable();}
      tx.update(ref,{state:"uploading"});
    });
    async function finish(db:ReturnType<typeof getFirestore>,state:string){
      await db.runTransaction(async tx=>{const old=(await tx.get(ref)).data();if(old?.id===data.id&&old.state==="uploading")tx.update(ref,{state});});
    }
    if(!data.practice){
      try{await this.intake.upload(data.uid,data.kind,bytes,data.id);}
      catch(error){await finish(this.db,"failed");throw error;}
    }
    await finish(this.db,"received");
    return {state:"received"};
  }
}
