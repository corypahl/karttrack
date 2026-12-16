// Match the supported season range of the schedule API and event editor.
export function shiftCalendarMonth(year:number,month:number,delta:number){
 const target=Math.min(2099*12+11,Math.max(2000*12,year*12+month+delta));
 return {year:Math.floor(target/12),month:target%12};
}
