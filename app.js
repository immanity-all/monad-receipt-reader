'use strict';
const $=id=>document.getElementById(id);
const icons={
  ok:'M5 12l4.5 4.5L19.5 6.5',
  fail:'M6 6l12 12M18 6 6 18',
  wait:'M12 6v6l4 2M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0',
  info:'M12 11v6M12 7h.01M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0'
};
const messages={
 success:['','ok','执行成功','已核对交易位置，区块已最终确认。','要确认奖励是否发放，还需核对业务合约中的发奖记录和接收人。这张回执只说明调用成功。'],
 failure:['fail','fail','执行失败','区块已最终确认，交易执行未通过。','先让队友查看错误原因。有交易编号不代表操作成功，请勿盲目重复提交。'],
 missing:['pending','info','暂未查到回执','节点返回了空结果，目前无法判断成败。','先核对是不是同一条测试网、链接是否正确。稍后再查一次，暂时不要重复提交。'],
 waiting:['pending','wait','等待最终确认','已经有执行结果，但所在区块尚未最终确认。','等几秒再查。区块最终确认前，看到的交易结果仍可能改变。'],
 conflict:['pending','info','记录需要复核','区块信息与回执中的位置或编号不一致。','暂不判断成功或失败。请稍后再查，并与测试网区块浏览器交叉核对。'],
 error:['pending','info','这次没有查完','本次查询中断，交易的执行结果仍然未知。','检查网络后再试，或者先切回样本练习。查询错误不能当作交易失败。'],
 ready:['info','info','等待查询','在输入框里粘贴完整的测试网交易链接。','没有自己的记录也可以查。点击「填入成功样本」或「填入失败样本」，再点「查询测试网」。'],
 loading:['info','wait','正在查证','正在向 Monad 测试网请求交易回执。','核对网络编号、回执、已确认区块高度和交易在区块中的位置。']
};
const failures={
 CHAIN:'节点返回的网络编号不符，已停止查询。',RPC:'节点未提供可用的查询结果。',HTTP:'节点暂时无法访问。',
 DATA:'节点数据不完整或与查询编号不匹配。',LIMIT:'公共节点有点忙，请稍后再试。'
};
const zh=n=>n.toLocaleString('zh-CN');
const short=value=>value.slice(0,8)+'…'+value.slice(-6);
let selected=0, active=null, resultCopy='',promptCopy='',renderId=0;
function cancel(){
 if(active) active.abort();
 active=null;
 $('check').disabled=false;$('check').textContent='查询测试网';
}
function line(label,value){
 const row=document.createElement('div');row.className='fact';
 const l=document.createElement('span'),r=document.createElement('strong');
 l.textContent=label;r.textContent=value;row.append(l,r);$('facts').append(row);
}
function show(result, source, ref) {
 renderId++;
 const [tone,icon,title,description,advice]=messages[result.kind];
 const {kind,tx,status}=result;
 $('origin').textContent=source;$('ref').textContent=ref;
 $('result').className='status '+tone;
 $('stamp').innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4"><path d="'+icons[icon]+'"/></svg>';
 $('verdict').textContent=title;$('sub').textContent=result.note||description;
 $('facts').replaceChildren();$('raw').open=false;$('raw').hidden=true;
 $('rawText').textContent='';$('feedback').textContent='';$('manual').hidden=true;$('manual').value='';
 const canShare=!['loading','ready','error'].includes(kind);
 $('copy').hidden=$('prompt').hidden=!canShare;
 $('explore').hidden=!tx;$('explore').removeAttribute('href');
 if(tx) $('explore').href=Receipt.SCAN+tx;
 if(status){
   line('执行状态',status+' · '+(status==='0x1'?'成功':'失败')+(kind==='waiting'||kind==='conflict'?'（暂定）':''));
   line('交易所在区块',zh(result.height));
   line('已最终确认到',zh(result.finalHeight));
   if(tx) {
    $('raw').hidden=false;
    const proof=(kind==='conflict'?'未能匹配':kind==='waiting'?'还未核对':'已匹配');
    $('rawText').textContent=[
     '交易编号  '+tx, '区块编号  '+result.blockHash,'区块内位置（从 0 起算）  '+result.index,
     '区块与位置  '+proof,'消耗的计算资源（Gas）  '+zh(result.gas),
     '执行码  '+status,'来源  testnet-rpc.monad.xyz',
     ...(result.blockTime?['交易时间  '+new Date(Number(result.blockTime)*1000).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+'（北京时间）']:[])
    ].join('\n');
   }
 } else {
   line('查询网络','Monad Testnet · 10143');
   line('节点回执',kind==='missing'?'null · 暂无记录':kind==='ready'?'等待输入':kind==='loading'?'查询中…':'未能核对');
   if(tx) line('交易编号',short(tx));
 }
 $('nextTitle').textContent=kind==='ready'?'第一次使用':kind==='loading'?'正在做什么':'下一步';
 $('advice').textContent=advice;
 const conclusion='Monad 测试网 · '+source+'｜'+title+'。'+description;
 resultCopy=conclusion+'\n'+advice+(tx?'\n公开记录 '+Receipt.SCAN+tx:'');
 promptCopy='请给第一次参加黑客松的人写两句口头解释。只使用下列事实，不补造失败原因、收款、发货或发奖结果。先讲能确认的事实，再讲还要核对什么。\n'+conclusion+(status?'\n回执状态 '+status:'')+'\n核对建议 '+advice;
}
function selectCase(n) {
 cancel();selected=n;
 for(const b of document.querySelectorAll('[data-case]')) b.setAttribute('aria-pressed',String(Number(b.dataset.case)===n));
 const label='NO. 0'+(n+1);
 if(n<2){
   const s=snapshots[n];
   show({...Receipt.verdict(s,s.finalizedAtRead,s.isInBlock),blockTime:s.blockTime},'真实快照 · 2026.12.29 采集',label);
 } else if(n===2) show(Receipt.verdict(null),'模拟练习 · 非实时记录',label);
 else show({kind:'waiting',height:2103n,finalHeight:2101n,status:'0x1'},'模拟练习 · 非实时记录',label);
}
function switchMode(online) {
 cancel();
 $('samples').hidden=online;$('live').hidden=!online;
 $('offline').setAttribute('aria-pressed',String(!online));$('online').setAttribute('aria-pressed',String(online));
 $('formError').textContent='';$('link').removeAttribute('aria-invalid');
 if(online) show({kind:'ready'},'测试网查询','LIVE');
 else selectCase(selected);
}
function resetLookup(){
 cancel();$('formError').textContent='';$('link').removeAttribute('aria-invalid');
 show({kind:'ready'},'测试网查询','LIVE');
}
$('offline').onclick=()=>switchMode(false);$('online').onclick=()=>switchMode(true);
document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>selectCase(Number(b.dataset.case)));
document.querySelectorAll('[data-fill]').forEach(b=>b.onclick=()=>{
 $('link').value=Receipt.SCAN+snapshots[Number(b.dataset.fill)].transactionHash;resetLookup();
});
$('link').addEventListener('input',resetLookup);
$('lookup').onsubmit=async e=>{
 e.preventDefault();resetLookup();
 const tx=Receipt.parseLink($('link').value);
 if(!tx){
   $('formError').textContent='请使用完整的测试网 /tx/ 交易链接，不接受单独的编号、地址或其他内容。未发送请求。';
   $('link').setAttribute('aria-invalid','true');$('link').value='';$('link').focus();return;
 }
 const request=new AbortController();active=request;
 const timer=setTimeout(()=>request.abort(),20000);
 $('check').disabled=true;$('check').textContent='查询中…';show({kind:'loading'},'测试网查询','LIVE');
 try {
   const result=await Receipt.query(tx, Receipt.transport(request.signal));
   if(active===request) show(result,'在线核对 · '+new Date().toLocaleTimeString('zh-CN',{hour12:false}),'LIVE');
 } catch(err) {
   if(active===request) show({kind:'error',tx,note:failures[err.message] || (request.signal.aborted?'查询超时，暂时没有结论。':'网络未连通或浏览器限制了请求。')},'在线查询未完成','LIVE');
 } finally {
   clearTimeout(timer);if(active===request) cancel();
 }
};
async function copy(value, text) {
 const current=renderId;
 try {
   await navigator.clipboard.writeText(value);
   if(current!==renderId)return;
   $('manual').hidden=true;$('feedback').textContent=text;
 } catch {
   if(current!==renderId)return;
   $('manual').hidden=false;$('manual').value=value;$('manual').select();
   $('feedback').textContent='浏览器未允许自动复制。已选中内容，请手动复制。';
 }
}
$('copy').onclick=()=>copy(resultCopy,'已复制中文结论。若有公开记录链接，也会一并复制。');
$('prompt').onclick=()=>copy(promptCopy,'已复制。粘贴给常用 AI 即可，不含交易编号或地址。');
selectCase(0);
