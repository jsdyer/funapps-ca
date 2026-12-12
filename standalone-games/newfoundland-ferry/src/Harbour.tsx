import { memo } from "react";
import type { Watch, Run } from "./rush-engine";

export const colours = ["#ffb548", "#64e1e5", "#ff96ad"];
export const shapes = ["Triangle", "Circle", "Square"];

export function Mark({ lane, x=0, y=0, scale=1 }: {lane:number; x?:number; y?:number; scale?:number}) {
  return <g fill="#0d3140" transform={`translate(${x} ${y}) scale(${scale})`}>
    {lane === 0 ? <path d="M0 -13 14 11H-14Z"/> :
      lane === 1 ? <circle r="12"/> : <rect x="-11.5" y="-11.5" width="23" height="23" rx="2"/>}
  </g>;
}

const palettes = [
  { sky: ["#69bbc6","#fce6ae","#ffc791"], sun:"#fff2ac", clouds:"#fff4d5", hill:"#6d9b99", bluff:"#467a72", shore:"#285a57", sea:["#42acc0","#116980"], foam:"#a5e4da", lit:"#ffe4a1" },
  { sky: ["#705895","#ff8b73","#ffd584"], sun:"#ffe6a1", clouds:"#ffbea3", hill:"#a3637b", bluff:"#604f70", shore:"#383e5c", sea:["#837899","#2c4a75"], foam:"#f6bbac", lit:"#fff1a3" },
  { sky: ["#111f44","#176075","#518d99"], sun:"#fff5ce", clouds:"#9cd5d2", hill:"#25526c", bluff:"#193c51", shore:"#102944", sea:["#20657e","#0e334e"], foam:"#74bdc8", lit:"#fff0a0" },
];

function House({x,y,s,colour,windows}: {x:number;y:number;s:number;colour:string;windows:string}) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path fill={colour} d="M0 0V-37L22-60 44-37V0H0"/>
    <path fill={colour} d="M44 0V-37H86V0Z"/><path fill="#092c40" opacity=".22" d="M44 0V-37H86V0Z"/>
    <path fill="#223545" d="M15-57H7V-38H15ZM22-62H65L90-36H43Z"/>
    <path fill="none" stroke="#fff3ce" strokeWidth="4" d="M-3-35 22-61 46-35M46-35H89"/>
    <path fill="#123d4e" d="M13 0V-23H28V0Z"/><path fill={windows} d="M16-11V-19H24V-11ZM18-33V-43H26V-33ZM50-13V-27H61V-13ZM68-13V-27H79V-13Z"/>
    <path stroke="#fff3ce" strokeWidth="2" fill="none" d="M0 0V-36M44 0V-36M86 0V-36M1-1H86"/>
  </g>;
}
function Spruce({x,y,s}: {x:number;y:number;s:number}) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} fill="#123e40" d="M0-81-13-48H-7L-19-27H-11L-23-5H-3V1H3V-5H24L11-27H18L7-48H13Z" />;
}
const Background = memo(function Background({watch}:{watch:Watch}) {
  const p = palettes[watch];
  return <>
    <defs>
      <linearGradient id="sky" x2="0" y2="1"><stop stopColor={p.sky[0]}/><stop offset=".67" stopColor={p.sky[1]}/><stop offset="1" stopColor={p.sky[2]}/></linearGradient>
      <linearGradient id="sea" x2=".15" y2="1"><stop stopColor={p.sea[0]}/><stop offset="1" stopColor={p.sea[1]}/></linearGradient>
      <linearGradient id="glow" x2="0" y2="1"><stop stopColor="#3dffc8" stopOpacity="0"/><stop offset=".9" stopColor="#3dffc8" stopOpacity=".6"/><stop offset="1" stopColor="#9cf645" stopOpacity="0"/></linearGradient>
      <pattern id="dots" patternUnits="userSpaceOnUse" width="5" height="5"><circle cx="1.5" cy="1.5" r=".9" fill="#123d4e" opacity=".17"/></pattern>
    </defs>
    <path fill="url(#sky)" d="M0 0H960V328H0Z"/>
    {watch===2 && <g>
      <path fill="url(#glow)" d="M-30-90Q200 28 305-35T540-42T1010-74V62Q720 4 573 128T316 81T-30 162Z"/>
      {Array.from({length:67},(_,i)=><circle key={i} fill="#f8f3c8" cx={(i*1531)%960} cy={(i*i*83)%193} r={.6+(i%4)*.38}/>)}
    </g>}
    <circle cx="204" cy="110" r="96" fill={p.sun} opacity=".12"/>
    <circle cx="204" cy="110" r="80" fill={p.sun} opacity=".19"/>
    <circle cx="204" cy="110" r={watch===2?38:63} fill={p.sun} />
    {watch!==2 && <g fill={p.clouds}>
      <path d="M0 68H147Q144 59 124 58Q116 34 82 45Q74 13 25 28Q10 40 10 44H0Z"/>
      <path d="M635 82H882Q861 62 822 67Q800 43 771 54Q736 0 688 59Q646 60 635 82"/>
      <path d="M356 26h184q-7-12-27-10q-24-27-56-6q-14-10-35 9q-62-7-66 7" opacity=".75"/>
      <path d="M63 112H245L221 106H103ZM527 98H713L693 92H562Z"/>
    </g>}
    <path fill={p.hill} d="M0 151 104 137 132 145 212 164 242 159 313 173 367 149 419 146 476 164 507 158 588 125 680 131 729 156 801 159 873 174 960 117V324H0Z"/>
    <path fill={p.bluff} d="M0 110 100 145 152 184 209 198 238 213 340 207 386 197 442 225 461 217 604 182 761 211 855 191 960 194V318H0Z"/>
    <path fill={p.shore} d="M0 174 108 196 136 219 219 225 253 253 287 273 399 276 642 271 724 253 800 227 837 220 913 200 960 192V318H0Z"/>
    <path fill="url(#dots)" d="M0 186 162 235 211 264 709 267 826 227 960 215V312H0Z"/>
    {Array.from({length:16},(_,i)=><Spruce key={i} x={i*12-14} y={198+i*3} s={.45+(i%4)*.12}/>)}
    {[928,947,963].map((x,i)=><Spruce key={x} x={x} y={222+i} s={.7+i*.3}/>)}
    <House x={-8} y={237} s={1.03} colour="#d74b42" windows={p.lit}/>
    <House x={83} y={244} s={.89} colour="#f9b042" windows={p.lit}/>
    <House x={156} y={253} s={.83} colour="#69bfb0" windows={p.lit}/>
    <House x={226} y={268} s={.69} colour="#f6e2c9" windows={p.lit}/>
    <path fill="#0f3d49" d="M0 239 225 253 270 273 209 281 164 302 0 294Z"/>
    <path fill="#31505b" d="M735 276 770 243 809 230 832 210 866 203 908 210 928 201 960 179V321H740Z"/>
    <path fill="#6c7b70" d="M792 242 850 203 918 210 960 186V198L932 225 860 218Z"/>
    <path fill="#163c50" d="M748 302 833 248 890 260 960 223V329H744Z"/>
    <g transform="translate(865 210)">
      {watch!==0&&<path fill="#ffed9f" opacity=".24" d="M0-123 -430-163 -420-77Z"/>}
      <path d="M-29 0-14-104H14L29 0Z" fill="#fef3cf"/>
      <path d="M-20-65-16-88H16L20-65ZM-25-23-22-44H22L25-23Z" fill="#d44133"/>
      <path fill="#223746" d="M-7 0V-20H7V0ZM-4-52V-61H4V-52ZM-18-114H-24V-102H24V-114Z"/>
      <path fill="#fce38d" stroke="#24434e" strokeWidth="4" d="M-15-114V-133H15V-114Z"/>
      <path d="M-23-134 0-149 23-134Z" fill="#d43b2f"/>
      <path stroke="#263945" strokeWidth="3" d="M0-157V-146M-5-114V-134M5-114V-134"/>
      <circle cy="-124" r="22" fill="#f8d181" opacity=".33"/>
      <circle cy="-124" r="10" fill="#fff7b6"/>
    </g>
    <path fill="url(#sea)" d="M0 287H960V540H0Z"/>
    <path fill="#eef5cc" opacity=".6" d="M0 287H960V291H0Z"/>
    <path fill="#214555" d="M881 306 918 282 960 274V310Z"/>
    <path d="M874 307H958M0 296H132" stroke="#f6e8bc" strokeWidth="4"/>
    <g className="ripples" fill={p.foam}>
      {Array.from({length:64},(_,i)=><rect key={i} x={(i*531)%1040-56} y={297+(i*83)%242} width={11+(i*i*3)%78} height={2+i%4} rx="2" opacity={.18+i%4*.11}/>)}
    </g>
    <g fill={p.sun} opacity=".55">
      {Array.from({length:10},(_,i)=><rect key={i} x={170+i%3*14} y={304+i*19} width={66+i%3*13} height={3+i%3} rx="2"/>)}
    </g>
    <g stroke={watch===2?"#f8e4bd":"#153b47"} fill="none" strokeWidth="4.5" strokeLinecap="round" className="gulls">
      <path d="M254 94q15-4 24 9q5-12 23-14M315 59q13-1 18 7q7-9 20-7M344 82q9-1 15 8q4-7 13-8"/>
    </g>
  </>;
});

function Leaf({x,y,s}: {x:number;y:number;s:number}) {
  return <path fill="currentColor" transform={`translate(${x} ${y}) scale(${s})`} d="M0-20 5-10 10-13 8-2 15-8 16-4 22-4 19 2 22 4 10 13 11 16 1 15 1 22H-1V15L-11 16-10 13-22 4-19 2-22-4-16-4-15-8-8-2-10-13-5-10Z"/>;
}
function Car({lane,x,y,scale=1}: {lane:number;x:number;y:number;scale?:number}) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <ellipse cy="0" rx="76" ry="6" fill="#0a2941" opacity=".42"/>
    <path d={lane===0 ? "M-66-30-55-59H24L45-35 68-28 72-9H-69Z" : lane===1 ?
      "M-72-37H-26V-66H14L41-36 70-31 73-9H-72Z" : "M-71-69H38L64-36 70-32 71-9H-72Z"} fill={colours[lane]} stroke="#113242" strokeWidth="3"/>
    <path d={lane===0?"M-50-53H-21V-35H-57ZM-16-53H20L37-35H-16Z":lane===1?"M-19-60H11L33-37H-19Z":"M-62-61H-26V-40H-62ZM-19-61H11V-40H-19ZM17-61H35L52-40H17Z"} fill="#22455b"/>
    <path d="M-71-25H-57V-18H-71Z" fill="#cf3936"/><path d="M69-28H56V-19H69Z" fill="#fff8bb"/>
    <path d="M-73-13H72" stroke="#fbecc8" strokeWidth="6"/>
    {[-44,44].map(cx=><g key={cx}><circle cx={cx} cy="-14" r="15" fill="#0e2d40"/><circle cx={cx} cy="-14" r="8" fill="#fbf1d1"/><circle cx={cx} cy="-14" r="4" fill="#446676"/></g>)}
    <Mark lane={lane} y={-22} scale={.85}/>
  </g>;
}

const Ferry = memo(function Ferry({loaded,hint,departure}:{loaded:Run["loaded"];hint:number;departure:boolean}) {
  return <g className={departure ? "ferry casting" : "ferry"}>
    <path d="M219 431Q300 404 507 422T858 417L827 445 413 454 252 448Z" fill="#103e53" opacity=".42"/>
    <path d="M269 285V236H310V197H442V180H741L790 237H818V313Z" fill="#feefc7" stroke="#193d4c" strokeWidth="4"/>
    <path fill="#23394a" d="M357 194 336 115 403 115 427 194Z"/>
    <path fill="#df493b" d="M352 177 338 128H407L422 177Z"/>
    <g color="#fff3d3"><Leaf x={378} y={151} s={.88}/></g>
    <path fill="#1a4152" d="M423 184 411 149H443L458 184Z"/>
    <g stroke="#183f4d" fill="none" strokeWidth="4">
      <path d="M491 181V92M475 121H508M466 154H520M670 141V55M640 94H702M654 68H686M815 291V216"/>
      <path d="M453 183 491 96 560 185M555 165 670 72 752 139" strokeWidth="2"/>
    </g>
    <g stroke="#193e48" strokeWidth="2">
      <path fill="#fff1d5" d="M670 59 608 45V77L670 91Z"/>
      <path fill="#d9362e" stroke="none" d="M669 60 656 57V87L669 90ZM609 46 622 49V79L609 76Z"/>
      <g color="#d9362e" stroke="none"><Leaf x={639} y={68} s={.59}/></g>
    </g>
    <path fill="#fbf2d6" stroke="#183e50" strokeWidth="4" d="M561 194V155H541V129H769L754 190 784 237H524V194Z"/>
    <path stroke="#e04838" strokeWidth="9" d="M532 129H775"/>
    <path d="M567 143H753L745 166H567Z" fill="#184656"/>
    {Array.from({length:8},(_,i)=><path key={i} d={`M${570+i*23} 143l-3 24`} stroke="#f7ecd0" strokeWidth="5"/>)}
    <path fill="#ffd86c" d="M574 148H589L580 160H574ZM730 148H745L738 161H731Z"/>
    <path fill="none" stroke="#234353" strokeWidth="4" d="M264 238H817M311 195H773"/>
    {Array.from({length:21},(_,i)=><rect key={i} x={326+i*21.25} y="206" width="14" height="16" rx="3" fill={i%4===0?"#ffb84d":"#20516a"}/>)}
    <path fill="#fff3d2" stroke="#10384a" strokeWidth="4" d="M251 367V274L292 238H801L824 309 907 279 861 363 830 408H250Z"/>
    <path fill="#193a4c" d="M239 370H807L909 287Q889 352 842 391L811 431H289Q259 420 239 370Z"/>
    <path fill="#dc4d38" d="M254 400H835L811 431H289Q269 423 254 400Z"/>
    <path d="M271 386H823" stroke="#f6d891" strokeWidth="5"/>
    <path d="M249 272H814" stroke="#254d58" strokeWidth="4"/>
    {Array.from({length:4},(_,i)=><circle key={i} cx={827+15*i} cy={331-10*i} r="4" fill="#fff4d1"/>)}
    <g color="#fff2cc"><Leaf x={847} y={362} s={.58}/></g>
    {colours.map((paint,lane)=>{
      const x=307+lane*165;
      const cars=loaded.filter(c=>c.lane===lane);
      return <g key={lane}>
        <rect x={x} y="276" width="160" height="98" rx="4" fill="#153d4b" stroke={hint===lane?"#fff8bb":"#fcf4d7"} strokeWidth={hint===lane?7:4}/>
        <rect x={x+3} y="279" width="154" height="92" fill={paint} opacity={hint===lane?.25:.05}/>
        <rect x={x+16} y="239" width="128" height="36" rx="6" fill={paint} stroke="#173f4c" strokeWidth="3"/>
        <Mark x={x+80} y={257} lane={lane}/>
        <path d={`M${x+1} 325h158M${x+1} 370h158`} stroke={paint} strokeWidth="3"/>
        {[0,1,2,3].map(i=>{
          const cx=x+41+(i%2)*77,cy=321+Math.floor(i/2)*45;
          return cars[i] ? <g className="boarded" key={cars[i].id}><Car lane={lane} x={cx} y={cy} scale={.47}/></g> :
            <path key={'space'+i} d={`M${cx-30} ${cy-10}h60`} stroke={paint} strokeDasharray="8 6" strokeWidth="3" opacity=".6"/>;
        })}
      </g>;
    })}
    <rect x="257" y="283" width="39" height="86" fill="#1a4051"/>
    <circle cx="277" cy="306" r="14" fill="none" stroke="#fce5ac" strokeWidth="6"/>
    <path stroke="#f04b35" strokeWidth="7" d="M266 296l5 4m13 12 5 4m-23 0 5-4m13-12 5-4"/>
    <path d="M224 429Q289 421 338 431T506 430T691 432T836 420L814 440 343 446 210 440Z" fill="#bbe5dc"/>
    <path fill="none" stroke="#e3f2d6" strokeLinecap="round" strokeWidth="5" d="M196 447H331M360 455H559M636 444H779M720 452H804M592 462H663"/>
  </g>;
});
const Pier = memo(function Pier({departing}:{departing:boolean}) {
  return <g>
    {!departing&&<path d="M160 373 276 352V366L160 390Z" stroke="#2c4347" strokeWidth="4" fill="#f8bf61"/>}
    <path d="M0 368H196V406H0Z" fill="#7d4b38"/>
    <path fill="#e6a963" d="M0 367H197V376H0Z"/>
    {[11,78,145].map(x=><g key={x}>
      <rect x={x} y="381" width="31" height="105" fill="#564038"/>
      <path d={`M${x+7} 388v90`} stroke="#a36e49" strokeWidth="8"/>
      <circle cx={x+16} cy="411" r="20" fill="none" stroke="#133541" strokeWidth="12"/>
      <path d={`M${x+16} 405V380`} stroke="#e4c28a" strokeWidth="4"/>
      <path d={`M${x-6} 484h47m-38 9h52`} stroke="#75c6c5" strokeWidth="4"/>
    </g>)}
    <g transform="translate(894 469)">
      <path fill="#c43530" stroke="#1d424e" strokeWidth="3" d="M-20 0-5-31H5L21 0Z"/>
      <path stroke="#fffbcb" strokeWidth="6" d="M-10-13H10"/>
      <ellipse rx="29" ry="7" fill="#ff7852"/>
      <path stroke="#b7e3dd" strokeWidth="4" d="M-37 6H14M-5 14H29"/>
    </g>
  </g>;
});

export default function Harbour({s, readyLane}:{s:Run; readyLane:number}) {
  const ready = s.phase==="ready";
  const lane = ready?readyLane:s.current?.lane;
  const departing = s.phase==="sailing" || s.phase==="arrived" || (s.phase==="paused" && s.resumePhase==="sailing");
  return <svg className="rush-scene" viewBox="0 0 960 540" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <Background watch={s.watch}/>
    <Ferry loaded={s.loaded} hint={s.watch===0&&lane!==undefined?lane:-1} departure={departing}/>
    <Pier departing={departing}/>
    {lane!==undefined&&<g key={s.current?.id??"demo"} className="waiting">
      <Car lane={lane} x={99} y={366} scale={1.15}/>
      <path fill={colours[lane]} stroke="#133743" strokeWidth="5" d="M72 254a27 27 0 1 1 54 0A27 27 0 0 1 110 279L99 292 88 279A27 27 0 0 1 72 254"/>
      <Mark x={99} y={253} lane={lane} scale={1.35}/>
    </g>}
  </svg>;
}
