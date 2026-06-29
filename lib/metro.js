// Metro routing engine (Dijkstra with interchange penalty)
import data from './metro-data.json' assert { type: 'json' }

const STOPS = data.stops
const LINES = data.lines
const ADJ = data.adj // sid -> [[neighbor, color], ...]
const STOP_LINES = data.stop_lines // sid -> [colors]

const INTERCHANGE_PENALTY = 5 // equivalent stops cost for changing line
const STOP_TIME_MIN = 2.5 // average per-stop travel time in minutes
const INTERCHANGE_TIME_MIN = 4 // average interchange wait
const BASE_FARE = 10 // simple distance fare table approximation
const FARE_PER_STOP = 2

export function listStations() {
  return Object.values(STOPS).map(s => ({ id: s.id, name: s.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

export function listLines() {
  return Object.values(LINES).map(line => ({
    color: line.color,
    hex: line.hex,
    name: line.name,
    desc: line.desc,
    stops: line.stop_ids.map(sid => ({ id: sid, name: STOPS[sid]?.name || sid })),
  }))
}

export function findStationByName(name) {
  const target = name.toLowerCase().trim()
  return Object.values(STOPS).find(s => s.name.toLowerCase() === target)
}

// Dijkstra over stations, state = (stop_id, current_line)
export function findRoute(fromId, toId) {
  if (!STOPS[fromId] || !STOPS[toId]) return null
  if (fromId === toId) return null

  // priority queue (small dataset, use sorted array)
  const startLines = STOP_LINES[fromId] || []
  if (startLines.length === 0) return null

  // state key: stopId|line
  const dist = new Map()
  const prev = new Map()
  const pq = []

  for (const line of startLines) {
    const key = `${fromId}|${line}`
    dist.set(key, 0)
    pq.push({ key, sid: fromId, line, d: 0 })
  }

  while (pq.length) {
    pq.sort((a, b) => a.d - b.d)
    const cur = pq.shift()
    if (cur.d > (dist.get(cur.key) ?? Infinity)) continue
    if (cur.sid === toId) {
      // reconstruct
      return reconstruct(prev, cur.key, fromId)
    }
    const neighbors = ADJ[cur.sid] || []
    for (const [nsid, nline] of neighbors) {
      const penalty = (nline === cur.line) ? 1 : (1 + INTERCHANGE_PENALTY)
      const nd = cur.d + penalty
      const nkey = `${nsid}|${nline}`
      if (nd < (dist.get(nkey) ?? Infinity)) {
        dist.set(nkey, nd)
        prev.set(nkey, { from: cur.key, sid: nsid, line: nline })
        pq.push({ key: nkey, sid: nsid, line: nline, d: nd })
      }
    }
  }
  return null
}

function reconstruct(prev, endKey, startSid) {
  const path = []
  let cur = endKey
  while (cur) {
    const node = prev.get(cur)
    if (!node) {
      // start node
      const [sid, line] = cur.split('|')
      path.unshift({ sid, line })
      break
    }
    path.unshift({ sid: node.sid, line: node.line })
    cur = node.from
  }
  // First node may need its line attached - infer from first edge
  if (path.length > 1 && !path[0].line) path[0].line = path[1].line
  // Ensure first sid is startSid - find correct line for start
  if (path[0].sid !== startSid) {
    // Find the line of path[1] and prepend startSid on that line
    path.unshift({ sid: startSid, line: path[0].line })
  }
  return buildRouteDetails(path)
}

function buildRouteDetails(path) {
  // Group into segments by line
  const segments = []
  let cur = null
  for (const node of path) {
    if (!cur || cur.line !== node.line) {
      if (cur) segments.push(cur)
      cur = { line: node.line, stops: [], hex: LINES[node.line]?.hex || '#888', name: LINES[node.line]?.name || node.line, desc: LINES[node.line]?.desc || '' }
    }
    cur.stops.push({ id: node.sid, name: STOPS[node.sid].name })
  }
  if (cur) segments.push(cur)

  // Bridge interchange: when changing line at a station, that station appears in both segments
  for (let i = 1; i < segments.length; i++) {
    const prevSeg = segments[i - 1]
    const lastStop = prevSeg.stops[prevSeg.stops.length - 1]
    if (segments[i].stops[0].id !== lastStop.id) {
      segments[i].stops.unshift(lastStop)
    }
  }

  const totalStops = segments.reduce((acc, s) => acc + s.stops.length - 1, 0) // edges
  const interchanges = segments.length - 1
  const timeMin = Math.round(totalStops * STOP_TIME_MIN + interchanges * INTERCHANGE_TIME_MIN)
  const fare = Math.min(60, BASE_FARE + totalStops * FARE_PER_STOP)

  return {
    segments,
    totalStops,
    interchanges,
    timeMin,
    fare,
    firstTrain: '06:05',
    lastTrain: '23:00',
  }
}

// Generate 3 route variants by manipulating interchange penalty (for shortest/least/longest)
export function findThreeRoutes(fromId, toId) {
  const base = findRoute(fromId, toId)
  if (!base) return []
  // Compute least-interchange variant by heavily penalizing changes
  const least = findRouteWithPenalty(fromId, toId, 25)
  // Compute longest by trying to avoid the direct path (force a detour via top interchange node)
  const longest = findLongestVariant(fromId, toId, base)
  // Deduplicate by signature
  const sig = (r) => r ? r.segments.map(s => s.line + ':' + s.stops.length).join('-') : ''
  const out = []
  const seen = new Set()
  for (const [label, r] of [['shortest', base], ['least', least], ['longest', longest]]) {
    if (!r) continue
    const k = sig(r)
    if (seen.has(k) && out.length > 0) continue
    seen.add(k)
    out.push({ ...r, kind: label })
  }
  // Ensure we have 3 entries - fall back to base copies
  while (out.length < 3) {
    out.push({ ...base, kind: ['shortest', 'least', 'longest'][out.length] })
  }
  return out.slice(0, 3)
}

function findRouteWithPenalty(fromId, toId, penalty) {
  // Same as findRoute but with custom interchange penalty
  if (!STOPS[fromId] || !STOPS[toId]) return null
  const startLines = STOP_LINES[fromId] || []
  if (startLines.length === 0) return null
  const dist = new Map()
  const prev = new Map()
  const pq = []
  for (const line of startLines) {
    const key = `${fromId}|${line}`
    dist.set(key, 0)
    pq.push({ key, sid: fromId, line, d: 0 })
  }
  while (pq.length) {
    pq.sort((a, b) => a.d - b.d)
    const cur = pq.shift()
    if (cur.d > (dist.get(cur.key) ?? Infinity)) continue
    if (cur.sid === toId) return reconstruct(prev, cur.key, fromId)
    for (const [nsid, nline] of (ADJ[cur.sid] || [])) {
      const pen = (nline === cur.line) ? 1 : (1 + penalty)
      const nd = cur.d + pen
      const nkey = `${nsid}|${nline}`
      if (nd < (dist.get(nkey) ?? Infinity)) {
        dist.set(nkey, nd)
        prev.set(nkey, { from: cur.key, sid: nsid, line: nline })
        pq.push({ key: nkey, sid: nsid, line: nline, d: nd })
      }
    }
  }
  return null
}

function findLongestVariant(fromId, toId, base) {
  // Find a route that goes via a different intermediate interchange station
  const interchanges = Object.entries(STOP_LINES).filter(([, ls]) => ls.length >= 2).map(([sid]) => sid)
  // Try via candidates not on base path
  const basePathIds = new Set(base.segments.flatMap(s => s.stops.map(x => x.id)))
  // sample a few candidates
  const candidates = interchanges.filter(id => !basePathIds.has(id)).slice(0, 30)
  let best = null
  let bestLen = base.totalStops
  for (const via of candidates) {
    const r1 = findRoute(fromId, via)
    const r2 = findRoute(via, toId)
    if (!r1 || !r2) continue
    const combined = combineRoutes(r1, r2)
    if (combined && combined.totalStops > bestLen) {
      bestLen = combined.totalStops
      best = combined
    }
  }
  return best
}

function combineRoutes(r1, r2) {
  const segments = [...r1.segments]
  const lastSeg = segments[segments.length - 1]
  const firstNew = r2.segments[0]
  if (lastSeg.line === firstNew.line) {
    // merge
    lastSeg.stops = [...lastSeg.stops, ...firstNew.stops.slice(1)]
    for (let i = 1; i < r2.segments.length; i++) segments.push(r2.segments[i])
  } else {
    segments.push(...r2.segments)
  }
  const totalStops = segments.reduce((acc, s) => acc + s.stops.length - 1, 0)
  const interchanges = segments.length - 1
  const timeMin = Math.round(totalStops * STOP_TIME_MIN + interchanges * INTERCHANGE_TIME_MIN)
  const fare = Math.min(60, BASE_FARE + totalStops * FARE_PER_STOP)
  return { segments, totalStops, interchanges, timeMin, fare, firstTrain: '06:05', lastTrain: '23:00' }
}
