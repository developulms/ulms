export const DEFAULT_REGIONAL_SETTINGS = Object.freeze({ locale:"en-GB",timeZone:"UTC",currency:"EUR",academicYearStartMonth:9 });
function safeRecord(value) {
 if(!value||typeof value!=="object"||Array.isArray(value))return false;
 try { const prototype=Object.getPrototypeOf(value); if(prototype!==Object.prototype&&prototype!==null)return false;
  return Reflect.ownKeys(value).every(key=>typeof key==="string"&&Object.getOwnPropertyDescriptor(value,key)?.enumerable&&Object.prototype.hasOwnProperty.call(Object.getOwnPropertyDescriptor(value,key),"value"));
 } catch { return false; }
}
export function normalizeRegionalSettings(value) {
 if(!safeRecord(value))return {...DEFAULT_REGIONAL_SETTINGS};
 const descriptor=key=>Object.getOwnPropertyDescriptor(value,key)?.value;
 const rawLocale=descriptor("locale"),rawZone=descriptor("timeZone"),rawCurrency=descriptor("currency"),rawMonth=descriptor("academicYearStartMonth");
 const validLocale=(v,f)=>{if(typeof v!=="string"||!v.trim())return f;try{return Intl.getCanonicalLocales(v.trim())[0]||f;}catch{return f;}};
 const validTimeZone=(v,f)=>{if(typeof v!=="string"||!v.trim())return f;try{new Intl.DateTimeFormat("en",{timeZone:v.trim()});return v.trim();}catch{return f;}};
 const validCurrency=(v,f)=>{if(typeof v!=="string"||!/^[A-Za-z]{3}$/.test(v.trim()))return f;const candidate=v.trim().toUpperCase();try{new Intl.NumberFormat("en",{style:"currency",currency:candidate});return candidate;}catch{return f;}};
 const month=Number(rawMonth);
 return {locale:validLocale(rawLocale,DEFAULT_REGIONAL_SETTINGS.locale),timeZone:validTimeZone(rawZone,DEFAULT_REGIONAL_SETTINGS.timeZone),currency:validCurrency(rawCurrency,DEFAULT_REGIONAL_SETTINGS.currency),academicYearStartMonth:Number.isInteger(month)&&month>=1&&month<=12?month:DEFAULT_REGIONAL_SETTINGS.academicYearStartMonth};
}
export function formatRegionalDate(value,settings,options={}) {
 const regional=normalizeRegionalSettings(settings);
 const dateOnly=typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value);
 const date=value instanceof Date?value:new Date(dateOnly?value+"T12:00:00.000Z":value);
 if(Number.isNaN(date.getTime()))throw new RangeError("A valid date is required");
 return new Intl.DateTimeFormat(regional.locale,{dateStyle:"medium",...options,timeZone:dateOnly?"UTC":regional.timeZone}).format(date);
}
export function formatRegionalCurrency(amount,settings,options={}) {
 if(typeof amount!=="number"||!Number.isFinite(amount))throw new TypeError("A finite monetary amount is required");
 const regional=normalizeRegionalSettings(settings);
 return new Intl.NumberFormat(regional.locale,{...options,style:"currency",currency:regional.currency}).format(amount);
}
export function getAcademicYearStartYear(value,settings) {
 const regional=normalizeRegionalSettings(settings),date=value instanceof Date?value:new Date(value);
 if(Number.isNaN(date.getTime()))throw new RangeError("A valid date is required");
 const parts=new Intl.DateTimeFormat("en",{timeZone:regional.timeZone,year:"numeric",month:"numeric"}).formatToParts(date);
 const year=Number(parts.find(part=>part.type==="year")?.value),month=Number(parts.find(part=>part.type==="month")?.value);
 return month<regional.academicYearStartMonth?year-1:year;
}
