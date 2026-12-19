// Common materials for the projections of the same stretch of highway.
// The route still turns to autumn at Pleasant Bay in a daytime print.
const coast={
  // forest, grass, Atlantic, shallows, rock, surf, left lane, right lane
  day: {
    postcard:['#34645a','#93b45d','#155d7a','#3caaa6','#a25f45','#f9f2d4','#394d55','#546570'],
    paper:   ['#4c7961','#b7c46d','#275676','#53b6b0','#c57d51','#fff8db','#455a65','#536d77'],
    pixel:   ['#11585d','#61c764','#20379f','#1087c7','#bc534e','#a4fffc','#302d50','#4a4a77']
  },
  dusk:{
    postcard:['#674354','#c47a51','#543959','#d4796e','#814949','#ffe0a0','#493c51','#685066'],
    paper:   ['#7c4c63','#d38c57','#564069','#c37382','#99525c','#ffdfb4','#543b52','#715168'],
    pixel:   ['#4b236c','#e6605e','#2f1d6a','#bc4e9b','#8c304c','#ffca87','#27193f','#58316f']
  },
  night:{
    postcard:['#123647','#245967','#09283f','#186378','#263756','#a7d9d7','#13253b','#293a56'],
    paper:   ['#20335a','#347176','#11294a','#346786','#363567','#bae0de','#1c2744','#354362'],
    pixel:   ['#201a53','#393e86','#13103b','#433d9e','#342056','#8dc8fa','#101032','#232455']
  }
};

export function trailColours({style,time,weather},leg){
  const [forest,grass,ocean,shallow,clay,foam,passing,playing]=coast[time][style];
  const snow=weather==='snow',night=time==='night',dusk=time==='dusk';
  const frost=night?'#98b8d7':dusk?'#f0cabb':'#e9fafb';
  const field=leg>1&&!night&&!dusk?['#dda340','#d06b36'][leg-2]:grass;
  return {
    forest,meadow:snow?frost:field,ocean,shallow,clay,foam,passing,playing,
    snow,night,dusk,frost,lit:night||dusk,stars:weather==='stars',
    pixel:style==='pixel',paper:style==='paper',
    shoulder:snow?'#abc4d8':night?'#506683':dusk?'#c08070':'#deba81'
  };
}

// Tiny flakes above the road. The seed stays fixed so paused games and
// reduced-motion previews never drift when a panel opens or the view resizes.
export function flurries(c,w,h,elapsed,pixel){
  const count=Math.min(150,Math.ceil(w*h/5400));
  c.fillStyle='#fffef4cc';
  for(let i=0;i<count;i++){
    const x=w*((i*.618034+elapsed*.032)%1);
    const y=h*((i*.32561+elapsed*(.07+.013*(i%5)))%1);
    const d=pixel?3.5:1.5+i%3;
    c.fillRect(x,y,d,d);
  }
}
