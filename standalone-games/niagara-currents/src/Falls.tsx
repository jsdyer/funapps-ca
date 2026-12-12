import React,{memo} from 'react';

const palettes=[
 ['#4a9fc0','#ffe4a8','#64cbcc','#145b72','#32838a','#245553','#91be75','#fff0ad'],
 ['#888ac0','#ffd092','#56aaa7','#1b5763','#27756e','#1e5948','#b3d967','#ffdf85'],
 ['#182f65','#bd84a1','#536eaa','#102c57','#334076','#233457','#355980','#ffefb5']
];

// The falls, park and generating station form a continuous miniature panorama.
export const Falls=memo(function Falls({stage,stretch}:{stage:number;stretch:number}){
 const [sky,sunrise,spray,river,cliff,forest,grass,sun]=palettes[stage];
 return <>
  <defs>
   <linearGradient id="sky" x2="0" y2="1"><stop stopColor={sky}/><stop offset="1" stopColor={sunrise}/></linearGradient>
   <linearGradient id="falls" x2="1" y2="0"><stop stopColor={spray}/><stop offset=".48" stopColor="#bef7e9"/><stop offset="1" stopColor={spray}/></linearGradient>
   <linearGradient id="water" x2="0" y2="1"><stop stopColor={spray}/><stop offset="1" stopColor={river}/></linearGradient>
   <linearGradient id="rock" x2="0" y2="1"><stop stopColor={cliff}/><stop offset="1" stopColor={forest}/></linearGradient>
   <path id="curtain" d="M244 236Q500 172 756 236L716 387Q500 435 284 387Z"/>
   <clipPath id="inside"><use href="#curtain"/></clipPath>
   <g id="tree"><path d="M0 0v-25" stroke={forest} strokeWidth="4"/><circle cy="-28" r="13" fill={forest}/><circle cy="-32" cx="-2" r="10" fill={grass}/></g>
   <g id="gull"><path d="M-17 0q10-8 17 4Q8-8 17-2" stroke={forest} opacity=".85" strokeWidth="3" fill="none" strokeLinecap="round"/></g>
   <g id="window"><path d="M0 0v-20a7 7 0 0 1 14 0V0Z" fill={stage===2?'#ffe69c':'#28515b'}/><path d="M7-26V0M0-14h14" stroke="#a87552" strokeWidth="2"/></g>
  </defs>
  <rect width="1000" height="395" fill="url(#sky)"/>
  <g transform={`translate(730 ${stage===1?177:128}) scale(1 ${stretch})`}>
   <circle r="66" fill={sun} opacity=".18"/><circle r="51" fill={sun} opacity=".3"/><circle r="41" fill={sun}/>
  </g>
  {stage===2&&Array.from({length:42},(_,i)=><circle key={i} cx={i*71%1000} cy={(i*i+24)%155} r={i%3?1.3:2.1} fill="#fff3c8"/>)}
  <path d="M0 150q76-40 176-10t156 26 183 15 209-18 152-27 150 12v104H0Z" fill={cliff} opacity=".53"/>
  <path d="M0 161Q156 121 243 175T560 187T828 166T1000 150V244H0Z" fill={forest}/>
  <path d="M177 245Q417 133 814 245V335H177Z" fill={spray}/>
  <g transform={`translate(230 193) scale(1 ${Math.min(1,stretch*1.8)})`}>
   <path d="M-11 0l6-88h10L12 0Z" fill="#e6d1a0"/><path d="M1-90L4 0h7L5-90Z" fill="#bb8b67"/>
   <path d="M-4-91v-21H4v21M0-108v-21" stroke={forest} strokeWidth="3" fill="#d27251"/>
   <path d="M-20-91l3-9h34l3 9-9 14h-22Z" fill="#fce6ba"/>
   <path d="M-19-95h38v7h-38Z" fill={stage===2?sun:forest}/>
   <path d="M-22-89h44" stroke="#a65744" strokeWidth="3"/>
  </g>
  <g transform={`translate(324 138) scale(1 ${stretch})`}><use href="#gull"/><use href="#gull" x="-45" y="24"/><use href="#gull" x="16" y="32"/></g>
  <path d="M0 182Q130 152 244 223L391 405H0ZM1000 194Q870 161 756 226L617 410H1000Z" fill="url(#rock)"/>
  <path d="M0 210l74 9 111-2 47 27-101-12-92 13H0ZM0 263l117-9 111 24-80-3-41 13-107-6ZM0 348l128-17 96 14-71 7-62-4-91 25ZM1000 228l-82 17-130-6 85 21 127-7ZM1000 270l-66 8-154-1 45 12 175 7ZM1000 340l-84-16-174 27 92 2 86-4 80 18Z" fill="#fff1c1" opacity=".19"/>
  <path d="M0 170Q122 142 252 219l-13 15Q128 176 0 197ZM1000 176Q866 160 748 222l10 16q118-44 242-34Z" fill={grass}/>
  <g transform={`translate(797 200) scale(1 ${Math.min(1,stretch*1.25)})`}>
   <path d="M0 0v-56h145V0Z" fill={stage===2?'#713f47':'#c28564'}/>
   <path d="M-5-54l12-12h125l18 12Z" fill={forest}/><path d="M-4-52h153M1-37h145" stroke="#ebc088" strokeWidth="4"/>
   {[8,31,54,77,100,123].map(x=><use href="#window" x={x} y="-4" key={x}/>)}
  </g>
  {Array.from({length:13},(_,i)=><use key={i} href="#tree" transform={`translate(${i*17} ${175+i*i*.245}) scale(1 ${stretch*(.8+.24*(i%3))})`}/>)}
  {stage===1&&Array.from({length:32},(_,i)=><circle key={i} cx={i*7} cy={177+i*i*.043+5*Math.sin(i)} r="4" fill={i%2?'#ffd792':'#ff8e8d'}/>)}
  <use href="#curtain" fill="url(#falls)"/>
  <g clipPath="url(#inside)" stroke="#edfff4" opacity=".4">
   {Array.from({length:26},(_,i)=><path key={i} d={`M${250+i*20} 186l${(13-i)*2} 208`} strokeWidth={i%3===0?10:3}/>)}
  </g>
  <path d="M244 236Q500 172 756 236" fill="none" stroke="#e6fff5" strokeWidth="10"/>
  <rect y="380" width="1000" height="320" fill="url(#water)"/>
  {Array.from({length:22},(_,i)=><ellipse key={i} cx={246+i*24} cy={382+6*Math.sin(i)} rx={36+i%3*5} ry={14+i%4*6} fill="#d6fff0" opacity=".32"/>)}
  <path d="M0 384l123-24 47 6 54 28H0ZM1000 378l-90-17-87 15-47 26h224Z" fill={forest}/>
 </>;
});
