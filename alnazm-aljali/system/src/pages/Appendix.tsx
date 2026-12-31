import { useCallback, useState } from 'react';
import { poem } from '../lib/poem';
import { setStatus } from '../lib/state';
import { useApp } from '../store';
import { VerseRow } from '../components/Verse';
import { VerseSheet } from '../components/VerseSheet';
import { useNoteCounts } from '../components/hooks';

export function AppendixPage() {
  const { state, today, act, go } = useApp();
  const [sheet, setSheet] = useState<string | null>(null);
  const noteCount = useNoteCounts();
  const quick = useCallback((id: string) => act((s) => setStatus(s, [id], 2, today)), [act, today]);
  const a = poem.appendix;
  const intro = { fontFamily: 'var(--f-verse)', fontSize: 'calc(1.1rem * var(--fs))', margin: '6px 0' };
  return (
    <div className={'wrap enter lay-' + state.settings.layout}>
      <div className="page-head"><div><div className="eyebrow">ملحق المطبوع</div><h1 className="page-title">الملحق</h1><div className="page-sub">خارج خطة الحفظ، ويمكن تسجيل حفظه هنا.</div></div></div>
      <h2 className="bab-h"><span>{a.title}</span></h2>
      <p className="small muted" style={{ textAlign: 'center', margin: 0 }}>{a.subtitle}</p>
      <p style={intro}>{a.intro}</p>
      <div className="verses">
        {a.items.filter((x) => !x.extra).map((it) => <VerseRow key={it.id} item={it} v={state.verses[it.id]} hide="none" noteCount={noteCount.get(it.id)} onQuick={quick} onOpen={setSheet} />)}
      </div>
      <h2 className="bab-h"><span>{a.extraTitle}</span></h2>
      <p style={intro}>{a.extraIntro}</p>
      <div className="verses">
        {a.items.filter((x) => x.extra).map((it) => <VerseRow key={it.id} item={it} v={state.verses[it.id]} hide="none" noteCount={noteCount.get(it.id)} onQuick={quick} onOpen={setSheet} />)}
      </div>
      {a.notes.map((n, i) => <p key={i} className="src-note">ملاحظة: {n} <button className="btn btn-sm btn-ghost" onClick={() => go('read', 'v178')}>إلى البيت 178</button></p>)}
      {sheet && <VerseSheet id={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}
