import{weldEval,coverEval,pumpdown,MATERIALS,molC}from'/home/user/vcs-snapshot/web/js/rules.js';import{execFileSync}from'child_process';
const m=MATERIALS.sus304,one=(Q,cfg,t)=>weldEval({nodes:[0],Q},cfg,t,m).max;
console.log('S(304)=',Math.min(205/1.5,520/3.5).toFixed(1));
console.log('full, pure membrane N/t=S, t10: util',one([1366.7,0,0,0],{type:'full',eff:1},10).toFixed(3),'(ASME general membrane limit S -> 1.0)');
console.log('full, bending 6M/t2=1.5S: util',one([0,0,0,205*100/6],{type:'full',eff:1},10).toFixed(3));
console.log('fillet2 leg5, pure N=1000: util',one([1000,0,0,0],{type:'fillet2',leg:5,eff:1},10).toFixed(3),'UW-18(d) 0.55*S*2*leg:',(1000/(.55*136.7*10)).toFixed(3),'AISC E308L 0.3*550 on throat:',(1000/(165*7.07)).toFixed(3));
console.log('fillet1 leg5, M=500 only: util',one([0,0,0,500],{type:'fillet1',leg:5,eff:1},10).toFixed(3),'elastic 6M/a^2 with same allowable:',(6*500/3.535**2/(.55*1.5*136.7)).toFixed(3));
console.log('fillet1 leg5, N=300 at plate centre t10: util',one([300,0,0,0],{type:'fillet1',leg:5,eff:1},10).toFixed(3),'with eccentric M=N*(t/2+leg/3) elastic:',((300/3.535+6*300*(5+1.67)/3.535**2)/(.55*1.5*136.7)).toFixed(3));
console.log('fillet2 leg5, M=1000 t10: util',one([0,0,0,1000],{type:'fillet2',leg:5,eff:1},10).toFixed(3),'couple M/(t+leg*2/3)/leg vs .55S:',(1000/(10+3.33)/5/(.55*136.7)).toFixed(3));
const A=[[1,.0444],[1.2,.0616],[1.4,.077],[1.6,.0906],[1.8,.1017],[2,.111],[3,.1335],[4,.14],[5,.1417],[50,.1421]],B=[.2874,.3762,.453,.5172,.5688,.6102,.7134,.741,.7476,.75];
// independent: Navier/Levy series for SS plate, nu=.3
const ser=k=>{let w=0,mx=0,my=0;const D=1/(12*(1-.09));for(let i=1;i<200;i+=2)for(let j=1;j<200;j+=2){const s=(((i-1)/2+(j-1)/2)%2?-1:1),q=16/(Math.PI**6*i*j*((i/k)**2+j*j)**2)*s;w+=q/D;mx+=q*Math.PI**2*((i/k)**2+.3*j*j);my+=q*Math.PI**2*(j*j+.3*(i/k)**2)}return[w,6*Math.max(mx,my)]};
console.log('rect plate k: alpha app/Roark/series, beta app/Roark/series');A.forEach(([k,a],i)=>{const e=coverEval({round:false,a:k*1000,b:1000},{type:'blank',t:10},.1,{E:200000,nu:.3,Sy:205}),n=.1*1000**4/(200000*1000),s=ser(k);console.log(k,(e.d/n).toFixed(4),a,s[0].toFixed(4),`(${((e.d/n/a-1)*100).toFixed(0)}%)`,(e.s/(.1*1e6/100)).toFixed(4),B[i],s[1].toFixed(4))});
const nu=.17,u=coverEval({round:true,d:200},{type:'window',t:10,gm:'quartz'},.101325,m),D=72000*1000/12/(1-nu*nu);console.log('round window 200x10:',u.s,u.d,'theory',3*(3+nu)/8*.101325*100**2/100,(5+nu)/(1+nu)*.101325*1e8/64/D);
console.log('molecular C d100 L500:',molC(100,500).toFixed(1),'exact Clausing: 11.6*A*W(L/r=10, W=.1910)=',(11.6*78.54*.1910).toFixed(1),'; d100 L100 W(2)=.5136:',molC(100,100).toFixed(0),(11.6*78.54*.5136).toFixed(0),'; d100 L10 W(.2)=.9092:',molC(100,10).toFixed(0),(11.6*78.54*.9092).toFixed(0));
const cs=[{V:200,A:2.5,S1:36,ult1:1,hv:true,S2:300,ult2:1e-6,sw:10,dPort:100,lPort:60,legs:[{d:40,L:1000}],leak:1e-5,q:2e-5,target:1e-3},{V:200,A:2.5,S1:100,ult1:1,hv:false,dPort:40,lPort:60,legs:[{d:40,L:2000}],leak:1e-5,q:2e-5,target:5}];
for(const c of cs){const r=pumpdown(c,c);console.log(JSON.stringify({t:r.tTarget,sw:r.tSwitch,Pend:r.Pend}));console.log(execFileSync('python3',['ode.py',JSON.stringify(c)]).toString().trim())}
