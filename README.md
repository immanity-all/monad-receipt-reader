# 回执翻译机 · Monad Receipt Reader

**交易有了编号，就代表成功了吗？** 在 Monad 测试网用两笔公开交易试一试。这个中文工具把机器回执变成一句结论、一组可以复查的证据和下一步建议。

[打开在线演示](https://immanity-all.github.io/monad-receipt-reader/) · [查看判断逻辑](reader.js) · [查看自动化测试](test/reader.test.js)

![真实成功样本和四种可切换状态的中文界面](preview.png)

## 30 秒体验

1. 点「操作没成功」，看到已经写入区块的交易也可能执行失败。
2. 点「暂时查不到」，看为什么空回执不能算失败。
3. 切到「在线查询」，点「填入成功样本」再点「查询测试网」。展开「查看核对依据」，对照区块浏览器。网络不可用时可以退回样本练习。
4. 点击「复制 AI 提问稿」，手动粘贴给常用的 AI，请它把已有结论讲给新人。提问稿不带交易编号或地址。

## 设计取舍

新手往往把「拿到交易编号」「执行成功」「业务已经完成」当成同一件事。这里把它们拆开。程序只读一条测试网的数据，**不接钱包，不发交易，不断言到账、发奖或履约**。状态由固定规则判断，无需模型或 API 密钥。AI 提问稿是可选的表达练习，网页没有内置大模型。

| 观察到的证据 | 页面如何处理 |
| --- | --- |
| 未得到回执，节点明确返回 `null` | 暂未查到，不推测失败或正在排队 |
| 交易所在区块高于当前 `finalized` 高度 | 仅显示暂定状态 |
| 已确认区块的哈希或交易位置对不上 | 需要复核 |
| 核对通过，`status` 等于 `0x1` 或 `0x0` | 分别显示顶层调用成功或失败 |
| 网络错误、超时、编号不一致、响应格式异常 | 中断查询，保留未知状态 |

## 可以复查的证据

- 2026-12-29 核对的两条 Monad Testnet 公开快照。区块 [92,327,591 的成功记录](https://testnet.monadscan.com/tx/0x3d7cbe7ac50e5983bb6efaae62677858bba45d33346aab513b93c674af519562) 和 [16,648,654 的失败记录](https://testnet.monadscan.com/tx/0x0ab434ef9651c5b853ef8c81dfce804b3d5460cc08e4790e140d0f584dbb771c) 来自公开网络，均非本项目发起。此日期是采集日，两笔交易的时间不同。
- [样本文件](samples.js) 仅含选定字段和当时的核对结论。另两个情境是模拟数据，已在界面中标明。
- 在线模式只向 `https://testnet-rpc.monad.xyz` 发出只读请求。先查 `eth_chainId`（10143），再查 `eth_getTransactionReceipt` 和 `eth_getBlockByNumber`。对比最终确认高度、区块哈希和区块内交易索引。结果依赖该公共节点，不构成独立共识验证。历史数据可能因测试网重置或节点保留策略而缺失。
- 输入限定为测试网 Monadscan 或 MonadVision 的完整 HTTPS 交易链接。不要输入密钥、助记词或任何私人信息。在线查询时节点可以看到查询编号及网络请求信息。页面不存储查询历史。

## 本地运行与测试

下载仓库 ZIP，解压后双击 `index.html`。无需安装依赖。运行逻辑测试可使用 Node.js 22 或更高版本。

```sh
node --test test/reader.test.js
```

原生 HTML、CSS 和 JavaScript，开发与测试使用了 AI 辅助。这是一份个人学习作品，未部署自己的合约，也不代表任何活动的官方应用或现场比赛成果。

## 参考

- [Monad 测试网参数](https://docs.monad.xyz/developer-essentials/testnet) 和 [Monad RPC 的区块确认语义](https://docs.monad.xyz/reference/json-rpc/overview)。
- [EIP-658](https://eips.ethereum.org/EIPS/eip-658) 说明成功和失败状态码的范围。
- 架构参考 [viem 公共客户端](https://github.com/wevm/viem) 的只读接口分层和 [Monad 的 Hardhat 例子](https://github.com/monad-developers/hardhat3-monad) 使用 Node 原生测试的思路。未复制项目代码，没有运行时依赖。
