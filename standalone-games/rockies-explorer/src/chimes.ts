// Quiet, opt-in trail sounds. All tones are generated on-device.
export function makeChimes(){
 let audio:AudioContext | undefined;
 function enable(){
   try{
    audio??=new AudioContext();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
    return true;
   }catch{return false;}
 }
 function play(notes:number[]){
   const a=audio;
   if(!a||a.state!=='running')return;
   notes.forEach((hz,i)=>{
    const start=a.currentTime+i*.089;
    const osc=a.createOscillator(),volume=a.createGain();
    osc.frequency.value=hz;
    volume.gain.setValueAtTime(.0001,start);
    volume.gain.exponentialRampToValueAtTime(.08,start+.009);
    volume.gain.exponentialRampToValueAtTime(.0001,start+.24);
    osc.connect(volume).connect(a.destination);osc.start(start);osc.stop(start+.25);
   });
 }
 return {enable,play,close:()=>audio?.close()};
}
