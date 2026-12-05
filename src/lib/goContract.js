import { createPublicClient, createWalletClient, custom, defineChain, http, isAddress, parseAbi, parseEventLogs } from 'viem'

export const abi = parseAbi([
  'function activeMatchOf(address player) view returns (uint256)',
  'function getMatch(uint256 matchId) view returns (address black, address white, uint8 size, uint256[] board, uint8 turn, uint8 status, uint256 moveNumber, uint8 winner)',
  'function findMatch()',
  'function cancelSearch()',
  'function play(uint256 matchId, uint8 x, uint8 y, uint256 expectedMoveNumber)',
  'function pass(uint256 matchId, uint256 expectedMoveNumber)',
  'function resign(uint256 matchId)',
  'event MatchCreated(uint256 indexed matchId, address black, address white)',
  'event MovePlayed(uint256 indexed matchId, address player, uint8 x, uint8 y)',
  'event Passed(uint256 indexed matchId, address player)',
  'event MatchEnded(uint256 indexed matchId, uint8 winner)',
])

const env = import.meta.env ?? {}
const address = env.VITE_GO_ADDRESS?.trim()
const rpc = env.VITE_RPC_URL || 'https://testnet-rpc.monad.xyz'
const chainId = Number(env.VITE_CHAIN_ID || 10143)
export const explorer = env.VITE_EXPLORER_URL ?? (chainId === 10143 ? 'https://testnet.monadvision.com' : '')
export const deploymentBlock = /^\d+$/.test(env.VITE_GO_DEPLOYMENT_BLOCK || '') ? BigInt(env.VITE_GO_DEPLOYMENT_BLOCK) : 0n
export const configured = Boolean(address && isAddress(address) && Number.isSafeInteger(chainId) && chainId > 0)

const chain = defineChain({
  id: chainId,
  name: chainId === 10143 ? 'Monad Testnet' : 'BlockGo ağı',
  nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
  rpcUrls: { default: { http: [rpc] } },
})

const client = createPublicClient({ chain, transport: http(rpc) })
const contract = { address, abi }
export const color = (value) => [null, 'B', 'W'][Number(value)] ?? null

export function decodeBoard(words, size) {
  return Array.from({ length: size }, (_, y) => Array.from({ length: size }, (_, x) => {
    const point = y * size + x
    return color((words[Math.floor(point / 128)] >> BigInt(2 * (point % 128))) & 3n)
  }))
}

export const readMatchId = (account) => client.readContract({
  ...contract, functionName: 'activeMatchOf', args: [account],
})

export async function readMatch(id) {
  const [black, white, size, words, turn, status, moveNumber, winner] = await client.readContract({
    ...contract, functionName: 'getMatch', args: [id],
  })
  if (status === 0) return null
  if (![9, 13, 19].includes(size) || words.length < Math.ceil(size * size / 128)) {
    throw new Error('Kontratın tahta biçimi BlockGo uyarlamasıyla eşleşmiyor.')
  }
  return { id, black, white, size, board: decodeBoard(words, size), turn: color(turn), status, moveNumber, winner: color(winner) }
}

export async function connectWallet() {
  if (!window.ethereum) throw new Error('Tarayıcıda EVM cüzdanı bulunamadı.')
  const [account] = await window.ethereum.request({ method: 'eth_requestAccounts' })
  if (!account) throw new Error('Cüzdanda hesap seçilmedi.')
  return account
}

export async function sendAction(account, action, match, x, y, onSubmitted) {
  const calls = {
    find: ['findMatch', []],
    cancel: ['cancelSearch', []],
    play: ['play', [match?.id, x, y, match?.moveNumber]],
    pass: ['pass', [match?.id, match?.moveNumber]],
    resign: ['resign', [match?.id]],
  }
  const [functionName, args] = calls[action]
  const wallet = createWalletClient({ account, chain, transport: custom(window.ethereum) })
  if (await wallet.getChainId() !== chain.id) {
    try {
      await wallet.switchChain({ id: chain.id })
    } catch (error) {
      if (error.code !== 4902 && error.cause?.code !== 4902) throw error
      await wallet.addChain({ chain })
      await wallet.switchChain({ id: chain.id })
    }
  }
  if (await client.getChainId() !== chain.id) throw new Error('RPC adresi seçilen ağa ait değil.')
  const { request } = await client.simulateContract({ ...contract, functionName, args, account })
  const hash = await wallet.writeContract(request)
  onSubmitted(hash)
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 })
  if (receipt.status !== 'success') throw new Error('İşlem zincirde başarısız oldu.')
}

export const latestBlock = () => client.getBlockNumber({ cacheTime: 0 })

export function decodeActivity(logs) {
  return parseEventLogs({ abi, logs }).map((log) => ({
    id: `${log.transactionHash}:${log.logIndex}`,
    type: log.eventName,
    matchId: log.args.matchId,
    block: log.blockNumber,
    hash: log.transactionHash,
    x: log.args.x,
    y: log.args.y,
    winner: color(log.args.winner),
  }))
}

export async function readActivity(fromBlock, toBlock) {
  const logs = await client.getLogs({
    address, fromBlock, toBlock,
    events: abi.filter((item) => item.type === 'event'),
  })
  return decodeActivity(logs)
}
