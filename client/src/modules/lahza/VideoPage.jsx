// O'qituvchining videolari: kirish kodi, yangi video so'rovi va ro'yxat.
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Thumbnail } from "@remotion/player";
import { Copy, Trash2 } from "lucide-react";
import { GridBackground, PixelButton, PixelCard, PixelSprite } from "@/shared/components/ui/pixel";
import Input from "@/shared/components/ui/input/Input";
import { cn } from "@/shared/utils/cn";
import "./app/app.css"; // xabarlar (Toasts) uchun
import { api } from "./app/api.js";
import { FORMATS, toast, Toasts } from "./app/ui.jsx";
import { projectEnd } from "./movie/model.js";
import { Movie } from "./movie/Movie.jsx";

const field = "h-auto border-2 border-pixel-ink bg-card px-3 py-2.5 placeholder:text-muted-foreground md:text-base";
const EXAMPLES = ["7-sinf, fotosintez qanday ishlaydi", "5-sinf, kasrlarni qo'shish", "8-sinf, Nyutonning birinchi qonuni"];

const Login = ({ onDone }) => {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("login", { method: "POST", body: { code: code.trim() } });
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };
  return (
    <div className="container grid items-center gap-10 py-12 md:grid-cols-[1.1fr_1fr] md:py-20">
      <div>
        <PixelSprite name="film" size={72} />
        <h1 className="mt-6 max-w-lg text-balance font-pixel text-4xl font-bold leading-tight md:text-5xl">Darsingiz uchun 2D video</h1>
        <p className="mt-4 max-w-lg text-lg text-muted-foreground">
          Mavzuni yozasiz, Claude sahnalarni chizadi, o'zbekcha diktor o'qiydi. Tayyor videoni o'quvchilarga havola qilib yuborasiz.
        </p>
      </div>
      <PixelCard as="form" onSubmit={submit} className="p-6">
        <label htmlFor="code" className="font-pixel text-lg font-semibold">O'qituvchi kodi</label>
        <Input id="code" type="password" autoComplete="current-password" required value={code} onChange={(e) => setCode(e.target.value)} aria-invalid={!!error} aria-describedby="code-help" className={cn(field, "mt-2")} />
        <p id="code-help" role={error ? "alert" : undefined} className={cn("mt-2 text-sm", error ? "font-semibold text-red-700" : "text-muted-foreground")}>
          {error || "Kodni LearnStuff administratoridan olasiz."}
        </p>
        <PixelButton type="submit" disabled={busy} className="mt-5">{busy ? "Tekshirilmoqda" : "Kirish"}</PixelButton>
      </PixelCard>
    </div>
  );
};

const NewVideo = () => {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [format, setFormat] = useState(FORMATS[0]);
  const [busy, setBusy] = useState(false);
  const start = async (prompt) => {
    setBusy(true);
    try {
      const { id } = await api("projects", { method: "POST", body: { name: prompt.slice(0, 50) || "Yangi video", width: format.width, height: format.height } });
      navigate(`/video/${id}`, { state: { prompt } });
    } catch (e) {
      toast(e.message);
      setBusy(false);
    }
  };
  return (
    <PixelCard as="form" className="mt-8 p-5 md:p-6" onSubmit={(e) => { e.preventDefault(); if (text.trim()) start(text.trim()); }}>
      <label htmlFor="topic" className="font-pixel text-xl font-semibold">Nima haqida video kerak?</label>
      <Input id="topic" type="textarea" rows={3} maxLength={4000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Mavzu, sinf va nimaga urg'u berish kerakligi" className={cn(field, "mt-3 min-h-24")} />
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map((x) => (
          <button key={x} type="button" onClick={() => setText(x)} className="rounded-sm bg-secondary px-3 py-1.5 text-sm transition-colors hover:bg-primary hover:text-primary-foreground">{x}</button>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
        <fieldset>
          <legend className="mb-2 text-sm text-muted-foreground">Format</legend>
          <div className="flex flex-wrap gap-2">
            {FORMATS.map((f) => (
              <label key={f.id} className={cn("cursor-pointer rounded-sm border-2 px-3 py-1.5 text-sm focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2", format === f ? "border-pixel-ink bg-pixel-coin text-pixel-ink" : "border-border bg-card hover:bg-secondary")}>
                <input type="radio" name="format" className="sr-only" checked={format === f} onChange={() => setFormat(f)} />
                {f.label} <span className="tabular-nums">({f.ratio})</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-4">
          <PixelButton variant="secondary" disabled={busy} onClick={() => start("")}>Bo'sh ochish</PixelButton>
          <PixelButton type="submit" disabled={busy || !text.trim()} className="disabled:opacity-50">{busy ? "Ochilmoqda" : "Video yasash"}</PixelButton>
        </div>
      </div>
    </PixelCard>
  );
};

const VideoCard = ({ id, project: p, rev, error, reload }) => {
  const act = async (fn) => {
    try { await fn(); } catch (e) { toast(e.message); }
    reload();
  };
  const remove = () => act(async () => {
    const { trash } = await api(`projects/${id}`, { method: "DELETE" });
    toast(`"${p?.name ?? id}" o'chirildi`, { label: "Qaytarish", run: () => act(() => api(`projects/${id}/restore`, { method: "POST", body: { trash } })) });
  });
  const total = p ? projectEnd(p) : 1;
  const tool = "grid size-10 place-items-center rounded-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";
  return (
    <PixelCard as="li" className="flex flex-col overflow-hidden">
      <Link to={`/video/${id}`} aria-label={p ? `${p.name} videosini ochish` : undefined} className="grid h-48 place-items-center overflow-hidden border-b-2 border-pixel-ink bg-secondary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ring">
        {error ? <span className="p-4 text-sm">{error}</span> : p.clips.length ? (
          <span className="pointer-events-none block max-w-full" style={{ height: "100%", aspectRatio: `${p.width}/${p.height}` }}>
            <Thumbnail component={Movie} inputProps={{ project: p }} compositionWidth={p.width} compositionHeight={p.height} fps={p.fps} durationInFrames={total} frameToDisplay={Math.floor(total / 3)} style={{ width: "100%", height: "100%" }} />
          </span>
        ) : <span className="text-sm text-muted-foreground">Hali bo'sh</span>}
      </Link>
      <div className="flex items-center gap-1 p-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-semibold">{p?.name ?? id}</h3>
          {p && <p className="text-sm tabular-nums text-muted-foreground">{Math.round(total / p.fps)} soniya, {new Date(Number(rev)).toLocaleDateString("ru")}</p>}
        </div>
        {p && <button type="button" title="Nusxa olish" aria-label="Nusxa olish" className={tool} onClick={() => act(() => api(`projects/${id}/copy`, { method: "POST" }))}><Copy size={18} /></button>}
        <button type="button" title="O'chirish" aria-label="O'chirish" className={tool} onClick={remove}><Trash2 size={18} /></button>
      </div>
    </PixelCard>
  );
};

const Videos = ({ name, onLogout }) => {
  const { data, error, refetch } = useQuery({ queryKey: ["lahza", "projects"], queryFn: () => api("projects"), staleTime: 0, refetchOnMount: "always" });
  return (
    <div className="container py-8 md:py-12">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="flex items-center gap-4 font-pixel text-4xl font-bold leading-none md:text-5xl"><PixelSprite name="film" size={48} />Video</h1>
        <p className="flex items-center gap-3 text-muted-foreground">{name}
          <button type="button" className="underline underline-offset-4 hover:text-foreground" onClick={() => api("logout", { method: "POST" }).then(onLogout, (e) => toast(e.message))}>Chiqish</button>
        </p>
      </header>
      <NewVideo />
      <h2 className="mt-14 font-pixel text-2xl font-bold">Videolarim</h2>
      {error ? (
        <div role="alert" className="mt-4"><p>{error.message}</p><PixelButton variant="secondary" className="mt-4" onClick={() => refetch()}>Qayta urinish</PixelButton></div>
      ) : !data ? (
        <div aria-busy="true" aria-label="Yuklanmoqda" className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-64 rounded-md bg-secondary motion-safe:animate-pulse" />)}</div>
      ) : !data.length ? (
        <p className="mt-4 max-w-prose text-muted-foreground">Birinchi videongiz shu yerda turadi. Yuqoriga mavzuni yozing, qolganini Claude boshlab beradi.</p>
      ) : (
        <ul className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{data.map((x) => <VideoCard key={x.id} {...x} reload={refetch} />)}</ul>
      )}
    </div>
  );
};

const VideoPage = () => {
  const client = useQueryClient();
  const { data: me, error, isPending, refetch } = useQuery({ queryKey: ["lahza", "me"], queryFn: () => api("me"), retry: false, staleTime: 0 });
  useEffect(() => { document.title = "Video | LearnStuff"; }, []);
  return (
    <div className="relative isolate min-h-full overflow-hidden">
      <GridBackground fade="bottom" />
      {isPending ? <div role="status" className="grid min-h-[60vh] place-items-center font-pixel text-xl">Yuklanmoqda...</div>
        : me && !error ? <Videos name={me.name} onLogout={() => { client.removeQueries({ queryKey: ["lahza", "projects"] }); refetch(); }} />
        : error.code === 401 ? <Login onDone={refetch} />
        : <div role="alert" className="container py-20"><h1 className="font-pixel text-3xl font-bold">Bo'lim ochilmadi</h1><p className="my-5">{error.message}</p><PixelButton onClick={() => refetch()}>Qayta urinish</PixelButton></div>}
      <Toasts />
    </div>
  );
};

export default VideoPage;
