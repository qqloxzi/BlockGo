const BLACK = 'B'
const WHITE = 'W'
export function emptyBoard(size) {
  return Array.from({ length: size }, () => Array(size).fill(null))
}

export function neighbors(x, y, size) {
  return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < size && ny < size)
}

export function getGroup(board, x, y, size) {
  const color = board[y][x]
  const seen = new Set([`${x},${y}`])
  const stack = [[x, y]]
  const group = [[x, y]]
  while (stack.length) {
    const [cx, cy] = stack.pop()
    for (const [nx, ny] of neighbors(cx, cy, size)) {
      const key = `${nx},${ny}`
      if (seen.has(key)) continue
      if (board[ny][nx] === color) {
        seen.add(key)
        stack.push([nx, ny])
        group.push([nx, ny])
      }
    }
  }
  return group
}

function groupLiberties(board, group, size) {
  const libs = new Set()
  for (const [x, y] of group) {
    for (const [nx, ny] of neighbors(x, y, size)) {
      if (board[ny][nx] === null) libs.add(`${nx},${ny}`)
    }
  }
  return libs.size
}
export function attemptMove(board, x, y, color, size, history = []) {
  if (board[y][x] !== null) return { ok: false, reason: 'occupied' }

  const next = board.map((row) => [...row])
  next[y][x] = color
  const opponent = color === BLACK ? WHITE : BLACK
  for (const [nx, ny] of neighbors(x, y, size)) {
    if (next[ny][nx] === opponent) {
      const group = getGroup(next, nx, ny, size)
      if (groupLiberties(next, group, size) === 0) {
        for (const [gx, gy] of group) next[gy][gx] = null
      }
    }
  }

  const ownGroup = getGroup(next, x, y, size)
  if (groupLiberties(next, ownGroup, size) === 0) {
    return { ok: false, reason: 'suicide' }
  }

  const snapshot = JSON.stringify(next)
  if (history.includes(snapshot)) {
    return { ok: false, reason: 'ko' }
  }

  return { ok: true, board: next }
}
