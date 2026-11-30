// Original quote UI retained only for the before-design reference.
import React,{useEffect,useRef} from 'react';
import {useQuit} from './_stubs';
import {useColors} from './_theme';
import {Card,T} from './_ui';
import type {QuitQuote} from './_quitTypes';
export function useDailyQuote(){
  const q=useQuit();const fn=useRef(q.selectQuote);fn.current=q.selectQuote;
  const on=q.settings.quotesEnabled!==false;
  const stale=q.dailyQuote?.date!==q.today||!q.quotes.some(x=>x.id===q.dailyQuote?.id);
  useEffect(()=>{if(q.ready&&on&&stale)void fn.current('daily');},[q.ready,on,stale,q.today,q.dailyQuote?.id]);
  return on?q.quotes.find(x=>x.id===q.dailyQuote?.id):undefined;
}
export function QuoteCard({quote,label}:{quote?:QuitQuote;label?:string}){
  const c=useColors();if(!quote)return null;
  return <Card style={{backgroundColor:c.accent,borderWidth:0,gap:8}} testID="quote-card">
    {label?<T v="label" color={c.accentForeground} style={{opacity:.7}}>{label}</T>:null}
    <T v="h2" color={c.accentForeground} style={{lineHeight:28}}>{quote.text}</T>
    {quote.author||quote.source?<T v="small" color={c.accentForeground} style={{opacity:.75}}>{[quote.author,quote.source].filter(Boolean).join(' · ')}</T>:null}
  </Card>;
}
