const fs = require("fs");


// approve router for tokenOut
await ensureAllowance(tokenErc, who, SWAP_ROUTER_V3, sellAmount, signer);


const sellParams = {
path: encodePath(bestSell.tokens, bestSell.fees),
recipient, // receive WBNB to EOA
deadline: Math.floor(Date.now() / 1000) + DEADLINE_MINUTES * 60,
amountIn: sellAmount,
amountOutMinimum: minOutSell,
};


let gasLimit2;
try {
gasLimit2 = await swapRouter.connect(signer).estimateGas.exactInput(sellParams, { gasPrice });
gasLimit2 = gasLimit2.mul(120).div(100);
} catch (_) {
gasLimit2 = ethers.BigNumber.from(600000);
}


const txSell = await swapRouter.connect(signer).exactInput(sellParams, { gasPrice, gasLimit: gasLimit2 });
const rcptSell = await txSell.wait();
console.log(` ✓ SELL done: ${txSell.hash}`);


// Optional unwrap WBNB -> BNB to EOA
if (UNWRAP_WBNB) {
const wBal = await wbnb.balanceOf(recipient);
if (wBal.gt(0)) {
try {
const txUnwrap = await wbnb.connect(signer).withdraw(wBal);
await txUnwrap.wait();
console.log(` ✓ Unwrapped WBNB -> BNB (amount: ${ethers.utils.formatEther(wBal)})`);
} catch (e) {
console.log(` ⚠ Unwrap failed: ${e.message || e}`);
}
}
}


return { buyOut: got.toString() };
}


(async () => {
console.log("=== PancakeSwap V3-ONLY Auto Swap (BSC) — BUY then SELL-BACK ===");
console.log(`Token: ${TOKEN_ADDRESS}`);
console.log(`Buy amount: ${AMOUNT_IN_BNB} BNB ; Sell-back: ${SELL_BACK ? SELL_BACK_PCT + "%" : "disabled"}`);


const privKeys = loadPrivateKeys("account.txt");
if (privKeys.length === 0) throw new Error("No private keys in account.txt");


for (let idx = 0; idx < privKeys.length; idx++) {
const pk = privKeys[idx];
const signer = new ethers.Wallet(pk, provider);
const addr = await signer.getAddress();
console.log(`
[${idx + 1}/${privKeys.length}] Wallet: ${addr}`);


for (let r = 1; r <= RUNS; r++) {
console.log(` Cycle ${r}/${RUNS}...`);
try {
await doBuySellCycle(signer, ethers.utils.getAddress(TOKEN_ADDRESS), AMOUNT_IN_BNB);
} catch (e) {
console.log(` ✖ Cycle failed: ${e.message || e}`);
}
const d = rand(MIN_DELAY_MS, MAX_DELAY_MS);
console.log(` ⏳ Delay ${d} ms...`);
await sleep(d);
}
}


console.log("
=== Done ===");
})().catch((e) => {
console.error("Fatal:", e);
process.exit(1);
});
