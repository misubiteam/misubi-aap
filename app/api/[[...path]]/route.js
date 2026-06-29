import { NextResponse } from 'next/server'
import { MongoClient } from 'mongodb'
import { v4 as uuidv4 } from 'uuid'
import { listStations, findThreeRoutes, findRoute, listLines } from '@/lib/metro'

const MONGO_URL = process.env.MONGO_URL
const DB_NAME = process.env.DB_NAME || 'metrobuddy'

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
      const user = {
        id: uuidv4(),
        realName: body.realName || '',
        nickname: body.nickname || '',
        avatar: body.avatar || '🧑',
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
      const list = await db.collection('messages').find({}, { projection: { _id: 0 } }).sort({ createdAt: 1 }).limit(200).toArray()
      return cors(NextResponse.json(list))
    }

    if (path === '/chat/messages' && method === 'POST') {
      const body = await readJson(req)
      const msg = {
        id: uuidv4(),
        userId: body.userId,
        nickname: body.nickname,
        avatar: body.avatar,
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
      const { userId, buddyCode } = await readJson(req)
      const me = await db.collection('users').findOne({ id: userId })
      const buddy = await db.collection('users').findOne({ buddyCode: (buddyCode || '').toUpperCase() })
      if (!me || !buddy) return cors(NextResponse.json({ error: 'invalid buddy code' }, { status: 400 }))
      if (me.id === buddy.id) return cors(NextResponse.json({ error: 'cannot meet yourself' }, { status: 400 }))
      await db.collection('meetup_scans').insertOne({ id: uuidv4(), scannerId: me.id, scannedId: buddy.id, at: new Date().toISOString() })
      const reverse = await db.collection('meetup_scans').findOne({ scannerId: buddy.id, scannedId: me.id })
      if (reverse) {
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
        return cors(NextResponse.json({ mutual: true, buddyName: buddy.nickname, buddyId: buddy.id, buddyAvatar: buddy.avatar, awarded: awarded ? 20 : 0 }))
      }
      return cors(NextResponse.json({ mutual: false, buddyName: buddy.nickname, message: 'Scan registered. Waiting for ' + buddy.nickname + ' to scan you back.' }))
    }

    if (path === '/support/ticket' && method === 'POST') {
      const body = await readJson(req)
      const t = {
        id: uuidv4(),
        ticketNumber: 'MB-' + Date.now().toString(36).toUpperCase(),
        userId: body.userId,
        category: body.category,
        description: body.description,
        screenshot: body.screenshot || null,
        status: 'open',
        createdAt: new Date().toISOString(),
      }
      await db.collection('tickets').insertOne(t)
      return cors(NextResponse.json(t))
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
