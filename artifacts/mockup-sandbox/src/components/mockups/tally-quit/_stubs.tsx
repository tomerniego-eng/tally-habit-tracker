// Isolated presentation adapters. Demo data never touches Tally storage.
import React, {useRef, useSyncExternalStore} from 'react';
import {ScrollView, View} from 'react-native-web';
import * as Lucide from 'lucide-react';
import type {CounterFormat, QuitTracker, QuitUrge, QuitAttempt} from './_quitTypes';
import {DEFAULT_SETTINGS} from './_types';

const daysAgo=(days:number)=>{const d=new Date();d.setDate(d.getDate()-days);return d.getTime();};
const common={format:null,archived:false,spendPeriod:'day' as const,reasons:'',photos:[],contacts:[],pledgeEnabled:false,reviewEnabled:false,pledgeReminder:null,reviewReminder:null,customMilestones:[]};
let trackers:QuitTracker[]=[
  {...common,id:'demo-alcohol',type:'alcohol',name:'Alcohol',icon:'🍷',color:'#2E6B65',quitAt:daysAgo(56),order:0,spend:18,minutesPerDay:45},
  {...common,id:'demo-social',type:'social-media',name:'Social media',icon:'📱',color:'#4C9BC9',quitAt:daysAgo(17),order:1,spend:0,minutesPerDay:70},
];
const listeners=new Set<()=>void>();
const update=(f:(before:QuitTracker[])=>QuitTracker[])=>{trackers=f(trackers);listeners.forEach(fn=>fn());return Promise.resolve();};
const noop=(..._args:unknown[])=>Promise.resolve();
const urges:QuitUrge[]=[];
export function useQuit(){
  const ts=useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn);},()=>trackers);
  const today=new Date().toISOString().slice(0,10);
  return {
    trackers:ts,settings:{...DEFAULT_SETTINGS,quitDefaultFormat:'days' as CounterFormat,haptics:false},today,ready:true,
    attempts:ts.map(t=>({id:t.id+'-attempt',trackerId:t.id,startAt:t.quitAt,endAt:null,note:'',trigger:''})) as QuitAttempt[],
    urges,pledges:[],reviews:[],celebrated:[],sos:null,
    presets:ts.map(t=>({type:t.type,name:t.name,icon:t.icon,color:t.color})),
    quotes:[{id:'demo-quote',text:'An urge is a visitor, not a command.',themes:['craving']}],
    dailyQuote:{date:today,id:'demo-quote'},sosQuoteId:null,celebrationQuoteId:null,
    selectQuote:noop,answerUrge:noop,
    setFormat:(id:string,format:CounterFormat)=>update(before=>before.map(t=>t.id===id?{...t,format}:t)),
    archiveTracker:(id:string,archived:boolean)=>update(before=>before.map(t=>t.id===id?{...t,archived}:t)),
    reorderTrackers:(ids:string[])=>update(before=>before.map(t=>({...t,order:ids.indexOf(t.id)}))),
  };
}
export const router={push:(_p:unknown)=>{},back:()=>{},canGoBack:()=>false,replace:(_p:unknown)=>{}};
export const Alert={alert:(title:string,message?:string,buttons?:{text:string,style?:string,onPress?:()=>void}[])=>{
  if(buttons){if(window.confirm(`${title}\n${message??''}`))buttons.at(-1)?.onPress?.();}
  else window.alert(`${title}\n${message??''}`);
}};
export const KeyboardAwareScrollViewCompat=({bottomOffset:_offset,...props}:React.ComponentProps<typeof ScrollView>&{bottomOffset?:number})=><ScrollView {...props}/>;
export const useSafeAreaInsets=()=>({top:0,bottom:0,left:0,right:0});
export const haptics={ImpactFeedbackStyle:{Light:0},NotificationFeedbackType:{Success:0,Warning:0},impactAsync:noop,selectionAsync:noop,notificationAsync:noop};
export function useSharedValue<T>(value:T){return useRef({value}).current;}
export const withTiming=(value:number,..._args:unknown[])=>value;
export const useAnimatedStyle=(f:()=>unknown)=>f() as any;
export const Animated={View};
export const Feather=Object.assign(function Feather({name,size=22,color,...rest}:{name:string,size?:number,color?:string,[key:string]:unknown}){
  const key=name.split('-').map(s=>s[0]?.toUpperCase()+s.slice(1)).join('');
  const Icon=(Lucide as unknown as Record<string,React.ComponentType<any>>)[key]??Lucide.Circle;
  return <Icon size={size} color={color} strokeWidth={2} {...rest}/>;
},{glyphMap:{} as Record<string,number>});
