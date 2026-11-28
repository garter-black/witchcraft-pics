import type {ModelEntry} from './types';

/* Two extra models in the EXISTING Witchcraft picker. No new studio/login. */
export const kieSeedream:ModelEntry={
 id:'kie-seedream-5-flash',provider:'kie',surface:'image',label:'Seedream 5.0 Flash · Kie.ai',
 roles:{reference:10},settings:{
  aspectRatio:{type:'enum',values:['1:1','4:3','3:4','16:9','9:16','2:3','3:2','21:9'],default:'16:9'},
  size:{type:'enum',values:['1K','1.5K','2K'],default:'2K'},
  outputFormat:{type:'enum',values:['png','jpeg'],default:'png'},
 }
};
export const kieKling:ModelEntry={
 id:'kie-kling-3',provider:'kie',surface:'video',label:'Kling 3.0 · Kie.ai',
 roles:{start:1,end:1},settings:{
  aspectRatio:{type:'enum',values:['16:9','9:16','1:1'],default:'16:9'},
  duration:{type:'enum',values:['5','10','15'],default:'5'},
  quality:{type:'enum',values:['std','pro'],default:'pro'},
  sound:{type:'boolean',default:false}
 }
};
