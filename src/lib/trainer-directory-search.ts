export type TrainerSearchOption={id:string;email:string;display_name:string};

export function filterTrainers<T extends TrainerSearchOption>(trainers:readonly T[],query:string):T[]{
 const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
 return trainers.filter(trainer=>{
  const label=((trainer.display_name||'')+' '+trainer.email).toLowerCase();
  return words.every(word=>label.includes(word));
 });
}

export function nextTrainerOption(index:number,count:number,direction:1|-1){
 if(!count)return -1;
 if(index<0)return direction===1?0:count-1;
 return Math.max(0,Math.min(count-1,index+direction));
}
