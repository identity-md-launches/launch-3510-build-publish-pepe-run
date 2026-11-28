/**
 * Wallet: EIP-6963 discovery (MetaMask, Rabby and any other extension, each by its own name and
 * icon), connect on click only, network display, switch to Ethereum Mainnet and the IMD balance,
 * read through the wallet's own provider. This site never sends a transaction, an approval or a
 * signature request.
 */

export const IMD_TOKEN = "0xD34a99Bc0f67aE1bbd63C660e6d0b0dd03E263B7";
export const IMD_DECIMALS = 18;
export const MAINNET = { id: 1, hex: "0x1", name: "Ethereum Mainnet" }         ;
export const ETHERSCAN_TOKEN = `https://etherscan.io/token/${IMD_TOKEN}`;

                          
                                                                          
                                                          
                                                                      
 
                                                                                        
                                                                 

const CHAINS                         = {
  1: "Ethereum Mainnet", 10: "OP Mainnet", 56: "BNB Smart Chain", 137: "Polygon", 8453: "Base",
  42161: "Arbitrum One", 43114: "Avalanche C-Chain", 11155111: "Sepolia",
};
export const chainName = (id        )         => CHAINS[id] ?? `Chain ${id}`;

/** Wallets found by EIP-6963, in announcement order; MetaMask and Rabby are sorted first. */
export const found           = [];
const listeners = new Set            ();
export const onFound = (fn            )       => { listeners.add(fn); };

const rank = (d        ) => (/metamask/i.test(d.info.rdns) ? 0 : /rabby/i.test(d.info.rdns) ? 1 : 2);

export function discover()       {
  window.addEventListener("eip6963:announceProvider", (e       ) => {
    const d = (e                       ).detail;
    if (!d?.info?.uuid || !d.provider || found.some((f) => f.info.uuid === d.info.uuid)) return;
    found.push(d);
    found.sort((a, b) => rank(a) - rank(b));
    listeners.forEach((fn) => fn());
  });
  // Asking extensions to announce themselves opens no prompt.
  window.dispatchEvent(new Event("eip6963:requestProvider"));
}

                                                                             

export const short = (a        )         => `${a.slice(0, 6)}…${a.slice(-4)}`;

export async function connect(detail        )                   {
  const accounts = (await detail.provider.request({ method: "eth_requestAccounts" }))            ;
  if (!accounts?.[0]) throw new Error("The wallet returned no account.");
  const chainHex = (await detail.provider.request({ method: "eth_chainId" }))          ;
  return { detail, address: accounts[0], chainId: Number.parseInt(chainHex, 16) };
}

/** Restores a session the visitor already approved, without opening a prompt (eth_accounts). */
export async function restore(detail        )                          {
  const accounts = (await detail.provider.request({ method: "eth_accounts" }))            ;
  if (!accounts?.[0]) return null;
  const chainHex = (await detail.provider.request({ method: "eth_chainId" }))          ;
  return { detail, address: accounts[0], chainId: Number.parseInt(chainHex, 16) };
}

export async function switchToMainnet(p         )                {
  // Mainnet is built into every wallet, so wallet_addEthereumChain is never needed for chain 1.
  await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId: MAINNET.hex }] });
}

/** balanceOf(address) through the wallet's provider. Returns the raw 18-decimal amount. */
export async function imdBalance(p         , owner        )                  {
  if (!/^0x[0-9a-fA-F]{40}$/.test(owner)) throw new Error("Not an address.");
  const data = "0x70a08231" + owner.slice(2).toLowerCase().padStart(64, "0");
  const out = await p.request({ method: "eth_call", params: [{ to: IMD_TOKEN, data }, "latest"] });
  return decodeUint256(out);
}

/** Exactly one ABI-encoded uint256 (32 bytes). Empty ("0x") or malformed return data is an error, never 0. */
export function decodeUint256(out         )         {
  if (typeof out !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(out)) {
    const bytes = typeof out === "string" && /^0x[0-9a-fA-F]*$/.test(out) ? (out.length - 2) / 2 : null;
    throw new Error(bytes === null ? "the wallet returned no readable data" : `the wallet returned ${bytes} bytes instead of 32`);
  }
  return BigInt(out);
}

export function formatUnits(v        , decimals = IMD_DECIMALS, shown = 4)         {
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const frac = (v % base).toString().padStart(decimals, "0").slice(0, shown).replace(/0+$/, "");
  return `${whole.toLocaleString("en-US")}${frac ? "." + frac : ""}`;
}

/** A phone browser with no injected wallet: offer to open this page inside a wallet's browser. */
export const isMobileBrowser = ()          =>
  /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !(window                                     ).ethereum;

/** https://docs.metamask.io/metamask-connect/evm/guides/metamask-exclusive/use-deeplinks */
export const metamaskLink = (url        )         => `https://link.metamask.io/dapp/${url.replace(/^https?:\/\//, "")}`;
