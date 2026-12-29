export const ITEMS = [["Boba",5,8],["Mini boba",3,4],["Assam black tea",3,4],["Four Seasons tea",3,4],["Green tea",3,4],["Earl grey milk tea",1,1.5],["Green milk tea",2,3],["Roasted oolong milk tea",3.5,5],["Ceylon milk tea",3.5,5]];
const DAY_KEY="wushiland-prep-days-v2", BASE_KEY="wushiland-prep-baselines-v2";
export const unitFor=(i,n)=>i<2?(n>1?"batches":"batch"):(n>1?"barrels":"barrel");
export const loadLocalDays=()=>{try{
 const current=localStorage.getItem(DAY_KEY);if(current)return JSON.parse(current)||{};
 const legacy=JSON.parse(localStorage.getItem("days")||"{}")||{};
 if(Object.keys(legacy).length)localStorage.setItem(DAY_KEY,JSON.stringify(legacy));
 return legacy;
 }catch{return {}}};
export const saveLocalDays=d=>localStorage.setItem(DAY_KEY,JSON.stringify(d));
export const loadBaselines=()=>{try{
 const current=localStorage.getItem(BASE_KEY);if(current)return JSON.parse(current)||{};
 const legacy=JSON.parse(localStorage.getItem("pars")||"{}")||{};
 if(Object.keys(legacy).length)localStorage.setItem(BASE_KEY,JSON.stringify(legacy));
 return legacy;
 }catch{return {}}};
export const saveBaselines=v=>localStorage.setItem(BASE_KEY,JSON.stringify(v));
export const defaultBaseline=(i,t,p)=>Number(p[`${t===1?1:0}-${i}`]??ITEMS[i][t===1?2:1]);
export const localDateString=(d=new Date())=>{const x=new Date(d.getTime()-d.getTimezoneOffset()*60000);return x.toISOString().slice(0,10)};
export const dayTypeForDate=s=>[0,6].includes(new Date(`${s}T12:00:00`).getDay())?1:0;
