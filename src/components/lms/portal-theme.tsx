'use client';
import {createContext,useContext,useEffect,useLayoutEffect,useState} from 'react';
import {ClerkProvider} from '@clerk/nextjs';
import {Moon,Sun} from 'lucide-react';
type Theme='light'|'dark';
const Context=createContext<{theme:Theme;toggle:()=>void}>({theme:'light',toggle:()=>{}});
const key='sq-portal-theme-v1';
export default function PortalTheme({children}:{children:React.ReactNode}){
 const [theme,setTheme]=useState<Theme>('light');
 useLayoutEffect(()=>{try{const saved=localStorage.getItem(key);setTheme(saved==='dark'||saved==='light'?saved:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}},[]);
 useEffect(()=>{const listener=(e:StorageEvent)=>{if(e.key===key&&(e.newValue==='dark'||e.newValue==='light'))setTheme(e.newValue)};window.addEventListener('storage',listener);return()=>window.removeEventListener('storage',listener)},[]);
 const toggle=()=>{const next=theme==='light'?'dark':'light';setTheme(next);try{localStorage.setItem(key,next)}catch{}};
 return <Context.Provider value={{theme,toggle}}><div className="sq-portal" data-theme={theme}><ClerkProvider appearance={{variables:{colorPrimary:theme==='dark'?'#9dbaff':'#315ed2',colorBackground:theme==='dark'?'#18243a':'#ffffff',colorForeground:theme==='dark'?'#e6edf7':'#19263d',colorInputBackground:theme==='dark'?'#111b2c':'#ffffff',colorInputForeground:theme==='dark'?'#e6edf7':'#19263d',borderRadius:'0.625rem'}}}>{children}</ClerkProvider></div></Context.Provider>
}
export function ThemeToggle(){const {theme,toggle}=useContext(Context);const Icon=theme==='dark'?Sun:Moon;return <button type="button" className="sq-icon-button" aria-label={theme==='dark'?'Switch to light mode':'Switch to dark mode'} aria-pressed={theme==='dark'} title={theme==='dark'?'Light mode':'Dark mode'} onClick={toggle}><Icon size={19}/></button>}
