export const COMMUNICATIONS_PARAMETERS=Object.freeze(['COMMUNICATIONS_AUTOMATION_ENABLED','COMMUNICATIONS_SMS_ENABLED','COMMUNICATIONS_REPORT_EMAIL_ENABLED','COMMUNICATIONS_REPLY_EMAIL_ENABLED']);
export function communicationsEnvironment(release,source){
 const plain=value=>value&&typeof value==='object'&&!Array.isArray(value),exact=(value,keys)=>plain(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
 if(!exact(release,['version','reviewReference','environment'])||release.version!==1||!exact(release.environment,COMMUNICATIONS_PARAMETERS))throw Error('Invalid communications deployment configuration');
 const declared=[...source.matchAll(/defineString\(['"](COMMUNICATIONS_[A-Z_]+)['"]/g)].map(match=>match[1]);
 if(declared.length!==COMMUNICATIONS_PARAMETERS.length||COMMUNICATIONS_PARAMETERS.some(name=>!declared.includes(name)))throw Error('Communications parameter inventory changed');
 for(const name of COMMUNICATIONS_PARAMETERS){if(!['true','false'].includes(release.environment[name])||!new RegExp(`defineString\\(['"]${name}['"],\\s*\\{\\s*default:\\s*['"]false['"]\\s*\\}\\)`).test(source))throw Error('Communications parameters require explicit closed defaults')}
 if(typeof release.reviewReference!=='string'||release.reviewReference.length>500||/[\x00-\x1f\x7f]/.test(release.reviewReference)||COMMUNICATIONS_PARAMETERS.some(name=>release.environment[name]==='true')&&!release.reviewReference.trim())throw Error('Communications activation needs a bounded review reference');
 return COMMUNICATIONS_PARAMETERS.map(name=>name+'='+release.environment[name]).join('\n')+'\n';
}
