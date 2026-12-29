/* Read-only Ethereum JSON-RPC for Monad Testnet. No wallet and no external library. */
(function (root) {
  'use strict';
  const NETWORK = 10143n;
  const RPC_URL = 'https://testnet-rpc.monad.xyz';
  const SCAN = 'https://testnet.monadscan.com/tx/';
  const HASH = /^0x[0-9a-f]{64}$/i;
  const HEX = /^0x(?:0|[1-9a-f][0-9a-f]*)$/i;
  const METHODS = new Set(['eth_chainId','eth_getTransactionReceipt','eth_getBlockByNumber']);
  function invalid() { throw new Error('DATA'); }
  function isHash(s) { return typeof s === 'string' && HASH.test(s); }
  function number(s) {
    if (typeof s !== 'string' || s.length > 66 || !HEX.test(s)) invalid();
    return BigInt(s);
  }
  function equalHash(a,b) {
    return isHash(a) && isHash(b) && a.toLowerCase() === b.toLowerCase();
  }
  // A bare 32-byte hex string could be a private key. Only accept a public explorer URL.
  function parseLink(input) {
    if (typeof input !== 'string' || input.length > 256) return null;
    const match = /^https:\/\/testnet\.(?:monadscan|monadvision)\.com\/tx\/(0x[0-9a-f]{64})\/?$/i.exec(input.trim());
    return match ? match[1].toLowerCase() : null;
  }
  function validateReceipt(hash,r) {
    if (!r || !equalHash(hash, r.transactionHash) || !isHash(r.blockHash)) invalid();
    if (r.status !== '0x0' && r.status !== '0x1') invalid();
    number(r.blockNumber); number(r.transactionIndex); number(r.gasUsed);
  }
  function verdict(r, finalized, inBlock) {
    if (r === null) return {kind:'missing'};
    validateReceipt(r.transactionHash, r);
    const info = {
      height: number(r.blockNumber), gas: number(r.gasUsed),
      tx: r.transactionHash, blockHash:r.blockHash, index:number(r.transactionIndex),
      status:r.status, finalHeight:number(finalized)
    };
    if (info.height > info.finalHeight) return {kind:'waiting', ...info};
    if (inBlock !== true) return {kind:'conflict', ...info};
    return {kind: r.status==='0x1'?'success':'failure', ...info};
  }
  async function query(tx, call) {
    if (!isHash(tx)) invalid();
    const chain = number(await call('eth_chainId', []));
    if (chain !== NETWORK) throw new Error('CHAIN');
    const r = await call('eth_getTransactionReceipt', [tx]);
    if (r===null) return {kind:'missing', tx};
    validateReceipt(tx,r);
    // Read the finalized head first, then cross-check inclusion on the canonical block.
    const head = await call('eth_getBlockByNumber',['finalized',false]);
    if (!head || !isHash(head.hash)) invalid();
    const height=number(head.number);
    if (number(r.blockNumber)>height) return verdict(r, head.number, false);
    const block = number(r.blockNumber)===height
      ? head : await call('eth_getBlockByNumber',[r.blockNumber,false]);
    if (!block || !isHash(block.hash) || !Array.isArray(block.transactions)) invalid();
    const index=number(r.transactionIndex);
    const matches = number(block.number)===number(r.blockNumber)
      && equalHash(block.hash,r.blockHash)
      && index < BigInt(block.transactions.length)
      && equalHash(block.transactions[Number(index)], tx);
    return verdict(r,head.number,matches);
  }
  function transport(signal,fetcher=fetch) {
    let id = 0;
    return async (method,params) => {
      if (!METHODS.has(method)) throw new Error('METHOD');
      const requestId=++id;
      const reply=await fetcher(RPC_URL, {
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        referrerPolicy:'no-referrer', signal,
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({jsonrpc:'2.0',id:requestId,method,params})
      });
      if (!reply.ok) throw new Error(reply.status===429?'LIMIT':'HTTP');
      const payload=await reply.json();
      if (!payload || payload.jsonrpc!=='2.0' || payload.id!==requestId
        || payload.error || !Object.prototype.hasOwnProperty.call(payload,'result')) {
        throw new Error('RPC');
      }
      return payload.result;
    };
  }
  const api = {NETWORK, RPC_URL, SCAN, parseLink, number, verdict, query, transport};
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else root.Receipt=api;
})(globalThis);
