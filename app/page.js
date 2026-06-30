'use client'

import { useEffect, useMemo, useRef, useState, createContext, useContext } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { toast } from 'sonner'
import QRCode from 'qrcode'
import {
  MapPin, Navigation, MessageSquare, Users, Trophy, User, Mic, Volume2,
  ThumbsUp, ThumbsDown, CheckCircle2, XCircle, MoreVertical, UserPlus, MapPinned, ShieldAlert, BellOff,
  Send, Image as ImageIcon, QrCode, Camera, ScanLine, X, ChevronRight, Shield, HelpCircle, FileText,
  Zap, Train, Sparkles, Clock, Route, Repeat, ArrowRight, LogOut, Crown, Star,
  ArrowLeftRight, ArrowUpDown, Map, Share2,
  Bot, Video, Languages, MicOff, AlertTriangle, Globe, Phone, VideoOff, Radio,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'

const API = '/api'
const TIERS = [
  { name: 'Metro Rookie', min: 0, max: 100, color: 'from-slate-400 to-slate-600', icon: '🚇' },
  { name: 'Station Scout', min: 101, max: 500, color: 'from-cyan-400 to-blue-600', icon: '🧭' },
  { name: 'Metro Expert', min: 501, max: 1500, color: 'from-violet-400 to-purple-600', icon: '⭐' },
  { name: 'Metro Navigator', min: 1501, max: 3000, color: 'from-amber-400 to-orange-600', icon: '🏆' },
  { name: 'Metro Legend', min: 3001, max: Infinity, color: 'from-pink-500 to-rose-600', icon: '👑' },
]
function tierOf(p) { return TIERS.find(t => p >= t.min && p <= t.max) || TIERS[0] }

function MisubiLogo({ size = 40, className = '' }) {
  return (
    <img src="/misubi-logo.png" alt="Misubi" style={{ width: size, height: size }} className={`rounded-xl object-cover ${className}`} />
  )
}

// ===== I18N / Language context =====
const STRINGS = {
  English: {
    routes: 'Routes', community: 'Community', friends: 'Friends', ranks: 'Ranks', you: 'You',
    askMisubi: 'Ask Misubi AI', videoCall: 'AI Video Call', sos: 'SOS', live: 'Live',
    askCommunity: 'Ask the community instead', stationCountdown: 'Station Countdown',
    languageEN: 'English', languageHI: 'हिन्दी',
    listening: 'Listening...', sayCommand: 'Say "Take me to..."',
  },
  Hindi: {
    routes: 'रूट', community: 'कम्युनिटी', friends: 'दोस्त', ranks: 'रैंक', you: 'आप',
    askMisubi: 'मिसुबि AI से पूछें', videoCall: 'AI वीडियो कॉल', sos: 'SOS', live: 'लाइव',
    askCommunity: 'समुदाय से पूछें', stationCountdown: 'स्टेशन गिनती',
    languageEN: 'English', languageHI: 'हिन्दी',
    listening: 'सुन रहा हूँ...', sayCommand: 'कहें "मुझे ले चलो..."',
  },
}
const LangCtx = createContext({ lang: 'English', setLang: () => {}, t: STRINGS.English })
function useLang() { return useContext(LangCtx) }

// ===== Floating points =====
function FloatingPoints({ events }) {
  return (
    <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center">
      <AnimatePresence>
        {events.map(e => (
          <motion.div
            key={e.id}
            initial={{ y: 0, opacity: 0, scale: 0.3 }}
            animate={{ y: -180, opacity: 1, scale: 1.4 }}
            exit={{ opacity: 0, y: -240 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
            className={`absolute text-7xl font-black drop-shadow-[0_0_24px_currentColor] ${e.delta > 0 ? 'text-emerald-400' : 'text-rose-400'}`}
            style={{ textShadow: '0 0 40px currentColor' }}
          >
            {e.delta > 0 ? '+' : ''}{e.delta}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export default function App() {
  const [user, setUser] = useState(null)
  const [tab, setTab] = useState('routes')
  const [pointEvents, setPointEvents] = useState([])
  const [legalOpen, setLegalOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [meetupOpen, setMeetupOpen] = useState(false)
  const [splashDone, setSplashDone] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [aiChatOpen, setAiChatOpen] = useState(false)
  const [aiVideoOpen, setAiVideoOpen] = useState(false)
  const [lang, setLang] = useState('English')
  const [voiceOn, setVoiceOn] = useState(false)
  const [routesTabRef, setRoutesTabRef] = useState(null) // imperative voice handle

  // Restore language preference
  useEffect(() => {
    if (typeof window === 'undefined') return
    const saved = localStorage.getItem('mb_lang')
    if (saved === 'Hindi' || saved === 'English') setLang(saved)
  }, [])
  useEffect(() => { if (typeof window !== 'undefined') localStorage.setItem('mb_lang', lang) }, [lang])

  // Splash duration
  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), 1800)
    return () => clearTimeout(t)
  }, [])

  // Handle Google auth callback from URL fragment
  useEffect(() => {
    if (typeof window === 'undefined') return
    const hash = window.location.hash
    const match = hash.match(/session_id=([^&]+)/)
    if (match) {
      setGoogleLoading(true)
      const sessionId = decodeURIComponent(match[1])
      fetch(`${API}/auth/google`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: sessionId }) })
        .then(r => r.json())
        .then(u => {
          if (u && u.id) {
            localStorage.setItem('mb_user_id', u.id)
            setUser(u)
            toast.success(`Welcome ${u.nickname}! Signed in with Google ✓`)
          } else {
            toast.error(u.error || 'Google sign-in failed')
          }
        })
        .catch(e => toast.error('Google sign-in error: ' + e.message))
        .finally(() => {
          setGoogleLoading(false)
          // Clear the hash to avoid retry
          window.history.replaceState(null, '', window.location.pathname + window.location.search)
        })
    }
  }, [])

  // load user from localStorage
  useEffect(() => {
    const id = typeof window !== 'undefined' ? localStorage.getItem('mb_user_id') : null
    if (id) {
      fetch(`${API}/users/${id}`).then(r => r.json()).then(u => { if (u) setUser(u) })
    }
  }, [])

  const refreshUser = async () => {
    if (!user) return
    const r = await fetch(`${API}/users/${user.id}`)
    const u = await r.json()
    if (u) setUser(u)
  }

  const flashPoints = (delta) => {
    const id = Math.random().toString(36).slice(2)
    setPointEvents(p => [...p, { id, delta }])
    setTimeout(() => setPointEvents(p => p.filter(e => e.id !== id)), 1700)
  }

  if (!splashDone) return <Splash />
  if (googleLoading) return <Splash subtitle="Signing you in with Google..." />
  if (!user) return (
    <LangCtx.Provider value={{ lang, setLang, t: STRINGS[lang] || STRINGS.English }}>
      <AuthFlow onDone={(u) => { localStorage.setItem('mb_user_id', u.id); setUser(u) }} onLegal={() => setLegalOpen(true)} legalOpen={legalOpen} setLegalOpen={setLegalOpen} />
    </LangCtx.Provider>
  )

  return (
    <LangCtx.Provider value={{ lang, setLang, t: STRINGS[lang] || STRINGS.English }}>
      <div className="min-h-screen pb-24 max-w-md mx-auto relative bg-gradient-to-b from-[#06060b] via-[#0a0a18] to-[#06060b]">
        <FloatingPoints events={pointEvents} />
        <TopBar user={user} onProfile={() => setTab('profile')} lang={lang} setLang={setLang} />

        <main className="px-4 pt-3">
          {tab === 'routes' && <RoutesTab user={user} flashPoints={flashPoints} refreshUser={refreshUser} />}
          {tab === 'chat' && <ChatTab user={user} flashPoints={flashPoints} refreshUser={refreshUser} />}
          {tab === 'friends' && <FriendsTab user={user} flashPoints={flashPoints} refreshUser={refreshUser} openMeetup={() => setMeetupOpen(true)} />}
          {tab === 'leaderboard' && <LeaderboardTab user={user} />}
          {tab === 'rewards' && <RewardsTab user={user} />}
          {tab === 'profile' && <ProfileTab user={user} setUser={setUser} onLogout={() => { localStorage.removeItem('mb_user_id'); setUser(null) }} openLegal={() => setLegalOpen(true)} openHelp={() => setHelpOpen(true)} openMeetup={() => setMeetupOpen(true)} />}
        </main>

        {/* Floating AI + Video + SOS dock */}
        <FloatingActionDock onAi={() => setAiChatOpen(true)} onVideo={() => setAiVideoOpen(true)} user={user} />

        <BottomNav tab={tab} setTab={setTab} />
        <LegalModal open={legalOpen} onClose={() => setLegalOpen(false)} />
        <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} user={user} />
        <MeetupModal open={meetupOpen} onClose={() => setMeetupOpen(false)} user={user} flashPoints={flashPoints} refreshUser={refreshUser} />
        <AiChatModal open={aiChatOpen} onClose={() => setAiChatOpen(false)} user={user} onEscalate={() => { setAiChatOpen(false); setTab('chat') }} />
        <AiVideoModal open={aiVideoOpen} onClose={() => setAiVideoOpen(false)} user={user} setUser={setUser} />
      </div>
    </LangCtx.Provider>
  )
}

// ============== SPLASH ==============
function Splash({ subtitle }) {
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#06060b] via-[#0a0918] to-[#06060b] z-50">
      <motion.div
        initial={{ scale: 0, opacity: 0, rotate: -180 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ duration: 0.9, type: 'spring', stiffness: 100 }}
        className="relative"
      >
        <motion.div
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
          className="w-44 h-44 rounded-full overflow-hidden ring-4 ring-cyan-400/30 shadow-[0_0_120px_rgba(0,229,255,0.35)]"
          style={{ backgroundImage: 'url(/misubi-logo.png)', backgroundSize: 'cover', backgroundPosition: 'center' }}
        />
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-[-12px] rounded-full border-2 border-dashed border-pink-400/40"
        />
      </motion.div>
      <motion.h1 initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className="mt-8 text-4xl font-black bg-gradient-to-r from-blue-400 via-pink-400 to-orange-400 bg-clip-text text-transparent">Misubi</motion.h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-2 text-xs text-slate-400">{subtitle || 'Smart metro · Real community'}</motion.p>
    </div>
  )
}

// ============== AUTH FLOW ==============
function AuthFlow({ onDone, onLegal, legalOpen, setLegalOpen }) {
  const [mode, setMode] = useState('login') // 'login' or 'signup'
  const [profileStep, setProfileStep] = useState(null) // user object pending avatar selection
  const [forgotOpen, setForgotOpen] = useState(false)
  // login
  const [loginNick, setLoginNick] = useState('')
  const [loginName, setLoginName] = useState('')
  const [loginPwd, setLoginPwd] = useState('')
  // signup
  const [suName, setSuName] = useState('')
  const [suEmail, setSuEmail] = useState('')
  const [suPwd, setSuPwd] = useState('')
  const [suPwd2, setSuPwd2] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)

  const login = async () => {
    if (!loginNick.trim() || !loginPwd.trim()) return toast.error('Enter nickname and password')
    setLoading(true)
    const r = await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname: loginNick.trim(), password: loginPwd, realName: loginName.trim() }) })
    setLoading(false)
    if (!r.ok) { const e = await r.json(); return toast.error(e.error || 'Login failed') }
    const u = await r.json()
    onDone(u); toast.success(`Welcome back, ${u.nickname}!`)
  }

  const signup = async () => {
    if (!suName.trim() || !suEmail.trim() || !suPwd) return toast.error('Fill all fields')
    if (suPwd !== suPwd2) return toast.error('Passwords do not match')
    if (!agreed) return toast.error('Please agree to Terms & Conditions')
    setLoading(true)
    const r = await fetch(`${API}/auth/signup`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ realName: suName.trim(), email: suEmail.trim().toLowerCase(), password: suPwd, agreedTerms: true }) })
    setLoading(false)
    if (!r.ok) { const e = await r.json(); return toast.error(e.error || 'Signup failed') }
    const u = await r.json()
    setProfileStep(u)
  }

  const googleSignIn = () => {
    const redirect = encodeURIComponent(window.location.origin + '/')
    window.location.href = `https://auth.emergentagent.com/?redirect=${redirect}`
  }

  // Profile setup step (after signup)
  if (profileStep) {
    return <ProfileSetupStep user={profileStep} onDone={onDone} />
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#06060b] via-[#0b0a25] to-[#06060b]">
      <LegalModal open={legalOpen} onClose={() => setLegalOpen(false)} />
      <ForgotModal open={forgotOpen} onClose={() => setForgotOpen(false)} />
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="inline-block mb-3">
            <div className="w-24 h-24 rounded-full overflow-hidden ring-2 ring-cyan-400/30 shadow-[0_0_60px_rgba(0,229,255,0.4)]" style={{ backgroundImage: 'url(/misubi-logo.png)', backgroundSize: 'cover', backgroundPosition: 'center' }} />
          </motion.div>
          <h1 className="text-3xl font-black bg-gradient-to-r from-blue-400 via-pink-400 to-orange-400 bg-clip-text text-transparent">Misubi</h1>
          <p className="text-slate-400 text-xs mt-1">Smart metro · Real community</p>
        </div>

        <Card className="bg-white/5 border-white/10 backdrop-blur-xl p-6 space-y-4">
          {/* Tab toggle */}
          <div className="grid grid-cols-2 bg-black/40 rounded-xl p-1 gap-1">
            <button onClick={() => setMode('login')} className={`py-2 rounded-lg text-sm font-bold transition ${mode === 'login' ? 'bg-gradient-to-r from-blue-500 to-pink-500 text-white' : 'text-slate-400'}`}>Log In</button>
            <button onClick={() => setMode('signup')} className={`py-2 rounded-lg text-sm font-bold transition ${mode === 'signup' ? 'bg-gradient-to-r from-blue-500 to-pink-500 text-white' : 'text-slate-400'}`}>Sign Up</button>
          </div>

          {mode === 'login' ? (
            <div className="space-y-3">
              <Field label="Your Name" value={loginName} onChange={setLoginName} placeholder="Aarav Sharma" />
              <Field label="Your Nickname" value={loginNick} onChange={setLoginNick} placeholder="MetroNinja" />
              <Field label="Password" value={loginPwd} onChange={setLoginPwd} placeholder="••••••••" type="password" />
              <button onClick={() => setForgotOpen(true)} className="text-[11px] text-cyan-300 underline self-end">Forgot password?</button>
              <Button onClick={login} disabled={loading} className="w-full bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white font-bold h-11">
                {loading ? 'Signing in...' : 'Log In'}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Field label="Full Name" value={suName} onChange={setSuName} placeholder="Aarav Sharma" />
              <Field label="Email" value={suEmail} onChange={setSuEmail} placeholder="you@email.com" type="email" />
              <Field label="Password" value={suPwd} onChange={setSuPwd} placeholder="At least 6 characters" type="password" />
              <Field label="Confirm Password" value={suPwd2} onChange={setSuPwd2} placeholder="Re-enter password" type="password" />
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
                <Checkbox id="agree" checked={agreed} onCheckedChange={setAgreed} className="mt-0.5 border-amber-400" />
                <label htmlFor="agree" className="text-[11px] leading-snug text-slate-200 cursor-pointer">
                  I agree to the <button type="button" onClick={() => setLegalOpen(true)} className="text-cyan-300 underline">Terms &amp; Privacy</button>
                </label>
              </div>
              <Button onClick={signup} disabled={loading || !agreed} className="w-full bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white font-bold h-11 disabled:opacity-40">
                {loading ? 'Creating account...' : 'Sign Up'}
              </Button>
            </div>
          )}

          <div className="relative flex items-center gap-3 my-2">
            <div className="flex-1 h-px bg-white/10" />
            <div className="text-[10px] text-slate-500 uppercase tracking-wider">or</div>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <button onClick={googleSignIn} className="w-full h-12 bg-white text-slate-900 font-bold rounded-md flex items-center justify-center gap-3 hover:bg-slate-100 transition shadow-lg">
            <GoogleIcon /> Log in with Google
          </button>
        </Card>
        <p className="text-center text-xs text-slate-500 mt-4">All data is end-to-end private. Points have no monetary value.</p>
      </div>
    </div>
  )
}

function Field({ label, value, onChange, placeholder, type = 'text' }) {
  return (
    <div>
      <label className="text-[10px] uppercase tracking-wider text-slate-400">{label}</label>
      <Input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} className="bg-black/40 border-white/10 mt-1" />
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.4 6.1 29.5 4 24 4C12.9 4 4 12.9 4 24s8.9 20 20 20s20-8.9 20-20c0-1.2-.1-2.3-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 16 18.9 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34.4 6.1 29.5 4 24 4C16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.4 0 10.3-2.1 13.9-5.4l-6.4-5.3c-2 1.5-4.7 2.7-7.5 2.7c-5.2 0-9.6-3.3-11.3-8L6.1 32.7C9.4 39.6 16.1 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.2 4.3-4.1 5.8l6.4 5.3C41.7 36 44 30.5 44 24c0-1.2-.1-2.3-.4-3.5z"/>
    </svg>
  )
}

function ForgotModal({ open, onClose }) {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const submit = async () => {
    await fetch(`${API}/auth/forgot`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) })
    setSent(true)
    setTimeout(() => { setSent(false); setEmail(''); onClose() }, 1800)
  }
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md">
        <DialogHeader><DialogTitle>Forgot Password</DialogTitle></DialogHeader>
        {sent ? (
          <div className="text-center py-6"><CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2" /><div className="text-sm">Reset link sent (if account exists).</div></div>
        ) : (
          <div className="space-y-3">
            <Field label="Registered Email" value={email} onChange={setEmail} placeholder="you@email.com" type="email" />
            <Button onClick={submit} disabled={!email} className="w-full bg-cyan-400 text-black font-bold">Send Reset Link</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ============== PROFILE SETUP (after signup) ==============
function ProfileSetupStep({ user, onDone }) {
  const [avatar, setAvatar] = useState(user.avatar || '🧑')
  const [photo, setPhoto] = useState(user.photo || null)
  const [nickname, setNickname] = useState(user.nickname || '')
  const [saving, setSaving] = useState(false)
  const fileRef = useRef(null)
  const avatars = ['🧑', '👩', '🧔', '👨‍🦱', '👩‍🦰', '🧑‍🚀', '🦸', '🧝', '🧞', '🐱', '🐯', '🦊', '🐼', '🐸', '🦉', '🚇']

  const onFile = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    const dataUrl = await compressImageToDataUrl(f, 400, 100)
    setPhoto(dataUrl); setAvatar('🖼️')
    toast.success('Custom photo set')
  }

  const save = async () => {
    setSaving(true)
    const r = await fetch(`${API}/users/${user.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ avatar, photo, nickname }) })
    const u = await r.json()
    setSaving(false)
    onDone(u); toast.success(`Welcome, ${u.nickname}! 🚇`)
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-br from-[#06060b] via-[#0b0a25] to-[#06060b]">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <h1 className="text-2xl font-black">Set up your profile</h1>
          <p className="text-slate-400 text-xs mt-1">Choose how you appear in community chats</p>
        </div>
        <Card className="bg-white/5 border-white/10 backdrop-blur-xl p-6 space-y-4">
          <div className="flex justify-center">
            <div className="relative">
              <AvatarDisplay avatar={avatar} photo={photo} size={96} />
              <button onClick={() => fileRef.current?.click()} className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-cyan-400 text-black flex items-center justify-center shadow-lg hover:bg-cyan-500">
                <Camera className="w-4 h-4" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
            </div>
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-slate-400">Nickname</label>
            <Input value={nickname} onChange={e => setNickname(e.target.value)} className="bg-black/40 border-white/10 mt-1" />
          </div>
          <div>
            <label className="text-[10px] uppercase tracking-wider text-slate-400">Or pick an emoji avatar</label>
            <div className="grid grid-cols-8 gap-2 mt-2">
              {avatars.map(a => (
                <button key={a} type="button" onClick={() => { setAvatar(a); setPhoto(null) }} className={`text-2xl rounded-xl aspect-square flex items-center justify-center transition-all ${avatar === a && !photo ? 'bg-cyan-400/30 ring-2 ring-cyan-400 scale-110' : 'bg-black/40 hover:bg-white/10'}`}>{a}</button>
              ))}
            </div>
          </div>
          <Button onClick={save} disabled={saving} className="w-full bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white font-bold h-12">{saving ? 'Saving...' : 'Continue →'}</Button>
        </Card>
      </div>
    </div>
  )
}

function AvatarDisplay({ avatar, photo, size = 32, className = '' }) {
  if (photo) {
    return <img src={photo} alt="avatar" style={{ width: size, height: size }} className={`rounded-full object-cover ring-2 ring-white/20 ${className}`} />
  }
  return <span style={{ fontSize: size * 0.7 }} className={`inline-flex items-center justify-center rounded-full bg-white/10 ${className}`}>{avatar}</span>
}

async function compressImageToDataUrl(file, maxDim = 800, targetKB = 100) {
  return new Promise((resolve) => {
    const img = new Image()
    const reader = new FileReader()
    reader.onload = e => { img.src = e.target.result }
    img.onload = () => {
      const canvas = document.createElement('canvas')
      let { width, height } = img
      if (width > height && width > maxDim) { height *= maxDim / width; width = maxDim }
      else if (height > maxDim) { width *= maxDim / height; height = maxDim }
      canvas.width = width; canvas.height = height
      canvas.getContext('2d').drawImage(img, 0, 0, width, height)
      let q = 0.8
      let d = canvas.toDataURL('image/jpeg', q)
      while (d.length > targetKB * 1024 && q > 0.1) { q -= 0.1; d = canvas.toDataURL('image/jpeg', q) }
      resolve(d)
    }
    reader.readAsDataURL(file)
  })
}

// ============== TOP BAR ==============
function TopBar({ user, onProfile, lang, setLang }) {
  const tier = tierOf(user.points || 0)
  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#06060b]/80 border-b border-white/5 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <MisubiLogo size={38} />
        <div>
          <div className="text-sm font-black tracking-tight bg-gradient-to-r from-blue-400 via-pink-400 to-orange-400 bg-clip-text text-transparent">Misubi</div>
          <div className="text-[10px] text-slate-400 -mt-0.5">smart metro · live</div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button onClick={() => setLang(lang === 'English' ? 'Hindi' : 'English')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[10px] font-bold hover:bg-white/10" title="Toggle language">
          <Globe className="w-3 h-3 text-cyan-300" />
          {lang === 'English' ? 'EN' : 'हि'}
        </button>
        <button onClick={onProfile} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10">
          <div className={`text-xs font-bold bg-gradient-to-r ${tier.color} bg-clip-text text-transparent`}>{user.points || 0} pts</div>
          <AvatarDisplay avatar={user.avatar} photo={user.photo} size={28} />
        </button>
      </div>
    </header>
  )
}

// ============== BOTTOM NAV ==============
function BottomNav({ tab, setTab }) {
  const items = [
    { id: 'routes', icon: Navigation, label: 'Routes' },
    { id: 'chat', icon: MessageSquare, label: 'Community' },
    { id: 'friends', icon: Users, label: 'Friends' },
    { id: 'leaderboard', icon: LeaderIcon, label: 'Ranks' },
    { id: 'rewards', icon: Crown, label: 'Rewards' },
    { id: 'profile', icon: User, label: 'You' },
  ]
  return (
    <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md z-40 bg-[#06060b]/95 backdrop-blur-xl border-t border-white/10">
      <div className="grid grid-cols-6">
        {items.map(({ id, icon: Icon, label }) => {
          const active = tab === id
          return (
            <button key={id} onClick={() => setTab(id)} className={`flex flex-col items-center gap-1 py-3 transition-colors ${active ? 'text-cyan-300' : 'text-slate-500'}`}>
              <div className={`relative ${active ? 'drop-shadow-[0_0_12px_rgba(0,229,255,0.7)]' : ''}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-[9px] font-medium">{label}</span>
              {active && <motion.div layoutId="navdot" className="absolute top-0 w-8 h-0.5 bg-cyan-400 rounded-full" />}
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function LeaderIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 21h18"/>
      <path d="M5 21V13h4v8"/>
      <path d="M10 21V9h4v12"/>
      <path d="M15 21V5h4v16"/>
      <circle cx="7" cy="11" r="1"/>
      <circle cx="12" cy="7" r="1"/>
      <circle cx="17" cy="3" r="1"/>
    </svg>
  )
}

// ============== ROUTES TAB ==============
function RoutesTab({ user, flashPoints, refreshUser }) {
  const [stations, setStations] = useState([])
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [routes, setRoutes] = useState(null)
  const [activeRoute, setActiveRoute] = useState(null)
  const [loading, setLoading] = useState(false)
  const [routeKind, setRouteKind] = useState('shortest')
  const [direction, setDirection] = useState('route') // 'route' or 'return'
  const [mapOpen, setMapOpen] = useState(false)

  useEffect(() => {
    fetch(`${API}/metro/stations`).then(r => r.json()).then(setStations)
  }, [])

  const generateRoutes = async (overrideFrom, overrideTo) => {
    const f = overrideFrom ?? from
    const t = overrideTo ?? to
    if (!f || !t || f === t) return toast.error('Please choose distinct stations')
    setLoading(true)
    const r = await fetch(`${API}/metro/route?from=${f}&to=${t}`)
    const data = await r.json()
    setLoading(false)
    if (data.error) return toast.error(data.error)
    setRoutes(data.routes)
    setRouteKind('shortest')
  }

  const swap = () => {
    const nf = to, nt = from
    setFrom(nf); setTo(nt)
    if (routes) generateRoutes(nf, nt)
  }

  const toggleDirection = (val) => {
    if (val === direction) return
    setDirection(val)
    if (from && to) {
      const nf = to, nt = from
      setFrom(nf); setTo(nt)
      if (routes) generateRoutes(nf, nt)
    }
  }

  const share = async () => {
    if (!routes) return
    const fromName = stations.find(s => s.id === from)?.name
    const toName = stations.find(s => s.id === to)?.name
    const r = routes.find(x => x.kind === routeKind) || routes[0]
    const stops = r.segments.flatMap(s => s.stops.map(x => x.name)).filter((v, i, a) => a.indexOf(v) === i)
    const text = `🚇 Misubi Route\n${fromName} → ${toName}\n⏱ ${r.timeMin} min · 💰 ₹${r.fare} · 🔁 ${r.interchanges} change(s)\n${stops.join(' → ')}`
    if (navigator.share) {
      try { await navigator.share({ title: 'Misubi Route', text }); return } catch (_) { /* fallback to clipboard */ }
    }
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Route copied to clipboard')
    } catch {
      toast.error('Share not supported')
    }
  }

  if (activeRoute) return <ActiveJourney route={activeRoute} onExit={() => setActiveRoute(null)} flashPoints={flashPoints} user={user} refreshUser={refreshUser} stations={stations} />

  const fromName = stations.find(s => s.id === from)?.name
  const toName = stations.find(s => s.id === to)?.name
  const selectedRoute = routes?.find(r => r.kind === routeKind) || routes?.[0]

  return (
    <div className="space-y-4 pt-2">
      {/* Red banner header like Delhi Metro */}
      {fromName && toName && routes && (
        <div className="-mx-4 px-4 py-3 bg-gradient-to-r from-rose-600 to-red-700 text-white font-bold shadow-lg flex items-center justify-between">
          <div className="text-sm">{fromName} to {toName}</div>
          <button onClick={swap} className="text-[10px] bg-white/20 hover:bg-white/30 px-2 py-1 rounded-md font-bold flex items-center gap-1">
            <ArrowLeftRight className="w-3 h-3" /> Swap
          </button>
        </div>
      )}

      <Card className="p-4 bg-gradient-to-br from-white/5 to-white/[0.02] border-white/10">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-lg font-bold">Misubi Route Planner</h2>
          </div>
          <VoiceCommandButton stations={stations} onMatch={(fId, tId) => { setFrom(fId); setTo(tId); generateRoutes(fId, tId) }} />
        </div>
        <div className="space-y-3">
          <StationSelect label="From" icon={<MapPin className="w-5 h-5 text-emerald-400" />} stations={stations} value={from} onChange={setFrom} placeholder="Current station" />
          <div className="flex justify-center -my-1">
            <button onClick={swap} className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 transition-transform hover:rotate-180 duration-300" title="Swap from / to">
              <ArrowUpDown className="w-4 h-4 text-cyan-300" />
            </button>
          </div>
          <StationSelect label="To" icon={<MapPinned className="w-5 h-5 text-rose-400" />} stations={stations} value={to} onChange={setTo} placeholder="Destination station" />

          {/* Action bar - Route / Return / Map / Share */}
          <div className="grid grid-cols-4 gap-2">
            <button onClick={() => toggleDirection('route')} className={`px-2 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${direction === 'route' ? 'bg-cyan-500 text-black' : 'bg-white/5 text-slate-300 border border-white/10'}`}>
              <span className={`w-2.5 h-2.5 rounded-full inline-block ${direction === 'route' ? 'bg-black' : 'bg-cyan-400/40'}`} />
              Route
            </button>
            <button onClick={() => toggleDirection('return')} className={`px-2 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${direction === 'return' ? 'bg-cyan-500 text-black' : 'bg-white/5 text-slate-300 border border-white/10'}`}>
              <span className={`w-2.5 h-2.5 rounded-full inline-block ${direction === 'return' ? 'bg-black' : 'bg-cyan-400/40'}`} />
              Return
            </button>
            <button onClick={() => setMapOpen(true)} className="px-2 py-2 rounded-lg text-xs font-bold bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10 flex items-center justify-center gap-1.5">
              <Map className="w-3.5 h-3.5" /> Map
            </button>
            <button onClick={share} disabled={!routes} className="px-2 py-2 rounded-lg text-xs font-bold bg-white/5 text-slate-200 border border-white/10 hover:bg-white/10 flex items-center justify-center gap-1.5 disabled:opacity-40">
              <Share2 className="w-3.5 h-3.5" /> Share
            </button>
          </div>

          <Button onClick={() => generateRoutes()} disabled={loading} className="w-full bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white font-bold h-11">
            <Navigation className="w-4 h-4 mr-2" /> {loading ? 'Finding routes...' : 'Find Routes'}
          </Button>
        </div>
      </Card>

      {routes && selectedRoute && (
        <>
          {/* Route variant tabs */}
          <div className="grid grid-cols-3 gap-2">
            {routes.map((r, idx) => {
              const labels = { shortest: 'Shortest', least: 'Least Changes', longest: 'Longest' }
              const active = routeKind === r.kind
              return (
                <button key={`route-${idx}-${r.kind}`} onClick={() => setRouteKind(r.kind)} className={`px-2 py-2 rounded-xl text-xs font-bold transition-all ${active ? 'bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white' : 'bg-white/5 text-slate-300 border border-white/10'}`}>
                  <div>{labels[r.kind]}</div>
                  <div className="text-[10px] opacity-80 font-normal">{r.timeMin}m · {r.interchanges} chg</div>
                </button>
              )
            })}
          </div>

          {/* Fare / Time / First / Last summary table */}
          <Card className="overflow-hidden bg-white/5 border-white/10">
            <table className="w-full text-sm">
              <tbody>
                <SummaryRow label="Fare" value={`DMRC Rs. ${selectedRoute.fare}`} />
                <SummaryRow label="Time" value={`${String(Math.floor(selectedRoute.timeMin/60)).padStart(1,'0')}:${String(selectedRoute.timeMin%60).padStart(2,'0')}`} />
                <SummaryRow label="First" value={selectedRoute.firstTrain} />
                <SummaryRow label="Last" value={selectedRoute.lastTrain} />
                <SummaryRow label="Stations" value={`${selectedRoute.totalStops + 1} · ${selectedRoute.interchanges} interchange${selectedRoute.interchanges !== 1 ? 's' : ''}`} />
              </tbody>
            </table>
          </Card>

          {/* Vertical route with colored line per segment */}
          <Card className="p-4 bg-white/[0.03] border-white/10">
            <RouteVertical route={selectedRoute} />
            <Button onClick={() => setActiveRoute(selectedRoute)} className="w-full mt-4 bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white font-bold h-12 shadow-lg shadow-pink-500/30">
              <Zap className="w-4 h-4 mr-2" /> Active Route
            </Button>
          </Card>
        </>
      )}

      {!routes && !loading && (
        <div className="text-center text-slate-500 text-sm py-12">
          <Train className="w-12 h-12 mx-auto text-slate-700 mb-2" />
          Pick your stations to see routes from live Delhi Metro network
          <div className="text-[10px] mt-2 text-slate-600">{stations.length} stations · 10 lines available</div>
        </div>
      )}

      <MetroMapModal open={mapOpen} onClose={() => setMapOpen(false)} highlightFrom={from} highlightTo={to} />
    </div>
  )
}

function SummaryRow({ label, value }) {
  return (
    <tr className="border-b border-white/5 last:border-0">
      <td className="px-4 py-2.5 text-slate-400 text-xs uppercase tracking-wider w-1/3">{label}</td>
      <td className="px-4 py-2.5 font-bold text-white">{value}</td>
    </tr>
  )
}

function StationSelect({ label, icon, stations, value, onChange, placeholder }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const selected = stations.find(s => s.id === value)
  const filtered = query ? stations.filter(s => s.name.toLowerCase().includes(query.toLowerCase())).slice(0, 50) : stations.slice(0, 50)
  return (
    <div className="flex items-center gap-3">
      {icon}
      <div className="flex-1 relative">
        <button type="button" onClick={() => setOpen(true)} className="w-full text-left bg-black/40 border border-white/10 rounded-md px-3 py-2 text-sm flex items-center justify-between">
          <span className={selected ? '' : 'text-slate-500'}>{selected ? selected.name : placeholder}</span>
          <ChevronRight className="w-4 h-4 text-slate-500 rotate-90" />
        </button>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md">
            <DialogHeader><DialogTitle>{label} — Pick a station</DialogTitle></DialogHeader>
            <Input autoFocus placeholder="Search stations..." value={query} onChange={e => setQuery(e.target.value)} className="bg-black/40 border-white/10" />
            <div className="max-h-[50vh] overflow-y-auto -mx-2">
              {filtered.map(s => (
                <button key={s.id} onClick={() => { onChange(s.id); setOpen(false); setQuery('') }} className="w-full text-left px-3 py-2.5 hover:bg-white/10 rounded text-sm">{s.name}</button>
              ))}
              {filtered.length === 0 && <div className="text-center text-slate-500 py-4 text-sm">No stations found</div>}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

function RouteVertical({ route }) {
  const ROW_H = 40 // px per station row
  const DOT_INNER = 14
  const DOT_EDGE = 20
  return (
    <div className="space-y-0">
      {route.segments.map((seg, segIdx) => (
        <div key={segIdx}>
          <div className="flex items-stretch">
            {/* Line label column */}
            <div className="w-28 pr-3 pt-2 text-right shrink-0">
              <div className="text-[10px] font-bold uppercase leading-tight" style={{ color: seg.hex }}>↳ {seg.name}</div>
              <div className="text-[9px] text-slate-400 mt-0.5 leading-tight">{seg.desc}</div>
              <div className="text-[9px] text-slate-500 mt-1">{seg.stops.length - 1} stops</div>
            </div>
            {/* Track + stations column */}
            <div className="flex-1 relative" style={{ minHeight: seg.stops.length * ROW_H }}>
              {/* Continuous colored track running through dot centers */}
              <div
                className="absolute"
                style={{
                  backgroundColor: seg.hex,
                  left: DOT_EDGE / 2 - 3, // center the 6px bar on the 20px edge dot center
                  top: ROW_H / 2,
                  height: (seg.stops.length - 1) * ROW_H,
                  width: 6,
                  borderRadius: 3,
                  boxShadow: `0 0 12px ${seg.hex}aa, inset 0 0 4px rgba(255,255,255,0.25)`,
                }}
              />
              {seg.stops.map((stop, i) => {
                const isEdge = i === 0 || i === seg.stops.length - 1
                const dot = isEdge ? DOT_EDGE : DOT_INNER
                return (
                  <div key={i} className="relative flex items-center gap-3" style={{ height: ROW_H }}>
                    <div
                      className="rounded-full shrink-0 z-10 ring-2 ring-[#06060b]"
                      style={{
                        width: dot,
                        height: dot,
                        backgroundColor: '#06060b',
                        border: `4px solid ${seg.hex}`,
                        marginLeft: (DOT_EDGE - dot) / 2, // align centers
                        boxShadow: `0 0 12px ${seg.hex}cc`,
                      }}
                    />
                    <span className={`text-sm ${isEdge ? 'font-bold text-white' : 'font-medium text-slate-200'}`}>{stop.name}</span>
                  </div>
                )
              })}
            </div>
          </div>
          {segIdx < route.segments.length - 1 && (
            <div className="ml-28 pl-1 my-1 flex items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold text-amber-200">
                <Repeat className="w-3 h-3" /> Change Train
              </div>
              <div className="flex-1 h-px bg-amber-500/30" />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ============== ACTIVE JOURNEY (Google Maps style) ==============
function ActiveJourney({ route, onExit, flashPoints, user, refreshUser, stations }) {
  // Flatten all stops in order; mark interchanges
  const allStops = []
  route.segments.forEach((seg, sIdx) => {
    seg.stops.forEach((stop, i) => {
      if (sIdx > 0 && i === 0 && allStops[allStops.length - 1]?.id === stop.id) {
        allStops[allStops.length - 1] = { ...allStops[allStops.length - 1], interchange: true, nextLine: seg.line, nextHex: seg.hex, nextName: seg.name }
        return
      }
      allStops.push({ id: stop.id, name: stop.name, line: seg.line, hex: seg.hex, lineName: seg.name })
    })
  })
  const destName = allStops[allStops.length - 1]?.name
  const totalStops = allStops.length

  const [idx, setIdx] = useState(0)
  const [alerted, setAlerted] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [showAlert, setShowAlert] = useState(false)
  const [paused, setPaused] = useState(false)
  const intervalRef = useRef(null)

  const speak = (text, loud = false) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return
    const u = new SpeechSynthesisUtterance(text)
    u.volume = 1
    u.rate = loud ? 0.95 : 1
    u.pitch = loud ? 1.2 : 1
    window.speechSynthesis.cancel()
    window.speechSynthesis.speak(u)
  }

  useEffect(() => {
    speak(`Starting your journey to ${destName}. Have a safe ride.`)
    intervalRef.current = setInterval(() => {
      if (paused) return
      setIdx(i => {
        const next = i + 1
        if (next === allStops.length - 1 && !alerted) {
          setAlerted(true)
          setShowAlert(true)
          speak(`Attention! Next station is ${destName}. Please prepare to alight. Repeat: Next station ${destName}.`, true)
          setTimeout(() => setShowAlert(false), 5000)
        }
        if (next >= allStops.length) {
          clearInterval(intervalRef.current)
          handleComplete()
          return allStops.length - 1
        }
        const cur = allStops[next]
        if (allStops[next - 1]?.interchange) {
          speak(`Now changing to ${cur.lineName}. Boarding train toward ${destName}.`)
        } else {
          speak(`Approaching ${cur.name}`)
        }
        return next
      })
    }, 3500)
    return () => clearInterval(intervalRef.current)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused])

  const handleComplete = async () => {
    setCompleted(true)
    speak('You have arrived at your destination. Plus five points awarded. Well done!', true)
    await fetch(`${API}/users/points`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, delta: 5, reason: 'journey_complete' }) })
    flashPoints(5)
    refreshUser()
  }

  const current = allStops[idx]
  const next = allStops[idx + 1]
  const remaining = totalStops - idx - 1
  const progress = ((idx + 1) / totalStops) * 100
  const etaMin = Math.max(1, Math.round(remaining * 2.5))
  const isInterchange = current?.interchange

  // Build turn-by-turn instruction
  let instructionText = ''
  let instructionSub = ''
  if (completed) {
    instructionText = 'You have arrived!'; instructionSub = `Destination: ${destName}`
  } else if (isInterchange && current.nextName) {
    instructionText = `Change train: ${current.nextName}`
    instructionSub = `Board the ${current.nextName} toward ${destName}`
  } else if (idx === allStops.length - 2) {
    instructionText = `Prepare to alight`
    instructionSub = `Next station: ${destName}`
  } else if (next) {
    instructionText = `Continue on ${current.lineName}`
    instructionSub = `Next: ${next.name}`
  } else {
    instructionText = `Departing ${current?.name}`
    instructionSub = `Heading to ${destName}`
  }

  return (
    <div className="space-y-3 pt-2">
      {/* Top Google Maps style instruction card */}
      <motion.div initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-4 py-4" style={{ background: `linear-gradient(135deg, ${current?.hex || '#3b82f6'} 0%, ${(next?.hex || current?.hex || '#8b5cf6')} 100%)` }}>
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-full bg-white/25 flex items-center justify-center flex-shrink-0 backdrop-blur">
              {isInterchange ? <Repeat className="w-6 h-6 text-white" /> : completed ? <CheckCircle2 className="w-6 h-6 text-white" /> : <ArrowRight className="w-6 h-6 text-white" />}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[10px] uppercase font-bold text-white/80 tracking-wider">{completed ? 'Arrived' : isInterchange ? 'Change train' : 'In transit'}</div>
              <div className="text-lg font-black text-white leading-tight">{instructionText}</div>
              <div className="text-xs text-white/90 mt-0.5">{instructionSub}</div>
            </div>
            <button onClick={onExit} className="text-white/70 hover:text-white p-1"><X className="w-4 h-4" /></button>
          </div>
        </div>
        <div className="bg-black/60 backdrop-blur px-4 py-3 flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5"><Clock className="w-3 h-3 text-cyan-300" /><span className="font-bold text-white">{etaMin} min</span><span className="text-slate-400">ETA</span></div>
          <div className="flex items-center gap-1.5"><MapPinned className="w-3 h-3 text-rose-300" /><span className="font-bold text-white">{remaining}</span><span className="text-slate-400">stops left</span></div>
          <div className="flex items-center gap-1.5"><Volume2 className={`w-3 h-3 ${paused ? 'text-slate-500' : 'text-emerald-400 animate-pulse'}`} /><button onClick={() => setPaused(p => !p)} className="font-bold text-white underline">{paused ? 'Resume' : 'Pause'}</button></div>
        </div>
        {/* Progress bar */}
        <div className="h-1.5 bg-white/10">
          <motion.div className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-blue-500" animate={{ width: `${progress}%` }} transition={{ duration: 0.5 }} />
        </div>
      </motion.div>

      {/* "Now at" big card */}
      <Card className="p-4 bg-gradient-to-br from-white/10 to-white/[0.02] border-white/10">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase text-slate-400">You are at</div>
            <div className="text-2xl font-black mt-0.5">{current?.name}</div>
            <div className="text-[10px] mt-1 font-bold" style={{ color: current?.hex }}>● {current?.lineName}</div>
          </div>
          <motion.div animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 1.4, repeat: Infinity }} className="w-16 h-16 rounded-full flex items-center justify-center" style={{ backgroundColor: (current?.hex || '#3b82f6') + '33', border: `3px solid ${current?.hex || '#3b82f6'}` }}>
            <Train className="w-8 h-8" style={{ color: current?.hex || '#3b82f6' }} />
          </motion.div>
        </div>
      </Card>

      {/* Upcoming stations list */}
      <div className="space-y-1">
        <div className="text-[10px] uppercase text-slate-400 font-bold mt-2">Journey timeline</div>
        {allStops.map((s, i) => {
          const passed = i < idx
          const cur = i === idx
          const isDest = i === allStops.length - 1
          return (
            <motion.div key={i} animate={{ scale: cur ? 1.02 : 1 }} className={`flex items-center gap-3 p-2.5 rounded-xl transition-all ${cur ? 'bg-cyan-400/15 ring-1 ring-cyan-400/50' : passed ? 'opacity-40' : 'bg-white/5'}`}>
              <div className="w-4 h-4 rounded-full flex-shrink-0 border-2" style={{ backgroundColor: passed ? s.hex : '#06060b', borderColor: s.hex, boxShadow: cur ? `0 0 16px ${s.hex}` : 'none' }} />
              <div className="flex-1 font-medium text-sm">{s.name}</div>
              {s.interchange && <Badge className="bg-amber-500/20 text-amber-300 border-amber-500/40 text-[9px]">⇄ Change</Badge>}
              {isDest && <Badge className="bg-rose-500/20 text-rose-300 border-rose-500/40 text-[9px]">Destination</Badge>}
              {cur && <Volume2 className="w-3.5 h-3.5 text-cyan-300 animate-pulse" />}
            </motion.div>
          )
        })}
      </div>

      <AnimatePresence>
        {showAlert && (
          <motion.div initial={{ y: -100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -100, opacity: 0 }} className="fixed top-20 left-4 right-4 max-w-md mx-auto z-50">
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 shadow-[0_0_60px_rgba(255,80,80,0.6)] border border-white/20">
              <div className="flex items-center gap-3">
                <Volume2 className="w-8 h-8 text-white animate-pulse" />
                <div>
                  <div className="text-xs font-bold text-white/80 uppercase">⚠️ Next Station Alert</div>
                  <div className="text-lg font-black text-white">Prepare to alight at {destName}!</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {completed && (
        <motion.div initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="p-6 rounded-2xl bg-gradient-to-br from-emerald-500/30 to-teal-500/20 border border-emerald-400/40 text-center">
          <Sparkles className="w-12 h-12 text-emerald-300 mx-auto mb-2" />
          <div className="text-2xl font-black text-emerald-300">Destination Reached!</div>
          <div className="text-sm text-slate-300 mt-1">+5 points awarded</div>
          <Button onClick={onExit} className="mt-4 bg-emerald-500 hover:bg-emerald-600 text-black font-bold">Plan another trip</Button>
        </motion.div>
      )}
    </div>
  )
}

// ============== COMMUNITY CHAT ==============
function ChatTab({ user, flashPoints, refreshUser }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [threadOpen, setThreadOpen] = useState(null)
  const [muted, setMuted] = useState({})
  const [blocked, setBlocked] = useState({})
  const [reported, setReported] = useState({})
  const [stations, setStations] = useState([])
  const [station, setStation] = useState(null) // {id, name} or null = global
  const [stationPickerOpen, setStationPickerOpen] = useState(false)
  const [stationQuery, setStationQuery] = useState('')
  const scrollRef = useRef(null)

  useEffect(() => {
    fetch(`${API}/metro/stations`).then(r => r.json()).then(setStations)
  }, [])

  const load = async () => {
    const url = station ? `${API}/chat/messages?station=${station.id}` : `${API}/chat/messages`
    const r = await fetch(url)
    const m = await r.json()
    setMessages(m)
  }
  // Initial load + SSE real-time stream
  useEffect(() => {
    load()
    if (typeof window === 'undefined') return
    const url = station ? `${API}/chat/stream?station=${station.id}` : `${API}/chat/stream`
    const es = new EventSource(url)
    es.addEventListener('messages', (e) => {
      try {
        const newMsgs = JSON.parse(e.data)
        setMessages(prev => {
          const existingIds = new Set(prev.map(p => p.id))
          const fresh = newMsgs.filter(m => !existingIds.has(m.id))
          return fresh.length ? [...prev, ...fresh] : prev
        })
      } catch (_) { /* ignore */ }
    })
    es.onerror = () => { /* network drop is OK, browser will reconnect */ }
    return () => es.close()
  }, [station?.id]) // eslint-disable-line
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, [messages.length])

  const send = async () => {
    if (!text.trim()) return
    await fetch(`${API}/chat/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, nickname: user.nickname, avatar: user.avatar, photo: user.photo, station: station?.id || null, text: text.trim() }) })
    setText('')
    load()
  }

  const vote = async (m, v) => {
    if (m.userId === user.id) return toast.error('You cannot vote on your own message')
    const r = await fetch(`${API}/chat/vote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId: m.id, voterId: user.id, vote: v }) })
    const data = await r.json()
    if (data.delta) flashPoints(data.delta)
    load()
    refreshUser()
  }

  const resolve = async (m, resolution) => {
    await fetch(`${API}/chat/resolve`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messageId: m.id, resolution }) })
    if (resolution === 'helpful') { flashPoints(5); toast.success('Thread closed. +5 awarded to responder') }
    else toast('Thread closed. No points awarded.')
    setThreadOpen(null)
    load()
    refreshUser()
  }

  const filteredStations = stationQuery ? stations.filter(s => s.name.toLowerCase().includes(stationQuery.toLowerCase())).slice(0, 50) : stations.slice(0, 50)

  return (
    <div className="pb-32">
      {/* Station search header */}
      <div className="pt-2 pb-3 sticky top-[60px] z-20 bg-[#06060b]/95 backdrop-blur -mx-4 px-4 border-b border-white/10">
        <div role="button" tabIndex={0} onClick={() => setStationPickerOpen(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setStationPickerOpen(true) }} className="w-full flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 cursor-pointer hover:bg-white/10">
          {station ? (
            <>
              <Train className="w-4 h-4 text-cyan-300" />
              <span className="text-sm font-bold flex-1 text-left">{station.name}</span>
              <span onClick={(e) => { e.stopPropagation(); setStation(null) }} className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 cursor-pointer hover:bg-rose-500/30">leave room</span>
            </>
          ) : (
            <>
              <MapPin className="w-4 h-4 text-slate-400" />
              <span className="text-sm text-slate-400 flex-1 text-left">Search a station to open its chatroom...</span>
              <ChevronRight className="w-4 h-4 text-slate-500" />
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mb-3 pt-3">
        <h2 className="text-lg font-bold">{station ? `🚇 ${station.name} room` : 'Global Community'}</h2>
        <Badge variant="outline" className="text-[10px] border-emerald-400/40 text-emerald-300">● Live · {messages.length}</Badge>
      </div>

      <div ref={scrollRef} className="space-y-3 max-h-[calc(100vh-340px)] overflow-y-auto pr-1">
        {messages.length === 0 && <div className="text-center text-slate-500 text-sm py-12">{station ? `No chatter yet at ${station.name}. Say hi! 👋` : 'No messages yet in global chat. Be the first to say hi! 👋'}</div>}
        {messages.filter(m => !blocked[m.userId]).map(m => (
          <MessageRow key={m.id} m={m} me={user} onVote={vote} onOpenThread={() => setThreadOpen(m)} muted={muted[m.userId]} onMute={() => setMuted(s => ({ ...s, [m.userId]: !s[m.userId] }))} onBlock={() => { setBlocked(s => ({ ...s, [m.userId]: true })); toast.success(`${m.nickname} blocked`) }} onReport={() => { setReported(s => ({ ...s, [m.userId]: true })); toast.success(`${m.nickname} reported to moderators`) }} flashPoints={flashPoints} />
        ))}
      </div>

      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-md px-4 py-3 bg-[#06060b]/95 backdrop-blur-xl border-t border-white/10">
        <div className="flex gap-2">
          <Input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder={station ? `Message ${station.name}...` : 'Message global community...'} className="bg-black/40 border-white/10" />
          <Button onClick={send} className="bg-cyan-400 hover:bg-cyan-500 text-black px-3"><Send className="w-4 h-4" /></Button>
        </div>
      </div>

      <Dialog open={!!threadOpen} onOpenChange={() => setThreadOpen(null)}>
        <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md">
          <DialogHeader><DialogTitle>Resolve this thread</DialogTitle></DialogHeader>
          {threadOpen && (
            <div className="space-y-4">
              <div className="sticky top-0 -mx-6 -mt-2 px-6 py-3 bg-gradient-to-r from-amber-500/30 to-rose-500/20 border-y border-white/10">
                <div className="text-[10px] uppercase font-bold text-amber-300">📌 Resolution Banner</div>
                <div className="text-xs text-slate-200">Was this conversation helpful to you?</div>
              </div>
              <Card className="p-3 bg-white/5 border-white/10">
                <div className="flex items-center gap-2 mb-1">
                  <AvatarDisplay avatar={threadOpen.avatar} photo={threadOpen.photo} size={22} />
                  <span className="font-bold">{threadOpen.nickname}</span>
                </div>
                <div className="text-sm">{threadOpen.text}</div>
              </Card>
              <div className="grid grid-cols-2 gap-3">
                <Button onClick={() => resolve(threadOpen, 'helpful')} className="bg-emerald-500 hover:bg-emerald-600 text-black font-bold h-14"><CheckCircle2 className="w-5 h-5 mr-2" />Mark as Helpful<br/>+5</Button>
                <Button onClick={() => resolve(threadOpen, 'unhelpful')} variant="outline" className="border-rose-500/50 text-rose-300 hover:bg-rose-500/10 h-14"><XCircle className="w-5 h-5 mr-2" />Mark Unhelpful</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Station picker modal */}
      <Dialog open={stationPickerOpen} onOpenChange={setStationPickerOpen}>
        <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Train className="w-5 h-5 text-cyan-300" /> Pick a Station Chatroom</DialogTitle></DialogHeader>
          <Input autoFocus placeholder="Search 262 Delhi Metro stations..." value={stationQuery} onChange={e => setStationQuery(e.target.value)} className="bg-black/40 border-white/10" />
          <div className="max-h-[55vh] overflow-y-auto -mx-2">
            <button onClick={() => { setStation(null); setStationPickerOpen(false); setStationQuery('') }} className="w-full text-left px-3 py-2.5 hover:bg-white/10 rounded text-sm flex items-center gap-2 border-b border-white/5">
              <Users className="w-4 h-4 text-cyan-300" /> Global Community Chat
            </button>
            {filteredStations.map(s => (
              <button key={s.id} onClick={() => { setStation(s); setStationPickerOpen(false); setStationQuery('') }} className="w-full text-left px-3 py-2.5 hover:bg-white/10 rounded text-sm flex items-center gap-2">
                <Train className="w-3 h-3 text-slate-500" /> {s.name}
              </button>
            ))}
            {filteredStations.length === 0 && <div className="text-center text-slate-500 py-4 text-sm">No stations match</div>}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MessageRow({ m, me, onVote, onOpenThread, muted, onMute, onBlock, onReport, flashPoints }) {
  const isMine = m.userId === me.id
  const upCount = (m.upvotes || []).length
  const downCount = (m.downvotes || []).length
  const userVoted = (m.upvotes || []).includes(me.id) ? 'up' : (m.downvotes || []).includes(me.id) ? 'down' : null
  const sendFriend = async () => {
    await fetch(`${API}/friend/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fromId: me.id, toId: m.userId }) })
    toast.success(`Friend request sent to ${m.nickname}`)
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: muted ? 0.4 : 1, y: 0 }} className={`flex gap-2 ${isMine ? 'flex-row-reverse' : ''}`}>
      <div className="flex-shrink-0">
        <AvatarDisplay avatar={m.avatar} photo={m.photo} size={32} />
      </div>
      <div className={`flex-1 max-w-[80%] ${isMine ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className="flex items-center gap-2 mb-1 text-[10px]">
          <span className="font-bold text-cyan-300">{m.nickname}</span>
          {!isMine && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="text-slate-500 hover:text-white"><MoreVertical className="w-3 h-3" /></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="bg-[#0a0a18] border-white/10 text-white">
                <DropdownMenuItem onClick={sendFriend}><UserPlus className="w-3 h-3 mr-2" />Send Friend Request</DropdownMenuItem>
                <DropdownMenuItem disabled className="opacity-50"><MapPinned className="w-3 h-3 mr-2" />Share Location (off)</DropdownMenuItem>
                <DropdownMenuItem onClick={onMute}><BellOff className="w-3 h-3 mr-2" />{muted ? 'Unmute' : 'Mute / Sound Off'}</DropdownMenuItem>
                <DropdownMenuSeparator className="bg-white/10" />
                <DropdownMenuItem onClick={onReport} className="text-amber-300"><ShieldAlert className="w-3 h-3 mr-2" />Report User</DropdownMenuItem>
                <DropdownMenuItem onClick={onBlock} className="text-rose-400"><X className="w-3 h-3 mr-2" />Block User</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
        <div className={`px-3 py-2 rounded-2xl ${isMine ? 'bg-cyan-500/30 border border-cyan-400/30' : 'bg-white/10 border border-white/10'} ${m.resolved ? 'opacity-60' : ''}`}>
          <div className="text-sm">{m.text}</div>
          {m.resolved && <div className="text-[10px] mt-1 uppercase font-bold text-slate-400">● Thread {m.resolved}</div>}
        </div>
        <div className="flex items-center gap-2 mt-1.5">
          <button disabled={isMine} onClick={() => onVote(m, 'up')} className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-full ${userVoted === 'up' ? 'bg-emerald-500/30 text-emerald-300' : 'bg-white/5 text-slate-400'} ${isMine ? 'opacity-30 cursor-not-allowed' : 'hover:bg-emerald-500/20'}`}>
            <ThumbsUp className="w-3 h-3" /> +{upCount}
          </button>
          <button disabled={isMine} onClick={() => onVote(m, 'down')} className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-full ${userVoted === 'down' ? 'bg-rose-500/30 text-rose-300' : 'bg-white/5 text-slate-400'} ${isMine ? 'opacity-30 cursor-not-allowed' : 'hover:bg-rose-500/20'}`}>
            <ThumbsDown className="w-3 h-3" /> -{downCount}
          </button>
          <button onClick={onOpenThread} className="text-[10px] px-2 py-1 rounded-full bg-white/5 text-slate-400 hover:bg-amber-500/20 hover:text-amber-300">Resolve →</button>
        </div>
      </div>
    </motion.div>
  )
}

// ============== FRIENDS TAB ==============
function FriendsTab({ user, flashPoints, refreshUser, openMeetup }) {
  const [reqs, setReqs] = useState({ incoming: [], outgoing: [] })
  const [users, setUsers] = useState([])
  const [activeChat, setActiveChat] = useState(null)

  const load = async () => {
    const [fr, u] = await Promise.all([
      fetch(`${API}/friend/list/${user.id}`).then(r => r.json()),
      fetch(`${API}/users`).then(r => r.json()),
    ])
    setReqs(fr); setUsers(u)
  }
  useEffect(() => { load(); const i = setInterval(load, 5000); return () => clearInterval(i) }, [])

  const respond = async (id, action) => {
    await fetch(`${API}/friend/respond`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ requestId: id, action }) })
    load(); refreshUser()
    toast.success(action === 'accepted' ? 'Friend added!' : 'Request declined')
  }

  const friends = users.filter(u => (user.friends || []).includes(u.id))
  const incomingDetailed = reqs.incoming.map(r => ({ ...r, from: users.find(u => u.id === r.fromId) }))

  if (activeChat) return <PrivateChat user={user} other={activeChat} onBack={() => { setActiveChat(null); refreshUser() }} />

  return (
    <div className="space-y-4 pt-2">
      <div className="grid grid-cols-2 gap-3">
        <Card onClick={openMeetup} className="cursor-pointer p-4 bg-gradient-to-br from-violet-500/20 to-pink-500/20 border-pink-400/30 hover:scale-[1.02] transition">
          <Sparkles className="w-6 h-6 text-pink-300 mb-1" />
          <div className="font-bold text-sm">We Meet Here</div>
          <div className="text-[10px] text-slate-300">Dual QR scan · +20 pts</div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-cyan-500/20 to-blue-500/20 border-cyan-400/30">
          <Users className="w-6 h-6 text-cyan-300 mb-1" />
          <div className="font-bold text-sm">{friends.length} Friends</div>
          <div className="text-[10px] text-slate-300">{reqs.incoming.length} pending request{reqs.incoming.length !== 1 ? 's' : ''}</div>
        </Card>
      </div>

      <ShareStationButton user={user} />

      {incomingDetailed.length > 0 && (
        <div>
          <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-2">📥 Friend Requests</h3>
          <div className="space-y-2">
            {incomingDetailed.filter(r => r.from).map(r => (
              <motion.div key={r.id} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
                <AvatarDisplay avatar={r.from.avatar} photo={r.from.photo} size={36} />
                <div className="flex-1">
                  <div className="font-bold text-sm">{r.from.nickname}</div>
                  <div className="text-[10px] text-slate-400">{r.from.tier}</div>
                </div>
                <Button size="sm" onClick={() => respond(r.id, 'accepted')} className="bg-emerald-500 hover:bg-emerald-600 text-black h-8 text-xs">Accept</Button>
                <Button size="sm" variant="outline" onClick={() => respond(r.id, 'declined')} className="border-rose-500/40 text-rose-300 h-8 text-xs">Decline</Button>
              </motion.div>
            ))}
          </div>
        </div>
      )}

      <div>
        <h3 className="text-xs uppercase tracking-wider text-slate-400 mb-2">👥 Your Friends</h3>
        {friends.length === 0 && <div className="text-center text-slate-500 text-sm py-6 bg-white/5 rounded-xl">No friends yet. Use community chat or &quot;We Meet Here&quot; to connect.</div>}
        <div className="space-y-2">
          {friends.map(f => {
            const isBuddy = (user.meetupBuddies || []).includes(f.id)
            return (
              <button key={f.id} onClick={() => setActiveChat(f)} className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition">
                <AvatarDisplay avatar={f.avatar} photo={f.photo} size={36} />
                <div className="flex-1 text-left">
                  <div className="font-bold text-sm flex items-center gap-2">{f.nickname}{isBuddy && <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 text-black font-black">⚡ Meetup Buddy</span>}</div>
                  <div className="text-[10px] text-slate-400">{f.tier} · {f.points} pts</div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ============== PRIVATE CHAT ==============
function PrivateChat({ user, other, onBack }) {
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const fileRef = useRef(null)
  const scrollRef = useRef(null)
  const isBuddy = (user.meetupBuddies || []).includes(other.id)
  const [eta, setEta] = useState(null)

  const loadEta = async () => {
    try {
      const r = await fetch(`${API}/meetup/eta?a=${user.id}&b=${other.id}`)
      const d = await r.json()
      setEta(d)
    } catch (_) { /* ignore */ }
  }
  useEffect(() => { if (isBuddy) { loadEta(); const i = setInterval(loadEta, 15000); return () => clearInterval(i) } }, [isBuddy, other.id]) // eslint-disable-line

  const load = async () => {
    const r = await fetch(`${API}/private/messages?a=${user.id}&b=${other.id}`)
    setMessages(await r.json())
  }
  useEffect(() => { load(); const i = setInterval(load, 3000); return () => clearInterval(i) }, [other.id]) // eslint-disable-line

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, [messages.length])

  const send = async (image = null) => {
    if (!text.trim() && !image) return
    await fetch(`${API}/private/message`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fromId: user.id, toId: other.id, text: text.trim(), image }) })
    setText(''); load()
  }

  const compressImage = async (file) => {
    return new Promise((resolve) => {
      const img = new Image()
      const reader = new FileReader()
      reader.onload = e => { img.src = e.target.result }
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let { width, height } = img
        const maxDim = 800
        if (width > height && width > maxDim) { height *= maxDim / width; width = maxDim }
        else if (height > maxDim) { width *= maxDim / height; height = maxDim }
        canvas.width = width; canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)
        let quality = 0.7
        let dataUrl = canvas.toDataURL('image/jpeg', quality)
        // shrink under 100KB
        while (dataUrl.length > 100 * 1024 && quality > 0.1) {
          quality -= 0.1
          dataUrl = canvas.toDataURL('image/jpeg', quality)
        }
        resolve({ dataUrl, sizeKB: Math.round(dataUrl.length / 1024) })
      }
      reader.readAsDataURL(file)
    })
  }

  const onFile = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    toast.loading('Compressing for low-network...', { id: 'compress' })
    const { dataUrl, sizeKB } = await compressImage(f)
    toast.success(`Compressed to ${sizeKB}KB`, { id: 'compress' })
    send(dataUrl)
  }

  return (
    <div className="pb-32 pt-2">
      <div className="flex items-center gap-3 pb-3 border-b border-white/10 mb-3">
        <button onClick={onBack} className="text-slate-400 p-1.5 -ml-1 rounded-full hover:bg-white/10"><ChevronRight className="w-5 h-5 rotate-180" /></button>
        <AvatarDisplay avatar={other.avatar} photo={other.photo} size={40} />
        <div className="flex-1">
          <div className="font-bold text-sm flex items-center gap-2">
            {other.nickname}
            {isBuddy && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-pink-500 text-black font-black">⚡ Meetup Buddy</span>}
          </div>
          <div className="text-[10px] text-emerald-400">● End-to-end private</div>
        </div>
      </div>

      {isBuddy && eta && (
        <Card className="p-3 mb-3 bg-gradient-to-r from-amber-500/15 to-pink-500/15 border-amber-400/30">
          {eta.available ? (
            <>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5"><Train className="w-4 h-4 text-amber-300" /><span className="text-[10px] uppercase font-bold text-amber-200">Station Countdown · ETA</span></div>
                <span className="text-xs font-black text-white">{eta.etaMin} min</span>
              </div>
              <div className="flex items-center gap-2 text-[10px] text-slate-300 mb-2">
                <span className="font-bold text-amber-200">{eta.totalStops}</span> stops · {eta.interchanges} interchange{eta.interchanges !== 1 ? 's' : ''}
              </div>
              <div className="relative h-2 bg-black/40 rounded-full overflow-hidden">
                {Array.from({ length: Math.min(eta.totalStops, 15) }).map((_, i) => (
                  <div key={i} className="absolute top-0 bottom-0 w-px bg-black/60" style={{ left: `${((i + 1) / Math.min(eta.totalStops, 15)) * 100}%` }} />
                ))}
                <motion.div className="absolute top-0 left-0 h-full bg-gradient-to-r from-amber-400 to-pink-500" animate={{ width: '6%' }} />
              </div>
              <div className="text-[9px] text-slate-500 mt-1.5">Updated {eta.posUpdatedAt ? new Date(eta.posUpdatedAt).toLocaleTimeString() : 'just now'}</div>
            </>
          ) : (
            <div className="text-[10px] text-slate-400 flex items-center gap-2"><Train className="w-3.5 h-3.5" /> {eta.message || 'Share your station with each other to see live ETA'}</div>
          )}
        </Card>
      )}

      <div ref={scrollRef} className="space-y-2 max-h-[calc(100vh-280px)] overflow-y-auto">
        {messages.length === 0 && <div className="text-center text-slate-500 text-sm py-8">Say hi to {other.nickname} 👋</div>}
        {messages.map(m => {
          const isMine = m.fromId === user.id
          return (
            <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] px-3 py-2 rounded-2xl ${isMine ? 'bg-cyan-500/30 border border-cyan-400/30' : 'bg-white/10 border border-white/10'}`}>
                {m.image && <img src={m.image} alt="shared" className="rounded-lg mb-1 max-w-full" />}
                {m.text && <div className="text-sm">{m.text}</div>}
              </div>
            </div>
          )
        })}
      </div>

      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 w-full max-w-md px-4 py-3 bg-[#06060b]/95 backdrop-blur-xl border-t border-white/10">
        <div className="flex gap-2 items-center">
          <button onClick={() => fileRef.current?.click()} className="p-2 rounded-full bg-white/5 hover:bg-white/10"><ImageIcon className="w-4 h-4" /></button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
          <Input value={text} onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder="Private message..." className="bg-black/40 border-white/10" />
          <Button onClick={() => send()} className="bg-cyan-400 hover:bg-cyan-500 text-black px-3"><Send className="w-4 h-4" /></Button>
        </div>
      </div>
    </div>
  )
}

// ============== LEADERBOARD ==============
function LeaderboardTab({ user }) {
  const [list, setList] = useState([])
  useEffect(() => { fetch(`${API}/leaderboard`).then(r => r.json()).then(setList) }, [])

  return (
    <div className="space-y-4 pt-2">
      <Card className="p-4 bg-gradient-to-br from-amber-500/20 via-pink-500/20 to-violet-500/20 border-amber-400/30">
        <div className="flex items-center gap-2 mb-2"><Crown className="w-5 h-5 text-amber-300" /><h2 className="font-bold">Global Leaderboard</h2></div>
        <div className="text-xs text-slate-300">Climb the ranks across 5 tiers and become a Metro Legend.</div>
      </Card>

      <div className="grid grid-cols-5 gap-1">
        {TIERS.map(t => (
          <div key={t.name} className={`p-2 rounded-lg bg-gradient-to-br ${t.color} text-center`}>
            <div className="text-lg">{t.icon}</div>
            <div className="text-[8px] font-bold uppercase">{t.name.split(' ')[1]}</div>
            <div className="text-[8px] opacity-80">{t.min}+</div>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        {list.map((u, i) => {
          const t = tierOf(u.points || 0)
          const mine = u.id === user.id
          return (
            <motion.div key={u.id} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.04 }} className={`flex items-center gap-3 p-3 rounded-xl ${mine ? 'bg-cyan-500/20 border-2 border-cyan-400 ring-2 ring-cyan-400/30' : 'bg-white/5 border border-white/10'}`}>
              <div className={`w-8 text-center font-black ${i === 0 ? 'text-amber-300 text-xl' : i === 1 ? 'text-slate-300' : i === 2 ? 'text-orange-400' : 'text-slate-500'}`}>{i === 0 ? '👑' : `#${i + 1}`}</div>
              <AvatarDisplay avatar={u.avatar} photo={u.photo} size={36} />
              <div className="flex-1">
                <div className="font-bold text-sm">{u.nickname} {mine && <span className="text-[10px] text-cyan-300">(you)</span>}</div>
                <div className="text-[10px]"><span className={`bg-gradient-to-r ${t.color} bg-clip-text text-transparent font-bold`}>{t.icon} {t.name}</span></div>
              </div>
              <div className="text-right">
                <div className="font-black text-lg">{u.points || 0}</div>
                <div className="text-[9px] text-slate-400 uppercase">pts</div>
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

// ============== PROFILE ==============
function ProfileTab({ user, setUser, onLogout, openLegal, openHelp, openMeetup }) {
  const [qrUrl, setQrUrl] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const t = tierOf(user.points || 0)
  const nextTier = TIERS.find(x => x.min > (user.points || 0))
  const progress = nextTier ? Math.min(100, ((user.points - t.min) / (nextTier.min - t.min)) * 100) : 100

  useEffect(() => {
    QRCode.toDataURL(`misubi:${user.buddyCode}`, { width: 240, margin: 1, color: { dark: '#00e5ff', light: '#06060b' } }).then(setQrUrl)
  }, [user.buddyCode])

  return (
    <div className="space-y-4 pt-2">
      <Card className={`p-6 bg-gradient-to-br ${t.color} text-center relative overflow-hidden`}>
        <div className="absolute inset-0 bg-black/30" />
        <div className="relative">
          <div className="flex justify-center mb-2">
            <AvatarDisplay avatar={user.avatar} photo={user.photo} size={88} />
          </div>
          <div className="text-xl font-black">{user.nickname}</div>
          <div className="text-xs opacity-80">{user.realName}</div>
          {user.email && <div className="text-[10px] opacity-70 mt-0.5">{user.email}</div>}
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/40">
            <span>{t.icon}</span><span className="text-sm font-bold">{t.name}</span>
          </div>
          <div className="mt-3 text-4xl font-black">{user.points || 0} pts</div>
          {nextTier && <div className="text-[10px] mt-1 opacity-80">{nextTier.min - (user.points || 0)} pts to {nextTier.name}</div>}
          <div className="mt-2 h-2 bg-black/40 rounded-full overflow-hidden">
            <div className="h-full bg-white rounded-full transition-all" style={{ width: `${progress}%` }} />
          </div>
          <Button onClick={() => setEditOpen(true)} className="mt-4 bg-white/20 hover:bg-white/30 text-white font-bold text-xs h-9 backdrop-blur">
            ✏️ Edit Profile
          </Button>
        </div>
      </Card>

      <Card className="p-4 bg-white/5 border-white/10">
        <div className="text-xs uppercase tracking-wider text-slate-400 mb-2">Your Buddy QR</div>
        <div className="flex items-center gap-3">
          {qrUrl && <img src={qrUrl} alt="qr" className="w-24 h-24 rounded-lg" />}
          <div className="flex-1">
            <div className="text-xs text-slate-400">Buddy Code</div>
            <div className="text-2xl font-black tracking-widest text-cyan-300">{user.buddyCode}</div>
            <Button onClick={openMeetup} size="sm" className="mt-2 bg-cyan-400 hover:bg-cyan-500 text-black text-xs"><ScanLine className="w-3 h-3 mr-1" />We Meet Here</Button>
          </div>
        </div>
      </Card>

      <div className="space-y-2">
        <PushEnableCard user={user} />
        <button onClick={openHelp} className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10">
          <HelpCircle className="w-5 h-5 text-cyan-300" />
          <div className="flex-1 text-left">
            <div className="font-bold text-sm">Help &amp; Support</div>
            <div className="text-[10px] text-slate-400">Reports routed to misubi.team@gmail.com</div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>
        <button onClick={openLegal} className="w-full flex items-center gap-3 p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10">
          <FileText className="w-5 h-5 text-violet-300" />
          <div className="flex-1 text-left">
            <div className="font-bold text-sm">Terms, Privacy & Legal</div>
            <div className="text-[10px] text-slate-400">IP, GPS, content & gamification clauses</div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>
        <button onClick={onLogout} className="w-full flex items-center gap-3 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20">
          <LogOut className="w-5 h-5 text-rose-300" />
          <div className="flex-1 text-left">
            <div className="font-bold text-sm text-rose-300">Sign out</div>
          </div>
        </button>
      </div>

      <EditProfileModal open={editOpen} onClose={() => setEditOpen(false)} user={user} setUser={setUser} />
    </div>
  )
}

// ============== EDIT PROFILE MODAL ==============
function EditProfileModal({ open, onClose, user, setUser }) {
  const [realName, setRealName] = useState(user.realName || '')
  const [nickname, setNickname] = useState(user.nickname || '')
  const [avatar, setAvatar] = useState(user.avatar || '🧑')
  const [photo, setPhoto] = useState(user.photo || null)
  const [saving, setSaving] = useState(false)
  const fileRef = useRef(null)
  const avatars = ['🧑', '👩', '🧔', '👨‍🦱', '👩‍🦰', '🧑‍🚀', '🦸', '🧝', '🧞', '🐱', '🐯', '🦊', '🐼', '🐸', '🦉', '🚇']

  useEffect(() => {
    if (open) {
      setRealName(user.realName || ''); setNickname(user.nickname || ''); setAvatar(user.avatar || '🧑'); setPhoto(user.photo || null)
    }
  }, [open, user])

  const onFile = async (e) => {
    const f = e.target.files?.[0]
    if (!f) return
    toast.loading('Compressing photo...', { id: 'pc' })
    const dataUrl = await compressImageToDataUrl(f, 400, 100)
    setPhoto(dataUrl); setAvatar('🖼️')
    toast.success('Photo ready', { id: 'pc' })
  }

  const removePhoto = () => { setPhoto(null); setAvatar(user.avatar || '🧑') }

  const save = async () => {
    setSaving(true)
    const r = await fetch(`${API}/users/${user.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ realName, nickname, avatar, photo }) })
    const u = await r.json()
    setSaving(false)
    setUser(u); onClose(); toast.success('Profile updated ✓')
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2">✏️ Edit Your Profile</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="flex justify-center">
            <div className="relative">
              <AvatarDisplay avatar={avatar} photo={photo} size={96} />
              <button onClick={() => fileRef.current?.click()} className="absolute -bottom-2 -right-2 w-9 h-9 rounded-full bg-cyan-400 text-black flex items-center justify-center shadow-lg hover:bg-cyan-500" title="Upload photo">
                <Camera className="w-4 h-4" />
              </button>
              {photo && (
                <button onClick={removePhoto} className="absolute -top-1 -left-1 w-7 h-7 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg" title="Remove photo">
                  <X className="w-3 h-3" />
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onFile} />
            </div>
          </div>
          <Field label="Real Name" value={realName} onChange={setRealName} placeholder="Your full name" />
          <Field label="Nickname (shown in chats)" value={nickname} onChange={setNickname} placeholder="Pick a unique handle" />
          <div>
            <label className="text-[10px] uppercase tracking-wider text-slate-400">Or pick an emoji avatar</label>
            <div className="grid grid-cols-8 gap-2 mt-2">
              {avatars.map(a => (
                <button key={a} type="button" onClick={() => { setAvatar(a); setPhoto(null) }} className={`text-2xl rounded-xl aspect-square flex items-center justify-center transition-all ${avatar === a && !photo ? 'bg-cyan-400/30 ring-2 ring-cyan-400 scale-110' : 'bg-black/40 hover:bg-white/10'}`}>{a}</button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} className="flex-1 border-white/10 bg-white/5">Cancel</Button>
            <Button onClick={save} disabled={saving} className="flex-1 bg-gradient-to-r from-blue-500 via-pink-500 to-orange-500 text-white font-bold">{saving ? 'Saving...' : 'Save Changes'}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============== MEETUP MODAL ==============
function MeetupModal({ open, onClose, user, flashPoints, refreshUser }) {
  const [qrUrl, setQrUrl] = useState('')
  const [code, setCode] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [scannerOn, setScannerOn] = useState(false)
  const [coords, setCoords] = useState(null)
  const [gpsError, setGpsError] = useState(null)
  const [gpsFetching, setGpsFetching] = useState(false)
  const scannerRef = useRef(null)
  const containerId = 'misubi-qr-reader'

  useEffect(() => {
    if (open && user?.buddyCode) {
      QRCode.toDataURL(`misubi:${user.buddyCode}`, { width: 280, margin: 1, color: { dark: '#00e5ff', light: '#06060b' } }).then(setQrUrl)
    }
    if (!open) {
      stopScanner()
      setResult(null); setCode(''); setScannerOn(false); setCoords(null); setGpsError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.buddyCode])

  const fetchGps = () => {
    return new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsError('Geolocation not supported on this device')
        return resolve(null)
      }
      setGpsFetching(true)
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setGpsFetching(false)
          const c = { lat: pos.coords.latitude, lon: pos.coords.longitude, acc: pos.coords.accuracy }
          setCoords(c); setGpsError(null)
          resolve(c)
        },
        (err) => {
          setGpsFetching(false)
          setGpsError(err.message || 'Could not get location')
          resolve(null)
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      )
    })
  }

  const startScanner = async () => {
    setScannerOn(true)
    // dynamic import so SSR doesn't break
    const { Html5Qrcode } = await import('html5-qrcode')
    await new Promise(r => setTimeout(r, 50)) // let DOM render
    const h5 = new Html5Qrcode(containerId, { verbose: false })
    scannerRef.current = h5
    try {
      await h5.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          // decodedText e.g. "misubi:ABC123"
          const c = decodedText.replace(/^misubi:/i, '').trim().toUpperCase()
          if (!c) return
          setCode(c)
          await stopScanner()
          await verify(c)
        },
        () => {} // ignore scan errors
      )
    } catch (e) {
      toast.error('Camera permission required: ' + e.message)
      setScannerOn(false)
    }
  }

  const stopScanner = async () => {
    try {
      if (scannerRef.current) {
        await scannerRef.current.stop()
        await scannerRef.current.clear()
      }
    } catch (_) { /* ignore */ }
    scannerRef.current = null
    setScannerOn(false)
  }

  const verify = async (overrideCode) => {
    const cc = (overrideCode || code).trim()
    if (!cc) return toast.error('Enter buddy code or scan their QR')
    setLoading(true)
    // Get GPS first
    let gps = coords
    if (!gps) gps = await fetchGps()
    const body = { userId: user.id, buddyCode: cc }
    if (gps) { body.lat = gps.lat; body.lon = gps.lon }
    const r = await fetch(`${API}/meetup/verify`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const d = await r.json()
    setLoading(false)
    setResult(d)
    if (d.mutual && d.awarded) { flashPoints(20); toast.success('Mutual scan + GPS verified! +20 to both 🎉'); refreshUser() }
    else if (d.mutual) { toast(`Already buddies with ${d.buddyName}`) }
    else if (d.gpsFailed) toast.error(`Too far apart (${d.distanceM}m) — must be within 50m`)
    else if (d.error) toast.error(d.error)
    else toast(d.message)
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md p-0 overflow-hidden max-h-[92vh] overflow-y-auto">
        <DialogHeader className="px-6 pt-5 pb-3 border-b border-white/10 sticky top-0 bg-[#0a0a18] z-10">
          <div className="flex items-center justify-between">
            <button onClick={onClose} className="text-slate-300 p-1.5 -ml-1 rounded-full hover:bg-white/10 flex items-center gap-1 text-xs"><ChevronRight className="w-4 h-4 rotate-180" /> Back</button>
            <DialogTitle className="flex items-center gap-2 text-base"><Sparkles className="w-5 h-5 text-pink-300" /> We Meet Here</DialogTitle>
            <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
        </DialogHeader>

        {/* GPS status bar */}
        <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-500/30 flex items-center gap-2 text-[11px]">
          <MapPinned className={`w-3.5 h-3.5 ${coords ? 'text-emerald-400' : 'text-slate-400'}`} />
          {gpsFetching ? (
            <span className="text-amber-300">Getting your GPS location...</span>
          ) : coords ? (
            <span className="text-emerald-300 font-bold">GPS locked · accuracy ±{Math.round(coords.acc)}m</span>
          ) : gpsError ? (
            <span className="text-rose-300">GPS error: {gpsError}</span>
          ) : (
            <span className="text-slate-300">GPS will be requested on verify</span>
          )}
          <button onClick={fetchGps} className="ml-auto text-[10px] underline text-cyan-300">{coords ? 'Refresh' : 'Get GPS'}</button>
        </div>

        <div className="grid grid-rows-2 gap-0">
          <div className="p-6 border-b border-white/10 bg-gradient-to-br from-cyan-500/10 to-blue-500/10">
            <div className="text-[10px] uppercase font-bold text-cyan-300 mb-2">① Your QR — let your buddy scan</div>
            <div className="flex items-center justify-center">
              {qrUrl ? <img src={qrUrl} alt="qr" className="rounded-xl border-2 border-cyan-400/40" /> : <div className="w-40 h-40 bg-white/5 animate-pulse rounded-xl" />}
            </div>
            <div className="text-center text-xs text-slate-400 mt-2">Buddy Code: <span className="text-cyan-300 font-bold tracking-widest">{user.buddyCode}</span></div>
          </div>

          <div className="p-6 bg-gradient-to-br from-pink-500/10 to-violet-500/10">
            <div className="text-[10px] uppercase font-bold text-pink-300 mb-2">② Scan your buddy&apos;s QR</div>

            <div className="relative h-56 rounded-xl border-2 border-pink-400/40 bg-black overflow-hidden">
              {scannerOn ? (
                <>
                  <div id={containerId} className="w-full h-full [&_video]:!w-full [&_video]:!h-full [&_video]:!object-cover" />
                  <button onClick={stopScanner} className="absolute top-2 right-2 z-10 p-1.5 rounded-full bg-black/60 text-white"><X className="w-4 h-4" /></button>
                  <motion.div animate={{ y: [0, 200, 0] }} transition={{ duration: 2, repeat: Infinity }} className="pointer-events-none absolute left-4 right-4 h-0.5 bg-pink-400 shadow-[0_0_20px_#ff4d8b]" />
                </>
              ) : (
                <button onClick={startScanner} className="absolute inset-0 flex flex-col items-center justify-center gap-2 hover:bg-white/5 transition">
                  <Camera className="w-12 h-12 text-pink-300" />
                  <span className="text-xs text-pink-200 font-bold">Tap to open camera scanner</span>
                  <span className="text-[10px] text-slate-400">Live QR detection</span>
                </button>
              )}
            </div>

            <div className="mt-3 text-[10px] text-slate-500 text-center">or enter buddy code manually</div>
            <div className="mt-1 flex gap-2">
              <Input value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="6-char code" className="bg-black/40 border-white/10 tracking-widest font-bold" />
              <Button onClick={() => verify()} disabled={loading} className="bg-gradient-to-r from-pink-500 to-violet-500 text-white font-bold">{loading ? '...' : 'Verify'}</Button>
            </div>
            {result && (
              <div className={`mt-3 p-3 rounded-lg text-xs ${result.mutual ? 'bg-emerald-500/20 text-emerald-300' : result.gpsFailed ? 'bg-rose-500/20 text-rose-300' : 'bg-amber-500/20 text-amber-300'}`}>
                {result.mutual ? `✅ Mutual scan with ${result.buddyName} confirmed${result.distanceM != null ? ` · ${result.distanceM}m apart` : ''}. +20 awarded to both!` : result.message}
              </div>
            )}
            <div className="mt-2 text-[9px] text-slate-500 text-center">📍 GPS proximity check — must be within 50m</div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============== METRO MAP MODAL ==============
function MetroMapModal({ open, onClose, highlightFrom, highlightTo }) {
  const [lines, setLines] = useState([])
  const [activeColor, setActiveColor] = useState(null)
  useEffect(() => {
    if (open && lines.length === 0) fetch(`${API}/metro/lines`).then(r => r.json()).then(setLines)
  }, [open, lines.length])

  const filtered = activeColor ? lines.filter(l => l.color === activeColor) : lines
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md max-h-[90vh] overflow-hidden p-0 flex flex-col">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-white/10">
          <DialogTitle className="flex items-center gap-2"><Map className="w-5 h-5 text-cyan-300" /> Delhi Metro Network Map</DialogTitle>
          <div className="text-[10px] text-slate-400">{lines.length} lines · 262 stations</div>
        </DialogHeader>

        {/* Legend / line filter */}
        <div className="px-4 py-3 border-b border-white/10 flex gap-2 overflow-x-auto">
          <button onClick={() => setActiveColor(null)} className={`text-[10px] px-2 py-1 rounded-full whitespace-nowrap font-bold ${!activeColor ? 'bg-white text-black' : 'bg-white/10 text-slate-300'}`}>All lines</button>
          {lines.map(l => (
            <button key={l.color} onClick={() => setActiveColor(l.color === activeColor ? null : l.color)} className="text-[10px] px-2 py-1 rounded-full whitespace-nowrap font-bold flex items-center gap-1 transition" style={{ backgroundColor: l.color === activeColor ? l.hex : 'rgba(255,255,255,0.06)', color: l.color === activeColor ? '#000' : '#cbd5e1' }}>
              <span className="w-2 h-2 rounded-full inline-block" style={{ backgroundColor: l.hex }} />
              {l.color}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {filtered.map(line => (
            <div key={line.color}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: line.hex, boxShadow: `0 0 10px ${line.hex}` }} />
                <div>
                  <div className="text-sm font-bold" style={{ color: line.hex }}>{line.name}</div>
                  <div className="text-[10px] text-slate-400">{line.desc} · {line.stops.length} stops</div>
                </div>
              </div>
              <MapLineTrack line={line} highlight={[highlightFrom, highlightTo].filter(Boolean)} />
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-center text-slate-500 py-10 text-sm">Loading metro lines...</div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function MapLineTrack({ line, highlight }) {
  const ROW = 32
  return (
    <div className="relative pl-2" style={{ minHeight: line.stops.length * ROW }}>
      <div
        className="absolute rounded-full"
        style={{
          backgroundColor: line.hex,
          left: 8,
          top: ROW / 2,
          height: (line.stops.length - 1) * ROW,
          width: 4,
          boxShadow: `0 0 8px ${line.hex}99`,
        }}
      />
      {line.stops.map((stop, i) => {
        const isHL = highlight.includes(stop.id)
        return (
          <div key={i} className="relative flex items-center gap-3" style={{ height: ROW }}>
            <div
              className="rounded-full shrink-0 z-10 ring-2 ring-[#0a0a18]"
              style={{
                width: isHL ? 18 : 12,
                height: isHL ? 18 : 12,
                marginLeft: isHL ? 0 : 3,
                backgroundColor: '#0a0a18',
                border: `3px solid ${line.hex}`,
                boxShadow: isHL ? `0 0 16px ${line.hex}` : 'none',
              }}
            />
            <span className={`text-xs ${isHL ? 'text-white font-bold' : 'text-slate-300'}`}>{stop.name}</span>
            {isHL && <Badge className="text-[8px] px-1.5 py-0 bg-white text-black ml-1">selected</Badge>}
          </div>
        )
      })}
    </div>
  )
}

// ============== LEGAL MODAL ==============
function LegalModal({ open, onClose }) {
  const clauses = [
    { title: '1. Proprietary Rights & Anti-Reverse Engineering', body: 'The Misubi app interface, the custom dual-QR validation workflow, and gamification mechanics (points, tiers, badges) are the exclusive Intellectual Property of Misubi. Any unauthorized copying, commercial reproduction, decompilation, or reverse-engineering will trigger a Mala Fide Use Rollback, resulting in automatic termination of the user account and immediate legal action under applicable IP laws.' },
    { title: '2. User-Generated Content & Anti-Abuse', body: 'You retain ownership of the texts, images, and media you transmit through Misubi. By using the service, you grant Misubi a non-exclusive, royalty-free license to host, store, and display such content solely for the operation of the service. Misubi reserves the absolute right to monitor, censor, block, delete or roll back any content or user profile that violates community safety standards, without prior notice.' },
    { title: '3. Limitation of Liability — including AI Navigation', body: 'The active navigation engine, voice alerts, AI Chat, and AI Video Call guidance provided by Misubi are advisory tools only. AI suggestions can be wrong, incomplete, or out of date. Misubi is not legally or financially liable for any missed trains, transit delays, alighting errors, incorrect platform guidance, or any real-world routing inaccuracies. Always verify with official metro signage, station staff, and announcements before taking any action.' },
    { title: '4. Data Privacy & GPS Protection', body: 'Your location data is processed strictly end-to-end for the purpose of route navigation and the "We Meet Here" feature. Coordinates are securely hidden from the public frontend, are never displayed to other users without your dual consent, and are never sold to third parties. You can disable Share Location at any time — it is disabled by default.' },
    { title: '5. Camera Feed & AI Video Privacy', body: 'When you start an AI Video Call, frames are captured from your camera, compressed locally, and sent to our AI vision processor solely to identify metro signage, line colors, and platform direction. Video frames are NOT recorded, NOT shared with other users, and are deleted from our processors immediately after analysis. We will never broadcast your live video. You can end the AI Video Call at any time, which immediately stops camera access.' },
    { title: '6. Micro-Payment Transparency (AI Video ₹20)', body: 'AI Chat is and will remain FREE for all users. AI Video Call (live camera vision guidance) is unlocked via a one-time payment of ₹20 (Indian Rupees) processed through a Paytm payment gateway. This grants lifetime access to the AI Video feature for your account — NO recurring subscription, NO hidden charges. All payments during this development phase are processed in Paytm SANDBOX (TESTING) MODE and do not result in any actual money being charged. Refunds for accidental sandbox confirmations are automatic.' },
    { title: '7. Gamification & Reward Discretion', body: 'All points, tier badges, and rewards within Misubi hold zero real-world monetary value, cannot be exchanged, redeemed, transferred or withdrawn as cash, vouchers or other consideration. Misubi reserves the unilateral right to audit, freeze, or roll back any fraudulently acquired points or badges.' },
    { title: '8. Push Notifications', body: 'If you grant push permission, Misubi may send timely alerts for friend requests, mutual-scan confirmations, ETA updates, station service announcements, and safety alerts. You can revoke push permission at any time from your browser settings.' },
  ]
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><Shield className="w-5 h-5 text-violet-300" /> Terms, Privacy &amp; Legal Clauses</DialogTitle></DialogHeader>
        <div className="space-y-4 text-xs leading-relaxed">
          {clauses.map((c, i) => (
            <div key={i} className="p-3 rounded-lg bg-white/5 border border-white/10">
              <div className="font-bold text-cyan-300 mb-1">{c.title}</div>
              <div className="text-slate-300">{c.body}</div>
            </div>
          ))}
          <div className="text-[10px] text-slate-500 text-center pt-2">© 2026 Misubi. All rights reserved. v1.6</div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============== HELP MODAL ==============
function HelpModal({ open, onClose, user }) {
  const [category, setCategory] = useState('')
  const [desc, setDesc] = useState('')
  const [screenshot, setScreenshot] = useState(null)
  const [ticket, setTicket] = useState(null)
  const [loading, setLoading] = useState(false)
  const fileRef = useRef(null)

  const compress = async (file) => {
    return new Promise((resolve) => {
      const img = new Image()
      const reader = new FileReader()
      reader.onload = e => { img.src = e.target.result }
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let { width, height } = img
        const maxDim = 800
        if (width > height && width > maxDim) { height *= maxDim / width; width = maxDim }
        else if (height > maxDim) { width *= maxDim / height; height = maxDim }
        canvas.width = width; canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)
        let q = 0.7, d = canvas.toDataURL('image/jpeg', q)
        while (d.length > 100 * 1024 && q > 0.1) { q -= 0.1; d = canvas.toDataURL('image/jpeg', q) }
        resolve(d)
      }
      reader.readAsDataURL(file)
    })
  }

  const submit = async () => {
    if (!category || !desc.trim()) return toast.error('Please pick a category and describe the issue')
    setLoading(true)
    const r = await fetch(`${API}/support/ticket`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, category, description: desc, screenshot }) })
    const t = await r.json()
    setLoading(false)
    setTicket(t)
    toast.success(`Ticket ${t.ticketNumber} created`)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setTicket(null); setCategory(''); setDesc(''); setScreenshot(null) } onClose() }}>
      <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><HelpCircle className="w-5 h-5 text-cyan-300" /> Help & Support Portal</DialogTitle></DialogHeader>
        {ticket ? (
          <div className="text-center space-y-3 py-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <div className="text-xl font-black">Ticket Generated</div>
            <div className="text-3xl font-mono font-black text-cyan-300 tracking-wider">{ticket.ticketNumber}</div>
            <div className="text-xs text-slate-400">Securely routed to <span className="text-cyan-300 font-bold">{ticket.routedTo || 'misubi.team@gmail.com'}</span>. Our team will respond within 24 hours.</div>
            {ticket.mailto && (
              <a href={ticket.mailto} className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 text-xs font-bold hover:bg-cyan-500/30">
                📧 Open in mail app
              </a>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="bg-black/40 border-white/10"><SelectValue placeholder="Choose issue category" /></SelectTrigger>
              <SelectContent className="bg-[#0a0a18] border-white/10 text-white">
                <SelectItem value="points">Points / Rewards Glitch</SelectItem>
                <SelectItem value="navigation">Navigation Error</SelectItem>
                <SelectItem value="abuse">User Abuse / Report</SelectItem>
                <SelectItem value="technical">General Technical Issue</SelectItem>
              </SelectContent>
            </Select>
            <Textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="Describe the issue in detail..." className="bg-black/40 border-white/10 min-h-[100px]" />
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const d = await compress(f); setScreenshot(d); toast.success('Screenshot compressed & attached') } }} />
            <Button variant="outline" onClick={() => fileRef.current?.click()} className="w-full border-white/10 bg-white/5"><Camera className="w-4 h-4 mr-2" />{screenshot ? 'Screenshot attached ✓' : 'Attach Screenshot (compressed)'}</Button>
            <Button onClick={submit} disabled={loading} className="w-full bg-cyan-400 hover:bg-cyan-500 text-black font-bold">{loading ? 'Submitting...' : 'Submit Ticket'}</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ============== FLOATING ACTION DOCK (AI Chat + AI Video + SOS) ==============
function FloatingActionDock({ onAi, onVideo, user }) {
  const [sosOpen, setSosOpen] = useState(false)
  const [showLabels, setShowLabels] = useState(false)
  const { t } = useLang()
  return (
    <>
      <div className="fixed right-3 bottom-24 z-30 flex flex-col gap-2.5 items-end">
        <motion.button onClick={() => setSosOpen(true)} initial={{ scale: 0 }} animate={{ scale: 1 }} whileTap={{ scale: 0.9 }} className="w-12 h-12 rounded-full bg-gradient-to-br from-rose-500 to-red-700 shadow-[0_0_24px_rgba(244,63,94,0.5)] flex items-center justify-center text-white font-black text-xs ring-2 ring-rose-400/40">
          {t.sos}
        </motion.button>
        <motion.button onClick={onVideo} initial={{ scale: 0 }} animate={{ scale: 1 }} whileTap={{ scale: 0.9 }} className="w-12 h-12 rounded-full bg-gradient-to-br from-violet-500 to-purple-700 shadow-[0_0_20px_rgba(168,85,247,0.5)] flex items-center justify-center text-white">
          <Video className="w-5 h-5" />
        </motion.button>
        <motion.button onClick={onAi} initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, 5, -5, 0] }} transition={{ rotate: { duration: 3, repeat: Infinity } }} whileTap={{ scale: 0.9 }} className="w-14 h-14 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-pink-500 shadow-[0_0_30px_rgba(56,189,248,0.6)] flex items-center justify-center text-white ring-2 ring-cyan-300/40">
          <Bot className="w-6 h-6" />
        </motion.button>
      </div>
      <SosModal open={sosOpen} onClose={() => setSosOpen(false)} user={user} />
    </>
  )
}

// ============== SOS MODAL ==============
function SosModal({ open, onClose, user, targetUser }) {
  const [reason, setReason] = useState('')
  const [ctx, setCtx] = useState('')
  const [sent, setSent] = useState(null)
  const [sending, setSending] = useState(false)

  const submit = async (action) => {
    if (!reason) return toast.error('Pick a reason')
    setSending(true)
    let coords = null
    try {
      coords = await new Promise((res) => navigator.geolocation?.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(null), { timeout: 4000 }))
    } catch (_) { /* ignore */ }
    const r = await fetch(`${API}/sos`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, targetId: targetUser?.id, reason, context: ctx, action, lat: coords?.lat, lon: coords?.lon }) })
    const d = await r.json()
    setSending(false)
    setSent(d)
    toast.success(`Report filed · ${d.ticketNumber}`)
  }
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setReason(''); setCtx(''); setSent(null) } onClose() }}>
      <DialogContent className="bg-[#0a0a18] border-rose-500/30 text-white max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-rose-300"><AlertTriangle className="w-5 h-5" /> Safety / SOS</DialogTitle>
        </DialogHeader>
        {sent ? (
          <div className="text-center py-4 space-y-2">
            <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
            <div className="text-2xl font-black text-rose-300">{sent.ticketNumber}</div>
            <div className="text-xs text-slate-300">Your report has been filed and routed to moderators. Stay safe.</div>
          </div>
        ) : (
          <div className="space-y-3">
            {targetUser && (
              <div className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center gap-3">
                <AvatarDisplay avatar={targetUser.avatar} photo={targetUser.photo} size={36} />
                <div className="flex-1 text-sm">Reporting <span className="font-bold">{targetUser.nickname}</span></div>
              </div>
            )}
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="bg-black/40 border-white/10"><SelectValue placeholder="Reason for report" /></SelectTrigger>
              <SelectContent className="bg-[#0a0a18] border-white/10 text-white">
                <SelectItem value="harassment">Harassment / abuse</SelectItem>
                <SelectItem value="impersonation">Impersonation / fake profile</SelectItem>
                <SelectItem value="threat">Physical threat in the metro</SelectItem>
                <SelectItem value="theft">Theft / suspicious behavior</SelectItem>
                <SelectItem value="medical">Medical emergency</SelectItem>
                <SelectItem value="other">Other safety concern</SelectItem>
              </SelectContent>
            </Select>
            <Textarea value={ctx} onChange={e => setCtx(e.target.value)} placeholder="Briefly describe what happened (optional)" className="bg-black/40 border-white/10" />
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={() => submit('report')} disabled={sending} className="bg-amber-500 hover:bg-amber-600 text-black font-bold">Report only</Button>
              <Button onClick={() => submit('block')} disabled={sending || !targetUser} className="bg-rose-500 hover:bg-rose-600 text-white font-bold">Report &amp; Block</Button>
            </div>
            <div className="text-[10px] text-slate-500 text-center">Your live GPS is attached to help moderators respond fast.</div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

// ============== AI CHAT MODAL ==============
function AiChatModal({ open, onClose, user, onEscalate }) {
  const { lang, t } = useLang()
  const [msgs, setMsgs] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [escalate, setEscalate] = useState(false)
  const [sessionId] = useState(() => Math.random().toString(36).slice(2))
  const scrollRef = useRef(null)
  const recogRef = useRef(null)
  const [listening, setListening] = useState(false)

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, [msgs.length])

  const send = async (override) => {
    const text = (override || input).trim()
    if (!text) return
    setInput('')
    setMsgs(m => [...m, { role: 'user', content: text }])
    setLoading(true)
    setEscalate(false)
    try {
      const r = await fetch(`${API}/ai/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId, message: text, language: lang }) })
      const d = await r.json()
      if (d.error) {
        setMsgs(m => [...m, { role: 'assistant', content: `⚠️ ${d.error}` }])
      } else {
        setMsgs(m => [...m, { role: 'assistant', content: d.reply }])
        if (d.escalate) setEscalate(true)
        // TTS
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          const u = new SpeechSynthesisUtterance(d.reply)
          u.lang = lang === 'Hindi' ? 'hi-IN' : 'en-IN'
          window.speechSynthesis.speak(u)
        }
      }
    } catch (e) {
      setMsgs(m => [...m, { role: 'assistant', content: '⚠️ Network error' }])
    } finally { setLoading(false) }
  }

  const startVoice = () => {
    const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null
    if (!SR) return toast.error('Voice not supported on this browser')
    const r = new SR()
    r.lang = lang === 'Hindi' ? 'hi-IN' : 'en-IN'
    r.continuous = false
    r.interimResults = false
    r.onresult = (e) => { const text = e.results[0][0].transcript; setInput(text); setListening(false); send(text) }
    r.onerror = () => { setListening(false) }
    r.onend = () => setListening(false)
    r.start()
    recogRef.current = r
    setListening(true)
  }
  const stopVoice = () => { recogRef.current?.stop(); setListening(false) }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-gradient-to-b from-[#0a0a18] to-[#06060b] border-cyan-500/30 text-white max-w-md h-[80vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-4 pb-3 border-b border-white/10 sticky top-0 bg-[#0a0a18]/95 backdrop-blur z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-pink-500 flex items-center justify-center"><Bot className="w-5 h-5 text-white" /></div>
              <div>
                <DialogTitle className="text-base">{t.askMisubi}</DialogTitle>
                <div className="text-[10px] text-emerald-400">● {lang} · powered by GPT-5</div>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
        </DialogHeader>

        <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {msgs.length === 0 && (
            <div className="text-center py-6 space-y-2">
              <Sparkles className="w-8 h-8 text-cyan-300 mx-auto" />
              <div className="text-sm text-slate-300">{lang === 'Hindi' ? 'मेट्रो, स्टेशन, किराया, टाइमिंग कुछ भी पूछिए।' : 'Ask me anything about Delhi Metro routes, stations, fares, timings, gates...'}</div>
              <div className="grid grid-cols-1 gap-1.5 mt-3">
                {(lang === 'Hindi' ? ['राजीव चौक से हौज खास कितने स्टेशन हैं?', 'पीली लाइन का पहला और आखिरी ट्रेन समय?', 'AIIMS स्टेशन का गेट नंबर 1 कहाँ है?'] : ['How many stations from Rajiv Chowk to Hauz Khas?', 'First & last train on Yellow Line?', 'Where is gate 1 of AIIMS station?']).map(q => (
                  <button key={q} onClick={() => send(q)} className="text-xs px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-left hover:bg-white/10">{q}</button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm ${m.role === 'user' ? 'bg-cyan-500/30 border border-cyan-400/30' : 'bg-white/10 border border-white/10'}`}>{m.content}</div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="px-3 py-2 rounded-2xl bg-white/10 border border-white/10 text-sm flex gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" style={{ animationDelay: '0.2s' }} />
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" style={{ animationDelay: '0.4s' }} />
              </div>
            </div>
          )}
          {escalate && (
            <motion.button initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={onEscalate} className="w-full p-3 rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg">
              <Users className="w-4 h-4" /> {t.askCommunity}
            </motion.button>
          )}
        </div>

        <div className="border-t border-white/10 p-3 bg-black/40 flex gap-2 items-center">
          <button onClick={listening ? stopVoice : startVoice} className={`w-10 h-10 rounded-full flex items-center justify-center ${listening ? 'bg-rose-500 animate-pulse' : 'bg-white/10'}`}>
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <Input value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} placeholder={listening ? t.listening : (lang === 'Hindi' ? 'अपना सवाल लिखें...' : 'Type your transit question...')} className="bg-black/40 border-white/10" />
          <Button onClick={() => send()} disabled={loading || !input.trim()} className="bg-cyan-400 text-black font-bold px-3"><Send className="w-4 h-4" /></Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// ============== AI VIDEO CALL MODAL ==============
function AiVideoModal({ open, onClose, user, setUser }) {
  const { lang, t } = useLang()
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [streamOn, setStreamOn] = useState(false)
  const [analyzing, setAnalyzing] = useState(false)
  const [reply, setReply] = useState('')
  const [history, setHistory] = useState([])
  const [autoMode, setAutoMode] = useState(false)
  const autoTimerRef = useRef(null)
  const [context, setContext] = useState('')
  const [payLoading, setPayLoading] = useState(false)
  const unlocked = !!user?.aiVideoUnlocked

  useEffect(() => { if (!open) stop() }, [open]) // eslint-disable-line

  const start = async () => {
    if (!unlocked) return
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      streamRef.current = s
      if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play() }
      setStreamOn(true)
    } catch (e) {
      toast.error('Camera permission required: ' + e.message)
    }
  }
  const stop = () => {
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null }
    setStreamOn(false); setAutoMode(false)
    if (autoTimerRef.current) clearInterval(autoTimerRef.current)
  }

  const payNow = async () => {
    setPayLoading(true)
    try {
      const r = await fetch(`${API}/payment/initiate`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, amount: 20, purpose: 'ai_video_unlock' }) })
      const order = await r.json()
      // Simulate Paytm sandbox flow with a confirmation dialog
      await new Promise(res => setTimeout(res, 800))
      const confirm = await fetch(`${API}/payment/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: order.orderId, status: 'SUCCESS' }) })
      const d = await confirm.json()
      if (d.ok && d.user) {
        setUser(d.user)
        toast.success(`✓ ₹20 paid (Sandbox · ${order.orderId}). Lifetime access unlocked!`)
      } else {
        toast.error('Payment failed in sandbox')
      }
    } catch (e) {
      toast.error('Payment error: ' + e.message)
    } finally { setPayLoading(false) }
  }

  const captureAndAnalyze = async () => {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    setAnalyzing(true)
    const canvas = document.createElement('canvas')
    const maxW = 720
    const scale = Math.min(1, maxW / v.videoWidth)
    canvas.width = v.videoWidth * scale
    canvas.height = v.videoHeight * scale
    canvas.getContext('2d').drawImage(v, 0, 0, canvas.width, canvas.height)
    const dataUrl = canvas.toDataURL('image/jpeg', 0.7)
    try {
      const r = await fetch(`${API}/ai/vision`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ imageBase64: dataUrl, language: lang, context, prompt: lang === 'Hindi' ? 'मैं कहाँ हूँ और मुझे क्या करना चाहिए?' : 'Where am I and what should I do next?' }) })
      const d = await r.json()
      if (d.error) {
        toast.error(d.error)
      } else {
        setReply(d.reply)
        setHistory(h => [{ when: new Date(), text: d.reply }, ...h].slice(0, 10))
        if (typeof window !== 'undefined' && window.speechSynthesis) {
          const u = new SpeechSynthesisUtterance(d.reply)
          u.lang = lang === 'Hindi' ? 'hi-IN' : 'en-IN'
          window.speechSynthesis.speak(u)
        }
      }
    } catch (e) {
      toast.error('Vision error: ' + e.message)
    } finally { setAnalyzing(false) }
  }

  useEffect(() => {
    if (autoMode && streamOn) {
      captureAndAnalyze()
      autoTimerRef.current = setInterval(() => { if (!analyzing) captureAndAnalyze() }, 7000)
    } else if (autoTimerRef.current) {
      clearInterval(autoTimerRef.current)
    }
    return () => { if (autoTimerRef.current) clearInterval(autoTimerRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoMode, streamOn])

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) stop(); onClose() }}>
      <DialogContent className="bg-gradient-to-b from-[#0a0a18] to-[#06060b] border-violet-500/30 text-white max-w-md h-[90vh] p-0 overflow-hidden flex flex-col">
        <DialogHeader className="px-5 pt-4 pb-3 border-b border-white/10 sticky top-0 bg-[#0a0a18]/95 backdrop-blur z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-purple-700 flex items-center justify-center"><Video className="w-5 h-5 text-white" /></div>
              <div>
                <DialogTitle className="text-base">{t.videoCall}</DialogTitle>
                <div className="text-[10px] text-violet-300 flex items-center gap-1"><Radio className="w-3 h-3 animate-pulse" /> {lang} · vision analysis</div>
              </div>
            </div>
            <button onClick={onClose} className="text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
          </div>
        </DialogHeader>

        {!unlocked ? (
          // Paywall screen
          <div className="flex-1 overflow-y-auto p-6 flex flex-col items-center justify-center text-center">
            <motion.div initial={{ scale: 0 }} animate={{ scale: 1, rotate: [0, 5, -5, 0] }} transition={{ duration: 1.6, repeat: Infinity }} className="w-24 h-24 rounded-3xl bg-gradient-to-br from-violet-500 via-pink-500 to-orange-500 flex items-center justify-center mb-4 shadow-[0_0_60px_rgba(168,85,247,0.5)]">
              <Video className="w-12 h-12 text-white" />
            </motion.div>
            <h2 className="text-2xl font-black mb-1">{lang === 'Hindi' ? 'AI वीडियो नैविगेशन' : 'AI Video Navigation'}</h2>
            <p className="text-xs text-slate-300 max-w-xs">{lang === 'Hindi' ? 'अपना कैमरा प्वाइंट करें — AI आपको सही प्लेटफॉर्म तक गाइड करेगा। AI चैट हमेशा फ्री है।' : 'Point your camera — AI guides you to the right platform in real-time. (AI Chat is always free.)'}</p>
            <div className="mt-5 grid gap-2 w-full max-w-xs">
              {[lang === 'Hindi' ? 'जीवनभर एक्सेस — सिर्फ एक बार ₹20' : 'Lifetime access — just ₹20 once', lang === 'Hindi' ? 'दोनों भाषाओं में वॉइस गाइडेंस' : 'Bilingual voice + text guidance', lang === 'Hindi' ? 'GPT-5 Vision द्वारा संचालित' : 'Powered by GPT-5 Vision'].map(f => (
                <div key={f} className="flex items-center gap-2 text-left text-xs text-slate-300 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> {f}
                </div>
              ))}
            </div>
            <Card className="mt-5 p-4 w-full max-w-xs bg-gradient-to-br from-violet-500/20 to-pink-500/20 border-violet-400/40">
              <div className="text-[10px] uppercase font-bold text-violet-200">{lang === 'Hindi' ? 'एक बार भुगतान' : 'One-time payment'}</div>
              <div className="text-4xl font-black bg-gradient-to-r from-amber-300 to-pink-400 bg-clip-text text-transparent">₹20</div>
              <div className="text-[10px] text-slate-300 mt-1">{lang === 'Hindi' ? 'जीवनभर अनलॉक · कोई सब्सक्रिप्शन नहीं' : 'Lifetime unlock · no subscription'}</div>
              <Button onClick={payNow} disabled={payLoading} className="mt-3 w-full bg-gradient-to-r from-violet-500 to-pink-500 text-white font-bold h-11">
                {payLoading ? (lang === 'Hindi' ? 'पेमेंट हो रहा है...' : 'Processing...') : (lang === 'Hindi' ? 'Paytm से ₹20 भुगतान करें' : 'Pay ₹20 via Paytm')}
              </Button>
              <div className="mt-2 flex items-center justify-center gap-1 text-[9px] text-amber-300"><AlertTriangle className="w-2.5 h-2.5" /> Paytm Sandbox / Testing Mode — no real charge</div>
            </Card>
            <button onClick={onClose} className="mt-3 text-xs text-slate-400 underline">{lang === 'Hindi' ? 'बाद में' : 'Maybe later'}</button>
          </div>
        ) : (
          <>
            <div className="relative bg-black aspect-[3/4] flex items-center justify-center overflow-hidden">
              {streamOn ? (
                <>
                  <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 px-2 py-1 rounded-full bg-rose-500 text-white text-[10px] font-bold"><div className="w-2 h-2 rounded-full bg-white animate-pulse" /> LIVE</div>
                  {analyzing && <div className="absolute top-3 right-3 px-2 py-1 rounded-full bg-violet-500/80 text-white text-[10px] font-bold animate-pulse">Analyzing frame...</div>}
                  <AnimatePresence>
                    {reply && (
                      <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }} className="absolute bottom-3 left-3 right-3 rounded-2xl bg-black/80 backdrop-blur-xl border border-violet-400/40 p-3">
                        <div className="text-[10px] uppercase font-bold text-violet-300 mb-1 flex items-center gap-1"><Bot className="w-3 h-3" /> Misubi sees:</div>
                        <div className="text-sm text-white leading-snug">{reply}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <div className="text-center p-6">
                  <Video className="w-12 h-12 text-violet-300 mx-auto mb-2" />
                  <div className="text-sm text-slate-300">{lang === 'Hindi' ? 'अपने आस-पास का वीडियो स्ट्रीम करें और AI आपको सही प्लेटफॉर्म तक पहुँचाएगा।' : 'Live-stream your surroundings — AI will guide you to the right platform.'}</div>
                  <Button onClick={start} className="mt-4 bg-violet-500 hover:bg-violet-600 text-white font-bold"><Phone className="w-4 h-4 mr-2" /> Start AI Video Call</Button>
                  <div className="mt-2 text-[10px] text-emerald-300">✓ Lifetime unlocked</div>
                </div>
              )}
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2 bg-[#06060b]">
              <Input value={context} onChange={e => setContext(e.target.value)} placeholder={lang === 'Hindi' ? 'अतिरिक्त संदर्भ (वैकल्पिक): "मुझे हौज खास जाना है"' : "Extra context (optional): 'I need to reach Hauz Khas'"} className="bg-white/5 border-white/10 text-xs" />
              {history.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase text-slate-400 font-bold">Earlier guidance</div>
                  {history.map((h, i) => (
                    <div key={i} className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs">
                      <div className="text-[9px] text-slate-500 mb-0.5">{h.when.toLocaleTimeString()}</div>
                      {h.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
            {streamOn && (
              <div className="border-t border-white/10 p-3 bg-black/60 flex gap-2 items-center">
                <Button onClick={captureAndAnalyze} disabled={analyzing} className="flex-1 bg-gradient-to-r from-violet-500 to-purple-600 text-white font-bold">{analyzing ? 'Analyzing...' : (lang === 'Hindi' ? 'अभी विश्लेषण करें' : 'Analyze Now')}</Button>
                <button onClick={() => setAutoMode(a => !a)} className={`px-3 py-2 rounded-xl text-[10px] font-bold ${autoMode ? 'bg-emerald-500 text-black' : 'bg-white/10 text-slate-300'}`}>{autoMode ? 'AUTO ON' : 'AUTO'}</button>
                <button onClick={stop} className="p-2 rounded-xl bg-rose-500/20 text-rose-300"><VideoOff className="w-4 h-4" /></button>
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}


// ============== VOICE COMMAND BUTTON (Hey Misubi take me to X) ==============
function VoiceCommandButton({ stations, onMatch }) {
  const { lang } = useLang()
  const [listening, setListening] = useState(false)
  const recRef = useRef(null)

  const start = () => {
    const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null
    if (!SR) return toast.error('Voice not supported on this browser')
    const r = new SR()
    r.lang = lang === 'Hindi' ? 'hi-IN' : 'en-IN'
    r.continuous = false
    r.interimResults = false
    r.onresult = (e) => {
      const text = e.results[0][0].transcript.toLowerCase()
      setListening(false)
      let fromName = null, toName = null
      const fromTo = text.match(/from\s+(.+?)\s+to\s+(.+?)(?:$|[.,])/i)
      if (fromTo) { fromName = fromTo[1]; toName = fromTo[2] }
      else {
        const takeMe = text.match(/(?:take me to|to|go to|जाना है|ले चलो)\s+(.+?)(?:$|[.,])/i)
        if (takeMe) toName = takeMe[1]
      }
      const matchStation = (q) => {
        if (!q) return null
        const ql = q.trim().replace(/[\.\?\!]/g, '').toLowerCase()
        return stations.find(s => s.name.toLowerCase() === ql) || stations.find(s => s.name.toLowerCase().includes(ql)) || stations.find(s => ql.includes(s.name.toLowerCase()))
      }
      const fStation = matchStation(fromName)
      const tStation = matchStation(toName)
      if (tStation) {
        const fId = fStation?.id || (stations.find(s => s.name === 'Rajiv Chowk')?.id || stations[0].id)
        onMatch(fId, tStation.id)
        toast.success(`🎙 ${fStation ? `From ${fStation.name} to ` : 'To '}${tStation.name}`)
      } else {
        toast.error(`Couldn't find that station. Heard: "${text}"`)
      }
    }
    r.onerror = () => setListening(false)
    r.onend = () => setListening(false)
    try { r.start(); recRef.current = r; setListening(true) } catch (e) { toast.error(e.message) }
  }
  const stop = () => { recRef.current?.stop(); setListening(false) }

  return (
    <button onClick={listening ? stop : start} className={`flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold ${listening ? 'bg-rose-500 text-white animate-pulse' : 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'}`}>
      {listening ? <MicOff className="w-3 h-3" /> : <Mic className="w-3 h-3" />}
      {listening ? (lang === 'Hindi' ? 'सुन रहा हूँ' : 'Listening') : (lang === 'Hindi' ? 'बोलकर खोजें' : 'Hey Misubi')}
    </button>
  )
}


// ============== SHARE STATION BUTTON (for live ETA) ==============
function ShareStationButton({ user }) {
  const [stations, setStations] = useState([])
  const [open, setOpen] = useState(false)
  const [pickerQuery, setPickerQuery] = useState('')
  const [current, setCurrent] = useState(null)

  useEffect(() => {
    fetch(`${API}/metro/stations`).then(r => r.json()).then(setStations)
    // restore last shared
    const saved = typeof window !== 'undefined' ? localStorage.getItem(`mb_pos_${user.id}`) : null
    if (saved) setCurrent(JSON.parse(saved))
  }, [user.id])

  const share = async (station) => {
    let coords = null
    try {
      coords = await new Promise((res) => navigator.geolocation?.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude }), () => res(null), { timeout: 4000 }))
    } catch (_) { /* ignore */ }
    await fetch(`${API}/meetup/position`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, stationId: station.id, lat: coords?.lat, lon: coords?.lon }) })
    setCurrent(station)
    if (typeof window !== 'undefined') localStorage.setItem(`mb_pos_${user.id}`, JSON.stringify(station))
    setOpen(false); setPickerQuery('')
    toast.success(`Sharing live position: ${station.name}`)
  }
  const filtered = pickerQuery ? stations.filter(s => s.name.toLowerCase().includes(pickerQuery.toLowerCase())).slice(0, 50) : stations.slice(0, 50)

  return (
    <>
      <Card className="p-3 bg-gradient-to-r from-emerald-500/10 to-cyan-500/10 border-emerald-400/30 flex items-center gap-3">
        <Radio className={`w-5 h-5 ${current ? 'text-emerald-300 animate-pulse' : 'text-slate-400'}`} />
        <div className="flex-1">
          <div className="text-[10px] uppercase font-bold text-emerald-300">Live position broadcast</div>
          <div className="text-xs text-slate-300">{current ? `Currently at ${current.name}` : 'Off — buddies cannot see Live ETA'}</div>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} className="bg-emerald-500 hover:bg-emerald-600 text-black text-xs h-8 font-bold">{current ? 'Update' : 'Share'}</Button>
      </Card>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-[#0a0a18] border-white/10 text-white max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Train className="w-5 h-5 text-emerald-300" /> Where are you now?</DialogTitle></DialogHeader>
          <Input autoFocus placeholder="Search station..." value={pickerQuery} onChange={e => setPickerQuery(e.target.value)} className="bg-black/40 border-white/10" />
          <div className="max-h-[55vh] overflow-y-auto -mx-2">
            {filtered.map(s => (
              <button key={s.id} onClick={() => share(s)} className="w-full text-left px-3 py-2.5 hover:bg-white/10 rounded text-sm flex items-center gap-2">
                <Train className="w-3 h-3 text-slate-500" /> {s.name}
              </button>
            ))}
          </div>
          <div className="text-[10px] text-slate-500 text-center">Your station is only visible to your accepted Meetup Buddies.</div>
        </DialogContent>
      </Dialog>
    </>
  )
}


// ============== PUSH ENABLE CARD ==============
function PushEnableCard({ user }) {
  const [status, setStatus] = useState('unknown') // unknown | unsupported | denied | granted | enabled
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) { setStatus('unsupported'); return }
    if (Notification.permission === 'denied') setStatus('denied')
    else if (Notification.permission === 'granted') setStatus('granted')
    // Check existing subscription
    navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription().then((sub) => { if (sub) setStatus('enabled') }))
  }, [])

  const urlBase64ToUint8Array = (base64String) => {
    const padding = '='.repeat((4 - base64String.length % 4) % 4)
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
    const raw = atob(base64)
    const out = new Uint8Array(raw.length)
    for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i)
    return out
  }

  const enable = async () => {
    setBusy(true)
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') { setStatus('denied'); toast.error('Push permission denied'); return }
      const reg = await navigator.serviceWorker.ready
      const r = await fetch(`${API}/push/vapid`); const { publicKey } = await r.json()
      if (!publicKey) { toast.error('VAPID key missing'); return }
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) })
      await fetch(`${API}/push/subscribe`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, subscription: sub }) })
      setStatus('enabled')
      toast.success('Push notifications enabled ✓')
    } catch (e) {
      toast.error('Push setup failed: ' + e.message)
    } finally { setBusy(false) }
  }

  const test = async () => {
    setBusy(true)
    await fetch(`${API}/push/test`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId: user.id, title: 'Misubi · test', body: 'Push is working ✓ 🚇' }) })
    setBusy(false)
  }

  return (
    <div className="p-4 rounded-xl bg-gradient-to-r from-violet-500/15 to-blue-500/15 border border-violet-400/30 flex items-center gap-3">
      <div className="w-9 h-9 rounded-full bg-violet-500/30 flex items-center justify-center"><svg className="w-5 h-5 text-violet-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg></div>
      <div className="flex-1">
        <div className="font-bold text-sm">Push Notifications</div>
        <div className="text-[10px] text-slate-300">
          {status === 'enabled' && '✓ Enabled · friend requests · meetup alerts · safety pings'}
          {status === 'granted' && 'Permission granted · click to subscribe'}
          {status === 'unknown' && 'Get instant alerts for friend requests, meetups & safety'}
          {status === 'denied' && 'Blocked in browser settings'}
          {status === 'unsupported' && 'Not supported on this device'}
        </div>
      </div>
      {status === 'enabled' ? (
        <Button size="sm" onClick={test} disabled={busy} className="bg-violet-500 hover:bg-violet-600 text-white text-xs h-8 font-bold">Test</Button>
      ) : (
        <Button size="sm" onClick={enable} disabled={busy || status === 'unsupported' || status === 'denied'} className="bg-violet-500 hover:bg-violet-600 text-white text-xs h-8 font-bold">{busy ? '...' : 'Enable'}</Button>
      )}
    </div>
  )
}

// ============== REWARDS / GAMIFICATION TAB ==============
function RewardsTab({ user }) {
  const { lang } = useLang()
  const rewards = [
    { icon: '🎫', name: lang === 'Hindi' ? '1-दिन का मेट्रो पास' : '1-day Metro Pass', cost: '500 pts', color: 'from-cyan-400 to-blue-600' },
    { icon: '☕', name: lang === 'Hindi' ? 'फ्री CCD कूपन' : 'Free CCD Coffee Voucher', cost: '300 pts', color: 'from-amber-400 to-orange-600' },
    { icon: '🎬', name: lang === 'Hindi' ? 'PVR मूवी टिकट' : 'PVR Movie Ticket', cost: '1500 pts', color: 'from-violet-400 to-purple-600' },
    { icon: '🍔', name: lang === 'Hindi' ? 'मैकडोनाल्ड बर्गर कूपन' : 'McDonald\'s Burger Voucher', cost: '400 pts', color: 'from-rose-400 to-red-600' },
    { icon: '📚', name: lang === 'Hindi' ? 'Amazon ₹100 गिफ्ट कार्ड' : 'Amazon ₹100 Gift Card', cost: '1000 pts', color: 'from-emerald-400 to-teal-600' },
    { icon: '🎟️', name: lang === 'Hindi' ? 'BookMyShow ₹50 क्रेडिट' : 'BookMyShow ₹50 Credit', cost: '600 pts', color: 'from-pink-400 to-rose-600' },
    { icon: '🚇', name: lang === 'Hindi' ? '7-दिन का स्मार्ट कार्ड टॉप-अप' : '7-day Smart Card Top-up', cost: '2500 pts', color: 'from-indigo-400 to-blue-600' },
    { icon: '🛒', name: lang === 'Hindi' ? 'BigBasket ₹200 कूपन' : 'BigBasket ₹200 Coupon', cost: '1200 pts', color: 'from-lime-400 to-green-600' },
    { icon: '💎', name: lang === 'Hindi' ? 'Metro Legend स्किन + बैज' : 'Metro Legend Skin + Badge', cost: '5000 pts', color: 'from-fuchsia-500 to-pink-700' },
  ]
  return (
    <div className="space-y-4 pt-2 pb-6">
      <Card className="p-5 bg-gradient-to-br from-amber-500/20 via-pink-500/20 to-violet-500/20 border-amber-400/30 relative overflow-hidden">
        <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-amber-300/20 blur-2xl" />
        <div className="absolute -left-6 -bottom-6 w-24 h-24 rounded-full bg-pink-400/20 blur-2xl" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-1"><Crown className="w-5 h-5 text-amber-300" /><h2 className="font-black text-lg">{lang === 'Hindi' ? 'पुरस्कार बाज़ार' : 'Rewards Marketplace'}</h2></div>
          <div className="text-xs text-slate-300">{lang === 'Hindi' ? 'अपने मेट्रो पॉइंट्स को कूल पुरस्कारों के लिए रिडीम करें।' : 'Redeem your metro points for premium goodies & exclusive perks.'}</div>
          <div className="mt-3 flex items-center gap-3">
            <div className="text-3xl font-black bg-gradient-to-r from-amber-300 to-pink-400 bg-clip-text text-transparent">{user.points || 0}</div>
            <div className="text-[10px] text-slate-400 uppercase">{lang === 'Hindi' ? 'आपके पॉइंट्स' : 'your points'}</div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        {rewards.map((r, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} whileHover={{ scale: 1.03, rotateY: 5 }} style={{ transformStyle: 'preserve-3d', perspective: 600 }}>
            <Card className={`p-3 bg-gradient-to-br ${r.color} relative overflow-hidden border-white/20 shadow-xl`}>
              <div className="absolute inset-0 bg-black/40" />
              <div className="relative">
                <div className="text-3xl mb-1.5 drop-shadow-lg">{r.icon}</div>
                <div className="text-xs font-bold leading-tight mb-2 min-h-[2.4em]">{r.name}</div>
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-black text-white">{r.cost}</div>
                  <Badge className="text-[8px] px-1.5 py-0.5 bg-black/40 text-amber-200 border border-amber-300/40 font-bold animate-pulse">{lang === 'Hindi' ? 'जल्दी आ रहा है' : 'Coming Soon'}</Badge>
                </div>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      <Card className="p-4 bg-white/5 border-white/10 text-center">
        <Sparkles className="w-8 h-8 text-amber-300 mx-auto mb-1.5" />
        <div className="text-xs font-bold text-amber-200">{lang === 'Hindi' ? 'पुरस्कार रिडेम्पशन जल्द ही लाइव होगा' : 'Reward redemption launching soon'}</div>
        <div className="text-[10px] text-slate-400 mt-1">{lang === 'Hindi' ? 'अभी से पॉइंट कमाते रहें — आधिकारिक पार्टनरशिप अनाउंसमेंट अगले महीने।' : 'Keep earning points — official partnership announcements next month.'}</div>
      </Card>

      <div className="text-[10px] text-slate-500 text-center px-4">{lang === 'Hindi' ? 'पुरस्कार Misubi विवेक पर हैं, हस्तांतरण योग्य नहीं हैं और कानूनी निविदा का गठन नहीं करते हैं।' : 'Rewards subject to Misubi discretion, non-transferable, do not constitute legal tender, hold zero cash value.'}</div>
    </div>
  )
}

