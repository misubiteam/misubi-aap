import { NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import webpush from 'web-push'
import { listStations, findThreeRoutes, findRoute, listLines } from '@/lib/metro'

const MONGO_URL = process.env.MONGO_URL
const DB_NAME = process.env.DB_NAME || 'metrobuddy'

if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:misubi.team@gmail.com', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY)
  } catch (_) { /* invalid keys */ }
}

let cached = global._mongo
if (!cached) cached = global._mongo = { client: null, db: null }

async function getDb() {
  if (cached.db) return cached.db
  const client = new MongoClient(MONGO_URL)
  await client.connect()
  cached.client = client
  cached.db = client.db(DB_NAME)
  return cached.db
}

function cors(res) {
  res.headers.set('Access-Control-Allow-Origin', '*')
  res.headers.set('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS')
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
  return res
}

function tierFromPoints(p) {
  if (p >= 3000) return 'Metro Legend'
  if (p >= 1501) return 'Metro Navigator'
  if (p >= 501) return 'Metro Expert'
  if (p >= 101) return 'Station Scout'
  return 'Metro Rookie'
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const toRad = (d) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

async function readJson(req) {
  try { return await req.json() } catch { return {} }
}

export async function OPTIONS() { return cors(new NextResponse(null, { status: 204 })) }

async function handle(req, ctx) {
  const params = await ctx.params
  const segments = params?.path || []
  const path = '/' + segments.join('/')
  const method = req.method
  const db = await getDb()

  try {
    if (path === '/users' && method === 'POST') {
      const body = await readJson(req)
      // If a real account already exists for this email/nickname, do not duplicate
      let existing = null
      if (body.email) existing = await db.collection('users').findOne({ email: body.email })
      if (!existing && body.nickname) existing = await db.collection('users').findOne({ nickname: body.nickname, password: body.password || null })
      if (existing) return cors(NextResponse.json(existing))
      const user = {
        id: uuidv4(),
        realName: body.realName || '',
        nickname: body.nickname || '',
        email: body.email || null,
        password: body.password || null,
        avatar: body.avatar || '🧑',
        photo: body.photo || null,
        provider: body.provider || 'password',
        points: 0,
        tier: 'Metro Rookie',
        agreedTerms: !!body.agreedTerms,
        createdAt: new Date().toISOString(),
        buddyCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
        meetupBuddies: [],
        friends: [],
      }
      await db.collection('users').insertOne(user)
      return cors(NextResponse.json(user))
    }

    if (path.startsWith('/users/') && method === 'PUT' && segments.length === 2) {
      const id = segments[1]
      const body = await readJson(req)
      const allowed = {}
      for (const k of ['realName', 'nickname', 'avatar', 'photo']) {
        if (body[k] !== undefined) allowed[k] = body[k]
      }
      await db.collection('users').updateOne({ id }, { $set: allowed })
      const u = await db.collection('users').findOne({ id }, { projection: { _id: 0 } })
      return cors(NextResponse.json(u))
    }

    // ===== AUTH =====
    if (path === '/auth/login' && method === 'POST') {
      const { nickname, password, realName } = await readJson(req)
      if (!nickname || !password) return cors(NextResponse.json({ error: 'Missing fields' }, { status: 400 }))
      const u = await db.collection('users').findOne({ nickname, password }, { projection: { _id: 0 } })
      if (!u) return cors(NextResponse.json({ error: 'Invalid credentials' }, { status: 401 }))
      return cors(NextResponse.json(u))
    }

    if (path === '/auth/signup' && method === 'POST') {
      const { realName, email, password, nickname, avatar } = await readJson(req)
      if (!realName || !email || !password) return cors(NextResponse.json({ error: 'Missing fields' }, { status: 400 }))
      const existing = await db.collection('users').findOne({ email })
      if (existing) return cors(NextResponse.json({ error: 'Email already registered' }, { status: 409 }))
      const user = {
        id: uuidv4(),
        realName,
        nickname: nickname || realName.split(' ')[0],
        email,
        password,
        avatar: avatar || '🧑',
        photo: null,
        provider: 'password',
        points: 0,
        tier: 'Metro Rookie',
        agreedTerms: true,
        createdAt: new Date().toISOString(),
        buddyCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
        meetupBuddies: [],
        friends: [],
      }
      await db.collection('users').insertOne(user)
      return cors(NextResponse.json(user))
    }

    if (path === '/auth/google' && method === 'POST') {
      const { session_id } = await readJson(req)
      if (!session_id) return cors(NextResponse.json({ error: 'session_id required' }, { status: 400 }))
      // Validate via Emergent auth endpoint
      let profile = null
      try {
        const resp = await fetch('https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data', {
          method: 'GET',
          headers: { 'X-Session-ID': session_id },
        })
        if (!resp.ok) throw new Error('emergent ' + resp.status)
        profile = await resp.json()
      } catch (e) {
        return cors(NextResponse.json({ error: 'Invalid Google session', detail: e.message }, { status: 401 }))
      }
      const email = profile.email
      if (!email) return cors(NextResponse.json({ error: 'No email returned' }, { status: 401 }))
      let user = await db.collection('users').findOne({ email })
      if (!user) {
        user = {
          id: uuidv4(),
          realName: profile.name || '',
          nickname: (profile.name || email).split(' ')[0],
          email,
          password: null,
          avatar: '🧑',
          photo: profile.picture || null,
          provider: 'google',
          points: 0,
          tier: 'Metro Rookie',
          agreedTerms: true,
          createdAt: new Date().toISOString(),
          buddyCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
          meetupBuddies: [],
          friends: [],
          sessionToken: profile.session_token || null,
        }
        await db.collection('users').insertOne(user)
      } else {
        await db.collection('users').updateOne({ id: user.id }, { $set: { sessionToken: profile.session_token || null, photo: user.photo || profile.picture || null } })
      }
      const clean = await db.collection('users').findOne({ id: user.id }, { projection: { _id: 0 } })
      return cors(NextResponse.json(clean))
    }

    if (path === '/auth/forgot' && method === 'POST') {
      const { email } = await readJson(req)
      // Placeholder - in production send reset email
      return cors(NextResponse.json({ ok: true, message: `If ${email} is registered, a reset link has been sent.` }))
    }

    if (path.startsWith('/users/') && method === 'GET' && segments.length === 2) {
      const id = segments[1]
      const u = await db.collection('users').findOne({ id }, { projection: { _id: 0 } })
      return cors(NextResponse.json(u || null))
    }

    if (path === '/users' && method === 'GET') {
      const list = await db.collection('users').find({}, { projection: { _id: 0 } }).limit(100).toArray()
      return cors(NextResponse.json(list))
    }

    if (path === '/users/points' && method === 'POST') {
      const { userId, delta, reason } = await readJson(req)
      const u = await db.collection('users').findOne({ id: userId })
      if (!u) return cors(NextResponse.json({ error: 'not found' }, { status: 404 }))
      const newPoints = Math.max(0, (u.points || 0) + (delta || 0))
      const tier = tierFromPoints(newPoints)
      await db.collection('users').updateOne({ id: userId }, { $set: { points: newPoints, tier } })
      return cors(NextResponse.json({ points: newPoints, tier, reason }))
    }

    if (path === '/chat/messages' && method === 'GET') {
      const url = new URL(req.url)
      const station = url.searchParams.get('station')
      const filter = station ? { station } : { $or: [{ station: null }, { station: { $exists: false } }] }
      const list = await db.collection('messages').find(filter, { projection: { _id: 0 } }).sort({ createdAt: 1 }).limit(200).toArray()
      return cors(NextResponse.json(list))
    }

    if (path === '/chat/messages' && method === 'POST') {
      const body = await readJson(req)
      const msg = {
        id: uuidv4(),
        userId: body.userId,
        nickname: body.nickname,
        avatar: body.avatar,
        photo: body.photo || null,
        station: body.station || null,
        text: body.text,
        upvotes: [],
        downvotes: [],
        resolved: null,
        createdAt: new Date().toISOString(),
      }
      await db.collection('messages').insertOne(msg)
      return cors(NextResponse.json(msg))
    }

    if (path === '/chat/vote' && method === 'POST') {
      const { messageId, voterId, vote } = await readJson(req)
      const msg = await db.collection('messages').findOne({ id: messageId })
      if (!msg) return cors(NextResponse.json({ error: 'not found' }, { status: 404 }))
      if (msg.userId === voterId) return cors(NextResponse.json({ error: 'cannot vote on own message' }, { status: 400 }))
      const up = new Set(msg.upvotes || [])
      const down = new Set(msg.downvotes || [])
      let delta = 0
      if (vote === 'up') {
        if (up.has(voterId)) { up.delete(voterId); delta = -1 }
        else {
          if (down.has(voterId)) { down.delete(voterId); delta += 1 }
          up.add(voterId); delta += 1
        }
      } else if (vote === 'down') {
        if (down.has(voterId)) { down.delete(voterId); delta = 1 }
        else {
          if (up.has(voterId)) { up.delete(voterId); delta -= 1 }
          down.add(voterId); delta -= 1
        }
      }
      await db.collection('messages').updateOne({ id: messageId }, { $set: { upvotes: [...up], downvotes: [...down] } })
      const author = await db.collection('users').findOne({ id: msg.userId })
      if (author) {
        const newPoints = Math.max(0, (author.points || 0) + delta)
        await db.collection('users').updateOne({ id: msg.userId }, { $set: { points: newPoints, tier: tierFromPoints(newPoints) } })
      }
      return cors(NextResponse.json({ ok: true, delta }))
    }

    if (path === '/chat/resolve' && method === 'POST') {
      const { messageId, resolution } = await readJson(req)
      const msg = await db.collection('messages').findOne({ id: messageId })
      if (!msg) return cors(NextResponse.json({ error: 'not found' }, { status: 404 }))
      await db.collection('messages').updateOne({ id: messageId }, { $set: { resolved: resolution } })
      if (resolution === 'helpful') {
        const author = await db.collection('users').findOne({ id: msg.userId })
        if (author) {
          const newPoints = Math.max(0, (author.points || 0) + 5)
          await db.collection('users').updateOne({ id: msg.userId }, { $set: { points: newPoints, tier: tierFromPoints(newPoints) } })
        }
      }
      return cors(NextResponse.json({ ok: true }))
    }

    if (path === '/leaderboard' && method === 'GET') {
      const top = await db.collection('users').find({}, { projection: { _id: 0 } }).sort({ points: -1 }).limit(50).toArray()
      return cors(NextResponse.json(top))
    }

    if (path === '/friend/request' && method === 'POST') {
      const { fromId, toId } = await readJson(req)
      const existing = await db.collection('friend_requests').findOne({ fromId, toId, status: 'pending' })
      if (existing) return cors(NextResponse.json(existing))
      const fr = { id: uuidv4(), fromId, toId, status: 'pending', createdAt: new Date().toISOString() }
      await db.collection('friend_requests').insertOne(fr)
      return cors(NextResponse.json(fr))
    }
    if (path.startsWith('/friend/list/') && method === 'GET') {
      const userId = segments[2]
      const incoming = await db.collection('friend_requests').find({ toId: userId, status: 'pending' }, { projection: { _id: 0 } }).toArray()
      const outgoing = await db.collection('friend_requests').find({ fromId: userId }, { projection: { _id: 0 } }).toArray()
      return cors(NextResponse.json({ incoming, outgoing }))
    }
    if (path === '/friend/respond' && method === 'POST') {
      const { requestId, action } = await readJson(req)
      const fr = await db.collection('friend_requests').findOne({ id: requestId })
      if (!fr) return cors(NextResponse.json({ error: 'not found' }, { status: 404 }))
      await db.collection('friend_requests').updateOne({ id: requestId }, { $set: { status: action } })
      if (action === 'accepted') {
        await db.collection('users').updateOne({ id: fr.fromId }, { $addToSet: { friends: fr.toId } })
        await db.collection('users').updateOne({ id: fr.toId }, { $addToSet: { friends: fr.fromId } })
      }
      return cors(NextResponse.json({ ok: true }))
    }

    if (path === '/private/messages' && method === 'GET') {
      const url = new URL(req.url)
      const a = url.searchParams.get('a')
      const b = url.searchParams.get('b')
      const list = await db.collection('private_messages').find({
        $or: [{ fromId: a, toId: b }, { fromId: b, toId: a }]
      }, { projection: { _id: 0 } }).sort({ createdAt: 1 }).limit(200).toArray()
      return cors(NextResponse.json(list))
    }
    if (path === '/private/message' && method === 'POST') {
      const body = await readJson(req)
      const m = {
        id: uuidv4(),
        fromId: body.fromId,
        toId: body.toId,
        text: body.text || '',
        image: body.image || null,
        createdAt: new Date().toISOString(),
      }
      await db.collection('private_messages').insertOne(m)
      return cors(NextResponse.json(m))
    }

    if (path === '/meetup/verify' && method === 'POST') {
      const { userId, buddyCode, lat, lon } = await readJson(req)
      const me = await db.collection('users').findOne({ id: userId })
      const buddy = await db.collection('users').findOne({ buddyCode: (buddyCode || '').toUpperCase() })
      if (!me || !buddy) return cors(NextResponse.json({ error: 'invalid buddy code' }, { status: 400 }))
      if (me.id === buddy.id) return cors(NextResponse.json({ error: 'cannot meet yourself' }, { status: 400 }))

      // Record this scan with GPS coords if provided
      const scanDoc = { id: uuidv4(), scannerId: me.id, scannedId: buddy.id, lat: lat ?? null, lon: lon ?? null, at: new Date().toISOString() }
      await db.collection('meetup_scans').insertOne(scanDoc)

      // Look for reverse scan
      const reverse = await db.collection('meetup_scans').findOne({ scannerId: buddy.id, scannedId: me.id })
      if (reverse) {
        // Verify GPS proximity if both have coords
        let gpsOk = true
        let distanceM = null
        if (lat != null && lon != null && reverse.lat != null && reverse.lon != null) {
          distanceM = haversineMeters(lat, lon, reverse.lat, reverse.lon)
          gpsOk = distanceM <= 50
        }
        if (!gpsOk) {
          return cors(NextResponse.json({
            mutual: false,
            gpsFailed: true,
            distanceM: Math.round(distanceM),
            buddyName: buddy.nickname,
            message: `You are ${Math.round(distanceM)}m apart. Get within 50m of ${buddy.nickname} and rescan.`,
          }))
        }
        let awarded = false
        if (!(me.meetupBuddies || []).includes(buddy.id)) {
          const myNew = (me.points || 0) + 20
          await db.collection('users').updateOne({ id: me.id }, { $addToSet: { meetupBuddies: buddy.id }, $set: { points: myNew, tier: tierFromPoints(myNew) } })
          awarded = true
        }
        if (!(buddy.meetupBuddies || []).includes(me.id)) {
          const buNew = (buddy.points || 0) + 20
          await db.collection('users').updateOne({ id: buddy.id }, { $addToSet: { meetupBuddies: me.id }, $set: { points: buNew, tier: tierFromPoints(buNew) } })
        }
        await db.collection('users').updateOne({ id: me.id }, { $addToSet: { friends: buddy.id } })
        await db.collection('users').updateOne({ id: buddy.id }, { $addToSet: { friends: me.id } })
        return cors(NextResponse.json({ mutual: true, buddyName: buddy.nickname, buddyId: buddy.id, buddyAvatar: buddy.avatar, awarded: awarded ? 20 : 0, distanceM: distanceM != null ? Math.round(distanceM) : null }))
      }
      return cors(NextResponse.json({ mutual: false, buddyName: buddy.nickname, message: 'Scan registered. Waiting for ' + buddy.nickname + ' to scan you back.' }))
    }

    if (path === '/support/ticket' && method === 'POST') {
      const body = await readJson(req)
      const user = body.userId ? await db.collection('users').findOne({ id: body.userId }) : null
      const t = {
        id: uuidv4(),
        ticketNumber: 'MB-' + Date.now().toString(36).toUpperCase(),
        userId: body.userId,
        userEmail: user?.email || null,
        userNickname: user?.nickname || null,
        category: body.category,
        description: body.description,
        screenshot: body.screenshot || null,
        status: 'open',
        routedTo: process.env.SUPPORT_EMAIL || 'misubi.team@gmail.com',
        createdAt: new Date().toISOString(),
      }
      await db.collection('tickets').insertOne(t)
      // Build a mailto fallback URL the client can open instantly (also useful while server SMTP is configured)
      const subject = `Misubi Grievance · ${t.ticketNumber} · ${body.category}`
      const lines = [
        `Ticket #: ${t.ticketNumber}`,
        `Category: ${body.category}`,
        `User: ${user?.nickname || 'anonymous'} (${user?.email || 'no-email'})`,
        `User ID: ${body.userId || 'n/a'}`,
        `Filed at: ${t.createdAt}`,
        '',
        '--- Description ---',
        body.description || '(none)',
      ]
      const mailto = `mailto:${t.routedTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join('\n'))}`
      return cors(NextResponse.json({ ...t, mailto }))
    }

    // ===== SOS / Safety =====
    if (path === '/sos' && method === 'POST') {
      const body = await readJson(req)
      const sos = {
        id: uuidv4(),
        ticketNumber: 'SOS-' + Date.now().toString(36).toUpperCase(),
        userId: body.userId,
        targetId: body.targetId || null,
        reason: body.reason || 'unspecified',
        context: body.context || '',
        lat: body.lat ?? null,
        lon: body.lon ?? null,
        status: 'open',
        createdAt: new Date().toISOString(),
      }
      await db.collection('sos').insertOne(sos)
      // Auto-block if targetId provided
      if (body.targetId && body.action === 'block') {
        await db.collection('users').updateOne({ id: body.userId }, { $addToSet: { blocked: body.targetId } })
      }
      return cors(NextResponse.json(sos))
    }

    // ===== Meetup live position =====
    if (path === '/meetup/position' && method === 'POST') {
      const { userId, stationId, lat, lon } = await readJson(req)
      if (!userId) return cors(NextResponse.json({ error: 'userId required' }, { status: 400 }))
      const pos = { userId, stationId: stationId || null, lat: lat ?? null, lon: lon ?? null, updatedAt: new Date().toISOString() }
      await db.collection('positions').updateOne({ userId }, { $set: pos }, { upsert: true })
      return cors(NextResponse.json({ ok: true }))
    }

    if (path === '/meetup/eta' && method === 'GET') {
      const url = new URL(req.url)
      const a = url.searchParams.get('a')
      const b = url.searchParams.get('b')
      if (!a || !b) return cors(NextResponse.json({ error: 'a/b userId required' }, { status: 400 }))
      const posA = await db.collection('positions').findOne({ userId: a })
      const posB = await db.collection('positions').findOne({ userId: b })
      if (!posA?.stationId || !posB?.stationId) {
        return cors(NextResponse.json({ available: false, message: 'Live position not shared' }))
      }
      try {
        const route = findRoute(posA.stationId, posB.stationId)
        if (!route) return cors(NextResponse.json({ available: false, message: 'No route found between current stations' }))
        return cors(NextResponse.json({
          available: true,
          fromStationId: posA.stationId,
          toStationId: posB.stationId,
          totalStops: route.totalStops,
          interchanges: route.interchanges,
          etaMin: route.timeMin,
          posUpdatedAt: posB.updatedAt,
        }))
      } catch (e) {
        return cors(NextResponse.json({ available: false, error: e.message }))
      }
    }

    // ===== AI Chat (text) =====
    if (path === '/ai/chat' && method === 'POST') {
      const { sessionId, message, language = 'English', system } = await readJson(req)
      if (!sessionId || !message) return cors(NextResponse.json({ error: 'sessionId+message required' }, { status: 400 }))
      const sysPrompt = (system || 'You are Misubi, a friendly Delhi Metro transit assistant. Help passengers with route questions, station info, train timings, fares, and platform guidance. Be concise (2-3 sentences). If you cannot resolve a complex personal or location-specific question, end your answer with the exact tag [ESCALATE_TO_COMMUNITY] so the app can offer the user to ask the community.') + ` Reply ONLY in ${language}.`
      const doc = await db.collection('ai_sessions').findOne({ sessionId })
      const history = (doc?.messages || []).slice(-10)
      const messages = [
        { role: 'system', content: sysPrompt },
        ...history.map(m => ({ role: m.role, content: m.content })),
        { role: 'user', content: message },
      ]
      try {
        const r = await fetch('https://integrations.emergentagent.com/llm/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.EMERGENT_LLM_KEY}` },
          body: JSON.stringify({ model: 'gpt-5', messages }),
        })
        if (!r.ok) {
          const err = await r.text()
          return cors(NextResponse.json({ error: 'AI request failed', detail: err }, { status: r.status }))
        }
        const data = await r.json()
        const reply = data?.choices?.[0]?.message?.content || ''
        const escalate = reply.includes('[ESCALATE_TO_COMMUNITY]')
        const cleanReply = reply.replace('[ESCALATE_TO_COMMUNITY]', '').trim()
        await db.collection('ai_sessions').updateOne(
          { sessionId },
          { $set: { sessionId, updatedAt: new Date().toISOString() }, $push: { messages: { $each: [{ role: 'user', content: message }, { role: 'assistant', content: reply }], $slice: -30 } } },
          { upsert: true }
        )
        return cors(NextResponse.json({ reply: cleanReply, escalate }))
      } catch (e) {
        return cors(NextResponse.json({ error: 'AI error', detail: e.message }, { status: 500 }))
      }
    }

    // ===== AI Vision (video frame analysis) =====
    if (path === '/ai/vision' && method === 'POST') {
      const { imageBase64, prompt, language = 'English', context = '' } = await readJson(req)
      if (!imageBase64) return cors(NextResponse.json({ error: 'imageBase64 required' }, { status: 400 }))
      const sys = `You are Misubi's live navigation assistant looking through the passenger's camera in the Delhi Metro. ${context ? `Context: ${context}.` : ''} In one short paragraph (2-3 sentences), tell the user:\n1) What metro location/signage you see (platform/concourse/coach/exit gate).\n2) If you can identify any line color or station name from signs.\n3) ONE clear direction or confirmation (e.g. "You are on the correct platform" or "Walk forward and take the escalator on your right").\nIf the image is too dark or unclear, say so and ask them to point the camera at signage. Reply ONLY in ${language}.`
      const userPrompt = prompt || 'Where am I and what should I do next?'
      // strip data: prefix if present
      const clean = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '')
      const messages = [
        { role: 'system', content: sys },
        { role: 'user', content: [
            { type: 'text', text: userPrompt },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${clean}`, detail: 'low' } },
        ]},
      ]
      try {
        const r = await fetch('https://integrations.emergentagent.com/llm/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${process.env.EMERGENT_LLM_KEY}` },
          body: JSON.stringify({ model: 'gpt-5', messages, max_completion_tokens: 1000 }),
        })
        if (!r.ok) {
          const err = await r.text()
          return cors(NextResponse.json({ error: 'Vision request failed', detail: err }, { status: r.status }))
        }
        const data = await r.json()
        const reply = data?.choices?.[0]?.message?.content || ''
        return cors(NextResponse.json({ reply }))
      } catch (e) {
        return cors(NextResponse.json({ error: 'Vision error', detail: e.message }, { status: 500 }))
      }
    }

    // ===== Push Notifications =====
    if (path === '/push/vapid' && method === 'GET') {
      return cors(NextResponse.json({ publicKey: process.env.VAPID_PUBLIC_KEY || null }))
    }
    if (path === '/push/subscribe' && method === 'POST') {
      const { userId, subscription } = await readJson(req)
      if (!userId || !subscription) return cors(NextResponse.json({ error: 'missing' }, { status: 400 }))
      await db.collection('push_subs').updateOne({ userId, endpoint: subscription.endpoint }, { $set: { userId, subscription, createdAt: new Date().toISOString() } }, { upsert: true })
      // Send a welcome push
      try {
        await webpush.sendNotification(subscription, JSON.stringify({ title: 'Misubi · Push enabled ✓', body: 'You\'ll get instant alerts for friend requests, meetups & station news.', icon: '/misubi-logo.png' }))
      } catch (_) { /* ignore */ }
      return cors(NextResponse.json({ ok: true }))
    }
    if (path === '/push/test' && method === 'POST') {
      const { userId, title, body } = await readJson(req)
      const subs = await db.collection('push_subs').find({ userId }).toArray()
      let sent = 0, failed = 0
      for (const s of subs) {
        try { await webpush.sendNotification(s.subscription, JSON.stringify({ title: title || 'Misubi test', body: body || 'Hello from Misubi 🚇', icon: '/misubi-logo.png' })); sent++ }
        catch (_) { failed++ }
      }
      return cors(NextResponse.json({ sent, failed }))
    }
    if (path === '/push/broadcast' && method === 'POST') {
      const { targetUserId, title, body, data } = await readJson(req)
      if (!targetUserId) return cors(NextResponse.json({ error: 'targetUserId required' }, { status: 400 }))
      const subs = await db.collection('push_subs').find({ userId: targetUserId }).toArray()
      let sent = 0
      for (const s of subs) {
        try { await webpush.sendNotification(s.subscription, JSON.stringify({ title, body, icon: '/misubi-logo.png', data })); sent++ }
        catch (_) { /* ignore */ }
      }
      return cors(NextResponse.json({ sent }))
    }

    // ===== Real-time chat stream (SSE) =====
    if (path === '/chat/stream' && method === 'GET') {
      const url = new URL(req.url)
      const station = url.searchParams.get('station') || null
      const encoder = new TextEncoder()
      const stream = new ReadableStream({
        async start(controller) {
          let lastTime = new Date(Date.now() - 5000)
          controller.enqueue(encoder.encode(`event: ready\ndata: ok\n\n`))
          const tick = async () => {
            try {
              const filter = station ? { station, createdAt: { $gt: lastTime.toISOString() } } : { $and: [{ $or: [{ station: null }, { station: { $exists: false } }] }, { createdAt: { $gt: lastTime.toISOString() } }] }
              const fresh = await db.collection('messages').find(filter, { projection: { _id: 0 } }).sort({ createdAt: 1 }).limit(20).toArray()
              if (fresh.length) {
                lastTime = new Date(fresh[fresh.length - 1].createdAt)
                controller.enqueue(encoder.encode(`event: messages\ndata: ${JSON.stringify(fresh)}\n\n`))
              } else {
                controller.enqueue(encoder.encode(`: ping\n\n`))
              }
            } catch (e) { /* ignore */ }
          }
          const interval = setInterval(tick, 1500)
          req.signal.addEventListener('abort', () => { clearInterval(interval); try { controller.close() } catch (_) { /* ignore */ } })
        }
      })
      return new Response(stream, { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'Access-Control-Allow-Origin': '*' } })
    }

    // ===== Paytm Sandbox Mock Payment for Video unlock =====
    if (path === '/payment/initiate' && method === 'POST') {
      const { userId, amount, purpose } = await readJson(req)
      if (!userId || !amount) return cors(NextResponse.json({ error: 'missing' }, { status: 400 }))
      const order = {
        id: uuidv4(),
        orderId: 'MSB' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(),
        userId,
        amount,
        currency: 'INR',
        purpose: purpose || 'ai_video_unlock',
        provider: 'paytm_sandbox',
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      }
      await db.collection('payments').insertOne(order)
      // Sandbox: return checkout payload
      return cors(NextResponse.json({
        orderId: order.orderId,
        amount: order.amount,
        currency: 'INR',
        provider: 'paytm_sandbox',
        checkoutUrl: `/sandbox/paytm?order=${order.orderId}`,
        message: 'Sandbox order created — testing mode only, no real charge.',
      }))
    }
    if (path === '/payment/confirm' && method === 'POST') {
      const { orderId, status } = await readJson(req)
      const order = await db.collection('payments').findOne({ orderId })
      if (!order) return cors(NextResponse.json({ error: 'order not found' }, { status: 404 }))
      const newStatus = status || 'SUCCESS'
      await db.collection('payments').updateOne({ orderId }, { $set: { status: newStatus, settledAt: new Date().toISOString() } })
      if (newStatus === 'SUCCESS') {
        const unlock = order.purpose === 'ai_video_unlock' ? { aiVideoUnlocked: true, aiVideoUnlockedAt: new Date().toISOString() } : {}
        await db.collection('users').updateOne({ id: order.userId }, { $set: unlock })
      }
      const u = await db.collection('users').findOne({ id: order.userId }, { projection: { _id: 0 } })
      return cors(NextResponse.json({ ok: true, status: newStatus, user: u }))
    }
    if (path === '/payment/status' && method === 'GET') {
      const url = new URL(req.url)
      const orderId = url.searchParams.get('orderId')
      const order = await db.collection('payments').findOne({ orderId }, { projection: { _id: 0 } })
      return cors(NextResponse.json(order || { error: 'not found' }))
    }

    if (path === '/' || path === '') {
      return cors(NextResponse.json({ ok: true, service: 'Misubi API' }))
    }

    if (path === '/metro/stations' && method === 'GET') {
      return cors(NextResponse.json(listStations()))
    }

    if (path === '/metro/lines' && method === 'GET') {
      return cors(NextResponse.json(listLines()))
    }

    if (path === '/metro/route' && method === 'GET') {
      const url = new URL(req.url)
      const from = url.searchParams.get('from')
      const to = url.searchParams.get('to')
      if (!from || !to) return cors(NextResponse.json({ error: 'from/to required' }, { status: 400 }))
      const routes = findThreeRoutes(from, to)
      if (!routes.length) return cors(NextResponse.json({ error: 'no route found' }, { status: 404 }))
      return cors(NextResponse.json({ routes }))
    }

    return cors(NextResponse.json({ error: 'not found', path }, { status: 404 }))
  } catch (e) {
    console.error('API error', e)
    return cors(NextResponse.json({ error: e.message || 'server error' }, { status: 500 }))
  }
}

export const GET = handle
export const POST = handle
export const PUT = handle
export const DELETE = handle
