const ID=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const SECRET_REF=/^secret:\/\/[A-Za-z0-9][A-Za-z0-9._/-]*$/;
const SHA256=/^[a-f0-9]{64}$/;
function fail():never{throw new Error("Backup or restore policy is invalid.");}
function canonicalDate(v:unknown):v is string{if(typeof v!=="string"||!Number.isFinite(Date.parse(v)))return false;try{return new Date(v).toISOString()===v;}catch{return false;}}
function validScope(v:any):boolean{return !!v&&((v.kind==="tenant"&&typeof v.tenantId==="string"&&ID.test(v.tenantId))||(v.kind==="platform"&&v.tenantId===null));}
export interface BackupManifestInput{
 readonly backupId:string;readonly scope:{readonly kind:"tenant"|"platform";readonly tenantId:string|null};
 readonly sourceClusterId:string;readonly storageProvider:string;readonly createdAt:string;readonly verifiedAt:string;
 readonly expiresAt:string;readonly retentionDays:number;readonly checksumSha256:string;
 readonly encryptionKeyReference:string;readonly encryptionKeyVersion:number;readonly immutable:boolean;
 readonly status:"captured"|"verified"|"failed"|"expired";readonly schemaVersion:number;
}
export interface BackupRestoreRequestInput{
 readonly manifest:BackupManifestInput;readonly requestedScope:{readonly kind:"tenant"|"platform";readonly tenantId:string|null};
 readonly actorId:string;readonly approverId:string;readonly requestId:string;readonly reason:string;
 readonly restorePointAt:string;readonly now:string;readonly maxRpoSeconds:number;
 readonly maintenanceWindow:{readonly startsAt:string;readonly endsAt:string};
}
export function validateBackupManifest(input:BackupManifestInput,now:string):Readonly<BackupManifestInput>{
 if(!input||!ID.test(input.backupId)||!validScope(input.scope)||!ID.test(input.sourceClusterId)||!ID.test(input.storageProvider)||
  !canonicalDate(input.createdAt)||!canonicalDate(input.verifiedAt)||!canonicalDate(input.expiresAt)||!canonicalDate(now)||
  !Number.isSafeInteger(input.retentionDays)||input.retentionDays<1||input.retentionDays>3650||
  !SHA256.test(input.checksumSha256)||!SECRET_REF.test(input.encryptionKeyReference)||input.encryptionKeyReference.includes("..")||
  !Number.isSafeInteger(input.encryptionKeyVersion)||input.encryptionKeyVersion<1||input.immutable!==true||
  !["captured","verified","failed","expired"].includes(input.status)||input.schemaVersion!==1)fail();
 const created=Date.parse(input.createdAt),verified=Date.parse(input.verifiedAt),expires=Date.parse(input.expiresAt),current=Date.parse(now);
 if(created>current||verified<created||verified>current||expires<=created||expires>created+input.retentionDays*86400000)fail();
 return Object.freeze({...input,scope:Object.freeze({...input.scope})});
}
/** Evaluates restore eligibility only; it never downloads, decrypts or restores backup data. */
export function evaluateBackupRestoreRequest(input:BackupRestoreRequestInput){
 if(!input||!canonicalDate(input.now)||!canonicalDate(input.restorePointAt)||!canonicalDate(input.maintenanceWindow?.startsAt)||!canonicalDate(input.maintenanceWindow?.endsAt)||
  !ID.test(input.actorId)||!ID.test(input.approverId)||input.actorId===input.approverId||!ID.test(input.requestId)||
  typeof input.reason!=="string"||input.reason.trim().length<10||input.reason.trim().length>500||
  !Number.isSafeInteger(input.maxRpoSeconds)||input.maxRpoSeconds<0||input.maxRpoSeconds>31536000)return Object.freeze({allowed:false as const,reason:"INVALID_REQUEST" as const});
 let manifest:Readonly<BackupManifestInput>;
 try{manifest=validateBackupManifest(input.manifest,input.now);}catch{return Object.freeze({allowed:false as const,reason:"BACKUP_MANIFEST_INVALID" as const});}
 if(manifest.status!=="verified")return Object.freeze({allowed:false as const,reason:"BACKUP_NOT_VERIFIED" as const});
 if(manifest.scope.kind!==input.requestedScope.kind||manifest.scope.tenantId!==input.requestedScope.tenantId)return Object.freeze({allowed:false as const,reason:"RESTORE_SCOPE_MISMATCH" as const});
 const now=Date.parse(input.now),restorePoint=Date.parse(input.restorePointAt);
 if(restorePoint<Date.parse(manifest.createdAt)||restorePoint>now||now>=Date.parse(manifest.expiresAt))return Object.freeze({allowed:false as const,reason:"RESTORE_POINT_OUTSIDE_BACKUP_RETENTION" as const});
 if(now-restorePoint>input.maxRpoSeconds*1000)return Object.freeze({allowed:false as const,reason:"RPO_EXCEEDED" as const});
 if(Date.parse(input.maintenanceWindow.endsAt)<=Date.parse(input.maintenanceWindow.startsAt)||Date.parse(input.maintenanceWindow.endsAt)<=now)return Object.freeze({allowed:false as const,reason:"INVALID_MAINTENANCE_WINDOW" as const});
 return Object.freeze({allowed:true as const,reason:"RESTORE_POLICY_VERIFIED" as const,backupId:manifest.backupId,scope:Object.freeze({...manifest.scope}),actorId:input.actorId,approverId:input.approverId,requestId:input.requestId,restorePointAt:input.restorePointAt,checksumSha256:manifest.checksumSha256,encryptionKeyReference:manifest.encryptionKeyReference,encryptionKeyVersion:manifest.encryptionKeyVersion,maintenanceWindow:Object.freeze({...input.maintenanceWindow})});
}
