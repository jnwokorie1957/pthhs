import {getApp} from 'firebase-admin/app';
import {productionProject} from '../portalResources.js';
import {ConnectorError,type TmhpConfiguration} from './connector.js';

type Stage=TmhpConfiguration['environment'];
export interface SecretRef {project: string; stage: Stage; version: string}
export function credentialRef(project:string, runtimeProject:string|undefined, stage:string, version:string):SecretRef|undefined {
  if(project!==runtimeProject || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) || !/^[1-9][0-9]{0,9}$/.test(version))return;
  if(stage!=='test' && stage!=='production')return;
  if((stage==='production')!==(project===productionProject))return;
  return {project,stage,version};
}
export async function loadCredentials(ref:SecretRef|undefined, approved:()=>boolean, request:typeof fetch=fetch,
  getToken=async()=>{const credential=getApp().options.credential;if(!credential)throw Error();return (await credential.getAccessToken()).access_token;},
):Promise<TmhpConfiguration>{
  if(!ref||!approved())throw new ConnectorError('connection_pending');
  try{
    const token=await getToken();
    if(!token||!approved())throw Error();
    const name='projects/'+ref.project+'/secrets/tmhp-eligibility-'+ref.stage+'/versions/'+ref.version;
    const response=await request('https://secretmanager.googleapis.com/v1/'+name+':access',{headers:{Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const secret=await response.json(),encoded=secret?.payload?.data;
    if(typeof encoded!=='string'||encoded.length>8192||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))throw Error();
    const data=JSON.parse(Buffer.from(encoded,'base64').toString('utf8'));
    if(data.environment!==ref.stage||typeof data.password!=='string'||!data.password||data.password.length>512||
        typeof data.submitterId!=='string'||!(/^[A-Za-z0-9]{1,15}$/).test(data.submitterId)||
        typeof data.providerNpi!=='string'||!/^\d{10}$/.test(data.providerNpi)||
        !['617591011TIELT','617591011TIELP'].includes(data.receiverId)||
        (ref.stage==='production'&&data.receiverId!=='617591011TIELP')||!approved())throw Error();
    return {environment:ref.stage,approved:true,submitterId:data.submitterId,password:data.password,providerNpi:data.providerNpi,receiverId:data.receiverId};
  }catch{throw new ConnectorError('connection_pending');}
}
