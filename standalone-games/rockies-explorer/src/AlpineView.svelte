<script lang="ts">
  let {width,height,distance,elapsed,reduced}:{width:number;height:number;distance:number;elapsed:number;reduced:boolean}=$props();
  const scroll=$derived(reduced?0:distance);
  const ice=$derived(Math.max(0,Math.min(1,(elapsed-13)/4,(35-elapsed)/4)));
  const dusk=$derived(Math.max(0,Math.min(1,(elapsed-30)/8)));
  const base=$derived(height-520);
</script>

<defs>
 <linearGradient id="sky" x2="0" y2="1">
  <stop stop-color="#3475aa"/><stop offset=".75" stop-color="#bee3da"/><stop offset="1" stop-color="#ffebbd"/>
 </linearGradient>
 <linearGradient id="glacier" x2="0" y2="1">
  <stop stop-color="#295f94"/><stop offset=".67" stop-color="#d3f7fa"/><stop offset="1" stop-color="#b7d8dc"/>
 </linearGradient>
 <linearGradient id="twilight" x2="0" y2="1">
  <stop stop-color="#413972"/><stop offset=".44" stop-color="#b96e8e"/><stop offset=".75" stop-color="#ffc681"/>
 </linearGradient>
 <linearGradient id="lake" x2="0" y2="1">
  <stop stop-color="#6bcfbf"/><stop offset="1" stop-color="#197588"/>
 </linearGradient>
 <linearGradient id="trail" x2="0" y2="1">
  <stop stop-color="#da9c65"/><stop offset="1" stop-color="#9a5939"/>
 </linearGradient>
 <path id="bird" d="M-20-3q12-2 20 7Q7-5 19-4" stroke="#1e405a" stroke-width="4" fill="none" stroke-linecap="round"/>
 <g id="pine"><path d="M0 0v-27" stroke="#284e49" stroke-width="4"/><path d="M-19-9l9-15h-5l11-17h-5l9-23 10 23H5l10 17h-5L20-9Z"/><path d="M0-64v55h20L10-24h5L5-41h5Z" fill="#0e334b" opacity=".35"/></g>
 <g id="lodge">
  <rect x="-60" y="-43" width="116" height="40" fill="#8b4535"/>
  <path d="M-67-42l16-32H42l22 32Z" fill="#242f42"/>
  <path d="M-26-3v-44l23-26 24 26V-3" fill="#af5736"/><path d="M-27-44l24-29 26 29" stroke="#fff4d3" stroke-width="4" fill="none"/>
  <path d="M-8-3v-23H4v23Z" fill="#514341"/><path d="M-51-31h14v16h-14Zm80 0h15v16H29Zm-37-19h11v11H-8Z" fill="#ffe79a"/>
  <path d="M-47-76v-11h10v11Z" fill="#594136"/><path d="M-44-93q-8-5-4-10t-5-15" stroke-width="5" stroke="#fff" opacity=".6" fill="none"/>
 </g>
 <g id="ridge">
  <path d="M-40 300L74 143l28 12L184 56l42 61 43-23 50 67 55-31 61 72 79-105 60 51 68-103 80 118 30-26 54 53 58-44 80 154Z" fill="#527697"/>
  <path d="M-40 300L74 143l-26 87 77-55L184 56l-9 174 55-62 39-74-2 104 52-37-31 76 69-37 17-70 90 170ZM435 202l79-105-41 129 101-78-25 68 93-171-19 169 52 86H413ZM704 204l48-67-4 71 58-18-18 48 76-92-8 154H705Z" fill="#375579"/>
  <path d="M39 191l35-48 28 12L184 56l42 61 43-23 50 67-32-21 5 24-27-30-9 28-18-11-8 52-47-85-30 46-3-24-25 43-18-11-24 8-8-12ZM460 171l54-74 60 51 68-103 80 118-37-20 12 20-26-10-28-54-5 56-14-32-40 83 5-31-22 22-3-36-33-15-6 15-9-15-19 17 4-27Z" fill="#fff7dd"/>
  <path d="M102 155L184 56l-34 84-25 43-18-11ZM226 117l43-23-13 68-18-11-8 52ZM574 148l68-103-18 78-40 83 5-31-22 22-3-36Z" fill="#c4dce5"/>
  <path d="M75 244l75-64-32 52 52-38M390 204l24 48m206-75l-46 85m106-69l28 34" stroke="#aac3cf" opacity=".52" stroke-width="4" fill="none"/>
 </g>
</defs>
<rect width={width} height={height} fill="url(#sky)"/>
<rect width={width} height={height} fill="url(#glacier)" opacity={ice}/>
<rect width={width} height={height} fill="url(#twilight)" opacity={dusk}/>
{#if dusk>0}
 <g fill="#fff7cc" opacity={dusk}>{#each Array(29) as _,i}<circle cx={(i*83+83)%width} cy={(i*i*29+48)%(height*.38)} r={i%3===1?1.9:1.1}/>{/each}</g>
{/if}
<g transform={`translate(${width*(.69-.16*dusk)} ${height*.245+75*dusk})`}>
 <circle r="69" fill="#ffebad" opacity=".15"/><circle r="55" fill="#ffebad" opacity=".3"/><circle r="44" fill="#ffe49a"/>
</g>
<g transform={`translate(${-(scroll*.018)%650} ${height*.23})`} fill="#fff9e8" opacity=".75">
 {#each [32,682,1332,1982] as x}
  <path transform={`translate(${x} 0)`} d="M0 7Q8-8 42-6q20-37 60-7 42-6 64 20Z"/>
  <path transform={`translate(${x+379} -24) scale(.6)`} d="M0 7Q8-8 42-6q20-37 60-7 42-6 64 20Z"/>
 {/each}
</g>
{#if height>650}
 <g transform={`translate(${width*.3+22*Math.cos(scroll*.0009)} ${height*.38})`}>
  <use href="#bird"/><use href="#bird" transform="translate(-42 25) scale(.8)"/><use href="#bird" transform="translate(17 41) scale(.75)"/>
 </g>
 <g transform={`translate(${-(scroll*.011)%660} ${height-418})`} opacity=".48">
  {#each [0,660,1320,1980] as x}
   <path transform={`translate(${x} 0)`} d="M-20 165L44-26l60 37 70-106 20 10 119-114 62 113 65-25 113 129 45-39 70 182Z" fill="#55869f"/>
   <path transform={`translate(${x} 0)`} d="M194-85l119-114 62 113-35-24 2 35-38-49-16 54-12-31-34 67 6-53Z" fill="#e9f6ef"/>
  {/each}
 </g>
{/if}
<g transform={`translate(0 ${base})`}>
 <g transform={`translate(${-(scroll*.022)%540} -11)`} opacity=".42" fill="#6192ab">
  {#each [0,540,1080,1620,2160] as x}
   <path transform={`translate(${x} 0)`} d="M-50 285L43 128l35 22 35-51 52 73 51-84 20 17 19-26 63 89 65-79 30 35 29-27 188 188Z"/>
  {/each}
 </g>
 <g transform={`translate(${-(scroll*.055)%904} 0)`}>
  {#each [0,904,1808] as x}<use href="#ridge" x={x}/>{/each}
 </g>
 <path d="M0 259q105-55 254-12t283 13 242-15 338 2 310-4 350 8v108H0Z" fill="#246367"/>
 <path d="M0 289q118-48 370-3t320-12 355 8 338-10 398 30v51H0Z" fill="#1c4d57"/>
 <path d="M0 303h1710v89H0Z" fill="url(#lake)"/>
 <g opacity=".29" fill="#134f63" transform={`translate(${-(scroll*.055)%904} 0)`}>{#each [0,904,1808] as x}
   <path transform={`translate(${x} 0)`} d="M20 303l74 22 22-7 65 36 48-23 40 8 53-36ZM420 303l97 33 47-9 75 29 98-53Z"/>
 {/each}</g>
 <g stroke="#cbf3df" opacity=".5" stroke-width="3" stroke-linecap="round" transform={`translate(${-(scroll*.11)%200} 0)`}>
  {#each Array(10) as _,i}<path d={`M${i*200} 315h22m20 26h8m40-13h51m6 22h34`}/>{/each}
 </g>
 <path d="M0 259L87 180l93 59 68-17 116 45 120 21-133 30-190-5-161 19ZM972 306l161-72 77-98 112 127 180-58 140 67v63Z" opacity={ice} fill="#d0f5fb"/>
 <rect y={-base} width={width} height={base+375} opacity={dusk*.12} fill="#933770"/>
 <g transform={`translate(${-(scroll*.19)%870} 0)`}>
  {#each [0,870,1740] as x}
   <g transform={`translate(${x} 0)`}>
    <path d="M-40 366q85-54 159-22t226-2l96-7 200 7 136-31 113 55v15H-40Z" fill="#2d7858"/>
    <use href="#lodge" transform="translate(420 345) scale(.67)"/>
    {#each [8,36,70,107,280,305,314,365,484,527,586,724,756,800,823,860] as px,i}
      <use href="#pine" transform={`translate(${px} ${349+8*Math.sin(i)}) scale(${.61+(i%4)*.17})`} fill={i%2?'#1d5851':'#1a5044'}/>
    {/each}
   </g>
  {/each}
 </g>
 <path d="M0 351q175 15 280 3t290 0 276-2 330-3 452 7v30H0Z" fill="#486a43"/>
 <path d="M0 374h1680v146H0Z" fill="url(#trail)"/>
 <path d="M0 374h1680" stroke="#ffdf91" stroke-width="10"/>
 <path d="M0 434q120-20 330 1t400 4 330 0 541-4" fill="none" stroke="#a96943" stroke-width="5" opacity=".5"/>
 <g opacity=".6" transform={`translate(${-scroll%174} 0)`}>
  {#each Array(11) as _,i}<path d={`M${i*174} 401h16m31 31h9m11 28h37m24-59h7`} stroke="#ffe0a0" stroke-width="4" stroke-linecap="round"/>{/each}
 </g>
</g>
