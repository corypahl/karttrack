import {eventLabels,type EventType,type RaceEvent} from "./domain";
const primaryTypes:EventType[]=["points","wmkc","non_points","practice"];
export function ScheduleLegend({events=[]}:{events?:RaceEvent[]}){
 const types=[...primaryTypes,...([...new Set(events.map(e=>e.type))].filter(t=>!primaryTypes.includes(t)))];
 return <div className="schedule-legend" role="group" aria-label="Schedule color legend">{types.map(t=><span key={t} className={"schedule-legend-item "+t}><span className="event-swatch" aria-hidden="true"/>{eventLabels[t]}</span>)}</div>;
}
export function CalendarMarkers({events,hidden=false}:{events:RaceEvent[];hidden?:boolean}){
 if(!events.length)return null;
 const types=[...new Set(events.map(e=>e.type))];
 const label=events.length+" events: "+types.map(t=>eventLabels[t]).join(", ");
 return <span className={"calendar-mobile-count"+(types.length===1?" "+types[0]:" mixed-event-count")} aria-label={hidden?undefined:label} aria-hidden={hidden||undefined}>{events.length}{types.length>1&&<span className="calendar-type-dots" aria-hidden="true">{types.map(t=><span key={t} className={"event-swatch "+t}/>)}</span>}</span>;
}
