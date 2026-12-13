// Supabase Realtime protocol 1.0. Only revision signals travel over the socket.
export function createRealtime({url,key,user,token,onChange,onState=()=>{},Socket=globalThis.WebSocket}){
 let s=null,timer=null,retry=null,deadline=null,ref=0,attempt=0,stopped=true,connecting=false,join=null,ping=null,last=null,ready=false;
 const topic='realtime:love-sync-'+user;
 const state=v=>{ready=v;onState(v)};
 function send(event,payload={},t=topic){const id=String(++ref);if(s?.readyState===1)s.send(JSON.stringify({topic:t,event,payload,ref:id,join_ref:t==='phoenix'?null:join}));return id}
 function disconnect(){const old=s;s=null;clearInterval(timer);clearTimeout(deadline);ping=null;state(false);try{old?.close()}catch{}}
 function later(){if(stopped||retry)return;retry=setTimeout(()=>{retry=null;connect()},Math.min(30000,1000*2**Math.min(attempt++,5)))}
 function fail(){disconnect();later()}
 async function connect(){
 if(stopped||s||connecting||!Socket)return;connecting=true;
 try{last=await token();if(stopped)return;const u=new URL(url.replace(/^https:/,'wss:').replace(/\/$/,'')+'/realtime/v1/websocket');u.searchParams.set('apikey',key);u.searchParams.set('vsn','1.0.0');const ws=new Socket(u.href);s=ws;deadline=setTimeout(()=>{if(s===ws)fail()},12000);
 ws.onopen=()=>{if(s!==ws)return;join=String(ref+1);send('phx_join',{config:{broadcast:{ack:false,self:false},presence:{enabled:false},postgres_changes:[{event:'UPDATE',schema:'public',table:'love_sync',filter:'user_id=eq.'+user}],private:false},access_token:last});timer=setInterval(async()=>{if(s!==ws)return;if(ping){fail();return}ping=send('heartbeat',{},'phoenix');try{const next=await token();if(s===ws&&next!==last){last=next;send('access_token',{access_token:next})}}catch{if(s===ws)fail()}},20000)};
 ws.onmessage=e=>{if(s!==ws)return;let m;try{m=JSON.parse(e.data)}catch{return}if(m.event==='phx_reply'&&m.ref===ping){ping=null;return}if(m.topic!==topic)return;if(m.event==='phx_reply'&&m.ref===join){if(m.payload?.status==='ok'&&m.payload?.response?.postgres_changes?.length){clearTimeout(deadline);attempt=0;state(true);onChange()}else fail()}else if(m.event==='postgres_changes'&&ready)onChange();else if(m.event==='phx_error'||m.event==='phx_close'||(m.event==='system'&&m.payload?.status==='error'))fail()};
 ws.onerror=ws.onclose=()=>{if(s===ws)fail()};
 }catch{later()}finally{connecting=false}
 }
 return {start(){stopped=false;connect()},stop(){stopped=true;clearTimeout(retry);retry=null;disconnect()},get connected(){return ready}};
}
