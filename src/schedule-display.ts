import type {RaceEvent} from "./domain";

// Dates are ISO local calendar dates in the track's timezone.
export function filterSchedule(events:readonly RaceEvent[],type:string,fromDate?:string):RaceEvent[]{
 return events.filter(e=>(type==="all"||e.type===type)&&(!fromDate||e.date>=fromDate))
  .sort((a,b)=>a.date.localeCompare(b.date)||(a.start_time??"").localeCompare(b.start_time??"")||a.title.localeCompare(b.title));
}
