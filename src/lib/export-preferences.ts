import {useEffect,useState} from 'react';
import type {Format} from './lexicon';
import type {InputScheme} from './input-schemes';
import {databaseName} from './storage';
import {initialExportDefaults,parseExportDefaults,exportTargets} from './export-policy';

const key=databaseName()+':export-defaults-v1';
function read(){try{return parseExportDefaults(JSON.parse(localStorage.getItem(key)||'null'));}catch{return {...initialExportDefaults};}}
export function useExportPreferences(){
 const [defaults,setDefaults]=useState(read),[saveFailed,setSaveFailed]=useState(false);
 useEffect(()=>{const changed=(e:StorageEvent)=>{if(e.key===key||e.key===null){setDefaults(read());setSaveFailed(false);}};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);},[]);
 function choose(scheme:InputScheme,format:Format){
  if(!exportTargets[scheme].includes(format))return;
  const next={...defaults,[scheme]:format};setDefaults(next);
  try{localStorage.setItem(key,JSON.stringify(next));setSaveFailed(false);}catch{setSaveFailed(true);}
 }
 return {defaults,choose,saveFailed};
}
