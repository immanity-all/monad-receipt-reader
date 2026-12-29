'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../reader.js');
const [good,bad] = require('../samples.js');

const hash = good.transactionHash;
function rpc(sample = good, override = {}) {
  const tx = sample || good;
  const index = Number(tx.transactionIndex) || 0;
  const txs = Array(index + 1).fill('0x'+'0'.repeat(64));
  txs[index] = tx.transactionHash;
  const block = {number:tx.blockNumber, hash:tx.blockHash, transactions:txs};
  return async (method,params) => {
    if (method === 'eth_chainId') return override.chain ?? '0x279f';
    if (method === 'eth_getTransactionReceipt') return sample;
    if (method === 'eth_getBlockByNumber') {
      if (params[0]==='finalized') return override.head ?? {hash:tx.blockHash, number:tx.finalizedAtRead};
      return {...block,...override.block};
    }
    throw Error('Unexpected method');
  };
}
test('both supported explorer domains',()=>{
  assert.equal(R.parseLink(R.SCAN+hash),hash);
  assert.equal(R.parseLink('https://testnet.monadvision.com/tx/'+hash+'/'),hash);
});
test('reject raw hex, private-looking strings, untrusted domains, mainnet and extra query',()=>{
  for (const link of [hash, hash.slice(2), 'https://monadscan.com/tx/'+hash,
    'http://testnet.monadscan.com/tx/'+hash,'https://testnet.monadscan.com.bad.xyz/tx/'+hash,
    R.SCAN+hash+'?code=abc',R.SCAN+hash.slice(1),R.SCAN+hash+'1', 'javascript:alert(1)', '', null])
    assert.equal(R.parseLink(link),null);
});
test('success sample is finalized', async () => {
  const result=await R.query(hash,rpc());
  assert.equal(result.kind,'success');assert.equal(result.gas,648831n);
});
test('executed but failed', async () => assert.equal((await R.query(bad.transactionHash,rpc(bad))).kind,'failure'));
test('no receipt is not failure', async () => assert.equal((await R.query(hash,rpc(null))).kind,'missing'));
test('earlier finalized block makes result provisional', async () => {
  for(const s of [good,bad])assert.equal((await R.query(s.transactionHash,rpc(s,{head:{number:'0x5',hash:s.blockHash}}))).kind,'waiting');
});
test('finalized height exactly equal to receipt block',async()=>{
  const head={number:good.blockNumber,hash:good.blockHash,transactions:[bad.transactionHash,hash]};
  assert.equal((await R.query(hash,rpc(good,{head}))).kind,'success');
});
test('wrong network stops immediately',async()=>{
  let n=0; await assert.rejects(()=>R.query(hash,async()=>{n++;return '0x8f'}),/CHAIN/);
  assert.equal(n,1);
});
test('block does not contain matching transaction',async()=>{
  for(const block of [{hash:bad.blockHash},{number:'0x1'},{transactions:[hash,bad.transactionHash]},{transactions:[]}]){
    assert.equal((await R.query(hash,rpc(good,{block}))).kind,'conflict');
  }
});
test('malformed receipt is never treated as success', async()=>{
  for (const fields of [{transactionHash:bad.transactionHash},{status:'0x2'},{blockHash:null},{blockNumber:'0x01'},{transactionIndex:'0xZ'},{gasUsed:undefined}])
    await assert.rejects(()=>R.query(hash,rpc({...good,...fields})),/DATA/);
});
test('safe handling of large numbers',()=>assert.equal(R.number('0x20000000000001'),9007199254740993n));
test('transport restricts destination, methods and credentials',async()=>{
  let n=0;
  const t=R.transport(undefined,async(url,options)=>{
    n++;assert.equal(url,R.RPC_URL);assert.equal(options.credentials,'omit');assert.equal(options.redirect,'error');
    const body=JSON.parse(options.body);
    return {ok:true,json:async()=>({jsonrpc:'2.0',id:body.id,result:'0x279f'})};
  });
  await assert.rejects(()=>t('notAllowed',[]),/METHOD/);
  assert.equal(await t('eth_chainId',[]),'0x279f');assert.equal(n,1);
});
test('HTTP error, rate limit and invalid RPC responses',async()=>{
  for(const [res,code] of [[{ok:false,status:429},/LIMIT/],[{ok:false,status:500},/HTTP/],
    [{ok:true,json:async()=>({id:9,jsonrpc:'2.0',result:null})},/RPC/],
    [{ok:true,json:async()=>({id:1,jsonrpc:'2.0',error:{code:-1}})},/RPC/]]) {
    await assert.rejects(()=>R.transport(undefined,async()=>res)('eth_chainId',[]),code);
  }
});
