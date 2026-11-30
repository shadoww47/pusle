import { useEffect, useRef, useState } from 'react'
import { Download, Heart, Library, ListMusic, Pause, Play, Search, Settings, SkipBack, SkipForward, Volume2 } from 'lucide-react'
import { api } from './api'
import type { Song } from './types'

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds)) return '0:00'
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, '0')}`
}

export default function App() {
  const [query, setQuery] = useState('')
  const [songs, setSongs] = useState<Song[]>([])
  const [downloads, setDownloads] = useState<Song[]>([])
  const [playlists, setPlaylists] = useState<Record<string, Song[]>>({ 'Liked Songs': [] })
  const [current, setCurrent] = useState<Song | null>(null)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)
  const [activeView, setActiveView] = useState('discover')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const audioRef = useRef<HTMLAudioElement>(null)

  useEffect(() => { api<Record<string, Song[]>>('/api/playlists').then(setPlaylists).catch(() => {}) }, [])

  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.volume = volume
  }, [volume])

  const search = async (event?: React.FormEvent) => {
    event?.preventDefault()
    if (!query.trim()) return
    setLoading(true)
    setError('')
    try {
      setSongs(await api<Song[]>(`/api/search?q=${encodeURIComponent(query)}`))
      setActiveView('discover')
    } catch { setError('Could not load search results.') } finally { setLoading(false) }
  }

  const playSong = async (song: Song) => {
    try {
      setCurrent(song)
      let src = ''
      if (song.filepath) src = `/api/local_stream?file=${encodeURIComponent(song.filepath)}`
      else src = (await api<{ stream_url: string }>(`/api/stream?id=${song.videoId}`)).stream_url
      if (audioRef.current) {
        audioRef.current.src = src
        await audioRef.current.play()
        setPlaying(true)
      }
    } catch { setError('Playback could not be started.') }
  }

  const togglePlayback = () => {
    if (!audioRef.current) return
    if (playing) audioRef.current.pause(); else audioRef.current.play()
    setPlaying(!playing)
  }

  const toggleLiked = async (song: Song) => {
    const liked = playlists['Liked Songs'] ?? []
    const exists = liked.some((item) => item.videoId === song.videoId)
    await api<Record<string, Song[]>>(exists ? '/api/playlists/Liked%20Songs/remove' : '/api/playlists/Liked%20Songs/add', {
      method: 'POST', body: JSON.stringify(exists ? { videoId: song.videoId } : song),
    }).then(setPlaylists)
  }

  const loadDownloads = async () => {
    setActiveView('downloads')
    setDownloads(await api<Song[]>('/api/downloads'))
  }

  const downloadSong = (song: Song) => {
    api('/api/download', { method: 'POST', body: JSON.stringify(song) }).then(() => setError('Download added to queue.'))
  }

  const navItems = [
    ['discover', Search, 'Discover'],
    ['library', Library, 'Library'],
    ['playlists', ListMusic, 'Playlists'],
  ] as const

  const visibleSongs = activeView === 'downloads' ? downloads : songs

  return (
    <main className="h-screen overflow-hidden bg-[#09090b] text-zinc-100">
      <div className="flex h-[calc(100vh-96px)]">
        <aside className="w-64 shrink-0 border-r border-white/5 bg-[#0d0d10] p-5">
          <div className="mb-9 flex items-center gap-3 px-2"><div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-500 text-lg font-bold">P</div><span className="text-xl font-semibold tracking-tight">Pulse</span></div>
          <nav className="space-y-1">
            {navItems.map(([id, Icon, label]) => (
              <button key={id} onClick={async () => { if (id === 'downloads') loadDownloads(); else { setActiveView(id); if (id === 'library') setDownloads(await api<Song[]>('/api/downloads')) } }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${activeView === id ? 'bg-white/8 text-white' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}><Icon size={17}/>{label}</button>
            ))}
          </nav>
          <button onClick={() => setActiveView('settings')} className="absolute bottom-112 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-400 hover:text-white"><Settings size={17}/>Settings</button>
        </aside>

        <section className="min-w-0 flex-1 overflow-y-auto px-8 py-6">
          <form onSubmit={search} className="mx-auto mb-8 max-w-2xl">
            <div className="flex items-center rounded-full border border-white/8 bg-white/5 px-4"><Search size={18} className="text-zinc-500"/><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search songs, artists, albums" className="h-12 w-full bg-transparent px-3 text-sm outline-none placeholder:text-zinc-600"/><kbd className="rounded-md border border-white/10 px-2 py-1 text-[10px] text-zinc-500">⌘ K</kbd></div>
          </form>
          {error && <div className="mb-5 rounded-xl border border-violet-500/20 bg-violet-500/10 px-4 py-3 text-sm text-violet-200">{error}</div>}
          {activeView === 'playlists' ? (
            <div><h1 className="mb-5 text-2xl font-semibold">Your playlists</h1><div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{Object.entries(playlists).map(([name, items]) => <button key={name} className="rounded-2xl border border-white/5 bg-white/5 p-5 text-left"><div className="mb-8 grid h-10 w-10 place-items-center rounded-xl bg-violet-500/20 text-violet-300"><ListMusic size={20}/></div><div className="font-semibold">{name}</div><div className="mt-1 text-xs text-zinc-500">{items.length} tracks</div></button>)}</div></div>
          ) : (
            <><div className="mb-5 flex items-end justify-between"><div><p className="mb-1 text-xs font-medium uppercase tracking-widest text-violet-400">Pulse Radio</p><h1 className="text-2xl font-semibold">{activeView === 'downloads' ? 'Offline library' : query ? 'Search results' : 'Discover'}</h1></div></div>
            {loading ? <div className="grid h-64 place-items-center text-zinc-500">Searching…</div> : visibleSongs.length === 0 ? <div className="grid h-64 place-items-center rounded-2xl border border-dashed border-white/10 text-zinc-500">Search for a track to begin</div> : <div className="space-y-1">{visibleSongs.map((song) => (
              <div key={`${song.videoId}-${song.title}`} className="group flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-white/5">
                <button onClick={() => playSong(song)} className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-zinc-800"><img src={song.thumbnail} alt="" className="h-full w-full object-cover"/><span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100">{current?.videoId === song.videoId && playing ? <Pause size={17}/> : <Play size={17}/>}</span></button>
                <button onClick={() => playSong(song)} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-medium">{song.title}</p><p className="mt-1 truncate text-xs text-zinc-500">{song.artists}</p></button>
                <span className="hidden w-16 text-right text-xs text-zinc-500 sm:block">{song.duration}</span>
                <button onClick={() => toggleLiked(song)} className="rounded-lg p-2 text-zinc-500 hover:text-violet-400" title="Like"><Heart size={16}/></button>
                {activeView !== 'downloads' && <button onClick={() => downloadSong(song)} className="rounded-lg p-2 text-zinc-500 hover:text-white" title="Download"><Download size={16}/></button>}
              </div>
            ))}</div>}</>
          )}
        </section>
      </div>

      <footer className="fixed inset-x-0 bottom-0 h-24 border-t border-white/5 bg-[#0d0d10]/95 px-5 backdrop-blur-xl">
        <div className="grid h-full grid-cols-[1fr_2fr_1fr] items-center gap-6">
          <div className="flex min-w-0 items-center gap-3">{current ? <><img src={current.thumbnail} alt="" className="h-14 w-14 rounded-xl object-cover"/><div className="min-w-0"><p className="truncate text-sm font-medium">{current.title}</p><p className="mt-1 truncate text-xs text-zinc-500">{current.artists}</p></div></> : <div className="h-14 w-14 rounded-xl bg-zinc-800"/>}</div>
          <div className="mx-auto w-full max-w-xl"><div className="mb-2 flex justify-center gap-5"><button className="text-zinc-500"><SkipBack size={18}/></button><button onClick={togglePlayback} className="grid h-9 w-9 place-items-center rounded-full bg-white text-black">{playing ? <Pause size={17} fill="currentColor"/> : <Play size={17} fill="currentColor"/>}</button><button className="text-zinc-500"><SkipForward size={18}/></button></div><div className="flex items-center gap-3"><span className="w-9 text-right text-[10px] text-zinc-500">{formatTime(progress)}</span><input type="range" min="0" max={duration || 0} value={progress} onChange={(event) => { const value = Number(event.target.value); if (audioRef.current) audioRef.current.currentTime = value }} className="h-1 w-full accent-violet-500"/><span className="w-9 text-[10px] text-zinc-500">{formatTime(duration)}</span></div></div>
          <div className="flex justify-end"><Volume2 size={16} className="mr-3 text-zinc-500"/><input type="range" min="0" max="1" step="0.05" value={volume} onChange={(event) => setVolume(Number(event.target.value))} className="w-24 accent-violet-500"/></div>
        </div>
      </footer>
      <audio ref={audioRef} onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)} onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)} onEnded={() => setPlaying(false)} />
    </main>
  )
}
