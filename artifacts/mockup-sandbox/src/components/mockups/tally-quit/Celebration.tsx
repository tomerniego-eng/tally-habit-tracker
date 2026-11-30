// Isolated visual check of the actual native popup; never writes to Tally storage.
import './_group.css';
import React,{useState} from 'react';
import {CelebrationPopup} from './_CelebrationPopup';
import Tracking from './Tracking';
export default function CelebrationPreview(){
  const [open,setOpen]=useState(true);
  return <><Tracking/>{open?<CelebrationPopup celebration={{name:'Alcohol',label:'7 days',at:Date.now()-49*86400000}} onClose={()=>setOpen(false)}/>:null}</>;
}
