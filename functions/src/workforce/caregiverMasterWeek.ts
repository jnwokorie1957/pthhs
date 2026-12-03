import type {OperationsWorkspace} from "../operations/workspace.js";
import type {HhaProfile} from "./hhaSource.js";
import {WorkforceError} from "./policy.js";
import {scheduledClients} from "./scheduledClients.js";

const weekdays = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const invalid = () => new WorkforceError(503,"schedule_unavailable");
export async function caregiverMasterWeek(workspace:Pick<OperationsWorkspace,"query"|"settings">,uid:string,owned:()=>Promise<HhaProfile>,now=new Date()){
  const identity=await owned();
  const check=async()=>{const p=await owned();if(p.id!==identity.id||p.office!==identity.office||p.status!=="Active")throw invalid();};
  const from=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Chicago",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
  const verifyScope=async()=>{const scope=await workspace.settings();if(!scope.dataApproved||scope.settings.officeId!==identity.office||!scope.settings.enabledReads.includes("GetMasterWeeks"))throw invalid();return scope.settings.revision;};
  const revision=await verifyScope();
  const clients=await scheduledClients(workspace,uid,identity.office,identity.id,from,check);
  const items:{day:string;date:string;start:string;end:string;client:string}[]=[];
  for(const client of clients.items){
    const response=await workspace.query({operation:"GetMasterWeeks",patientId:client.id},uid);
    if(response.truncated||response.operation!=="GetMasterWeeks"||response.source!=="hhaexchange")throw invalid();
    for(const row of response.records){
      const startDate=row.FromDate?.split("T")[0], endDate=row.ToDate?.split("T")[0];
      if(row.PatientID!==client.id||!startDate||!/^\d{4}-\d{2}-\d{2}$/.test(startDate))throw invalid();
      for(let offset=0;offset<7;offset++){
        const date=new Date(Date.parse(from+"T12:00:00Z")+offset*86400000),iso=date.toISOString().slice(0,10),day=weekdays[date.getUTCDay()]!;
        if(iso<startDate||endDate&&iso>endDate||row[day+"/CaregiverID"]!==identity.id)continue;
        const start=row[day+"/ScheduleStartTime"],end=row[day+"/ScheduleEndTime"];if(!start||!end)throw invalid();
        items.push({date:iso,day,client:client.name,start,end});
      }
    }
  }
  await check();if(await verifyScope()!==revision)throw invalid();
  return {from,through:clients.through,items:items.sort((a,b)=>a.date.localeCompare(b.date)||a.start.localeCompare(b.start))};
}
