import { attemptMove, emptyBoard, getGroup, neighbors } from './goRules.js'

export const KOMI = 7.5

const opponent = (color) => color === 'B' ? 'W' : 'B'

export function newMatch(size) {
  const board = emptyBoard(size)
  return {
    size, board, turn: 'B', history: [JSON.stringify(board)], passes: 0,
    lastMove: null, phase: 'play', dead: new Set(), result: null, error: null,
  }
}

export function areaScore(board, dead) {
  const size = board.length
  const key = (x, y) => y * size + x
  const scored = board.map((row, y) => row.map((stone, x) => dead.has(key(x, y)) ? null : stone))
  const visited = new Set()
  const score = { B: 0, W: KOMI }
  const territory = []

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const stone = scored[y][x]
      if (stone) {
        score[stone]++
        continue
      }
      if (visited.has(key(x, y))) continue

      const region = [[x, y]]
      const border = new Set()
      visited.add(key(x, y))
      for (const [rx, ry] of region) {
        for (const [nx, ny] of neighbors(rx, ry, size)) {
          const color = scored[ny][nx]
          if (color) {
            border.add(color)
          } else if (!visited.has(key(nx, ny))) {
            visited.add(key(nx, ny))
            region.push([nx, ny])
          }
        }
      }
      if (border.size === 1) {
        const [color] = border
        score[color] += region.length
        territory.push(...region.map(([x, y]) => ({ x, y, color })))
      }
    }
  }
  return { ...score, territory, winner: score.B > score.W ? 'B' : 'W' }
}

export function updateMatch(state, action) {
  if (action.type === 'reset') return newMatch(action.size)
  if (state.phase === 'finished') return state

  if (state.phase === 'score') {
    if (action.type === 'resume') return { ...state, phase: 'play', passes: 0, dead: new Set() }
    if (action.type === 'confirm') {
      return { ...state, phase: 'finished', result: areaScore(state.board, state.dead) }
    }
    if (action.type === 'point' && state.board[action.y]?.[action.x]) {
      const dead = new Set(state.dead)
      const removeMark = dead.has(action.y * state.size + action.x)
      for (const [x, y] of getGroup(state.board, action.x, action.y, state.size)) {
        const point = y * state.size + x
        if (removeMark) dead.delete(point)
        else dead.add(point)
      }
      return { ...state, dead }
    }
    return state
  }

  if (action.type === 'resign') {
    return { ...state, phase: 'finished', result: { winner: opponent(state.turn), resigned: true }, error: null }
  }
  if (action.type === 'pass') {
    const passes = state.passes + 1
    return {
      ...state, passes, turn: opponent(state.turn), lastMove: null, error: null,
      phase: passes === 2 ? 'score' : 'play',
    }
  }
  if (action.type !== 'point' || state.board[action.y]?.[action.x] === undefined) return state

  const { x, y } = action
  const move = attemptMove(state.board, x, y, state.turn, state.size, state.history)
  if (!move.ok) return { ...state, error: move.reason }
  return {
    ...state, board: move.board, history: [...state.history, JSON.stringify(move.board)],
    turn: opponent(state.turn), passes: 0, lastMove: { x, y }, error: null,
  }
}
