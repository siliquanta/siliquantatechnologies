'use client';
import {createContext,useContext,useState} from 'react';
const Mode=createContext<'normal'|'readonly'|'override'>('normal');
export const useAcademicMode=()=>useContext(Mode);
export default function AcademicMode({canOverride,children}:{canOverride:boolean;children:React.ReactNode}){
 const [override,setOverride]=useState(false);
 return <Mode.Provider value={override?'override':'readonly'}><section className="aw-card"><strong>Academic oversight · {override?'Emergency intervention':'Read-only'}</strong><p className="business-help">Trainers own daily teaching operations. {override?'Each change requires a reason and is recorded in the global audit history.':'Review academic records without changing them.'}</p>{canOverride&&<button type="button" className="aw-secondary" onClick={()=>setOverride(v=>!v)}>{override?'Return to read-only':'Enable emergency intervention'}</button>}</section><div className={override?'':'sq-academic-readonly'}>{children}</div></Mode.Provider>;
}
