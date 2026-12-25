// "See it work": an animated copy of a tool's own window, scene by scene, on
// the tool's page. The windows copy the real tools' look (the After Effects
// panel, the CEP Packager app); the steps under them say what each scene shows.
// Scenes are drawn at 960×540 and scaled to fit. Everything moves with CSS, so
// pausing stops it all at once, and with reduced motion each scene shows its
// end state.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardPaste, File, FolderOpen, FolderTree, Link2, ListChecks, Menu, Pause, Pencil, Play, RotateCw, Settings, Table2, Wrench } from 'lucide-react';
import './toolPreview.css';

const W = 960, H = 540;
/** How long each scene plays. */
const STEP = 5200;

type Vars = Record<string, string | number>;
/** Starts an animation `ms` after the scene starts. */
const at = (ms: number, more: Vars = {}) => ({ '--d': `${ms}ms`, ...more }) as CSSProperties;
/** Shown from `from` to `to` only. */
const during = (from: number, to: number) => ({ '--d': `${from}ms`, '--l': `${to - from}ms` }) as CSSProperties;
/** Gone after `ms`. */
const until = (ms: number) => ({ '--l': `${ms}ms` }) as CSSProperties;
/** Typed in, `n` characters. */
const typed = (ms: number, n: number) => ({ '--d': `${ms}ms`, '--n': n }) as CSSProperties;

// ── The pointer ──────────────────────────────────────────────────────────────

/** A pointer that moves to each `[data-click]` target and clicks it at `at`. */
function Cursor({ clicks }: { clicks: { on: string; at: number }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [points, setPoints] = useState<[number, number][] | null>(null);
  useLayoutEffect(() => {
    const scene = ref.current?.closest('.tp-scene') as HTMLElement | null;
    if (!scene) return;
    const box = scene.getBoundingClientRect();
    const k = box.width / scene.offsetWidth || 1;
    setPoints(clicks.map(c => {
      const el = scene.querySelector(`[data-click="${c.on}"]`);
      if (!el) return [W / 2, H / 2];
      const r = el.getBoundingClientRect();
      return [(r.left - box.left + Math.min(r.width * 0.5, 40)) / k, (r.top - box.top + r.height * 0.55) / k];
    }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const move = 750;
  return (
    <div ref={ref} aria-hidden="true">
      {points && clicks.map((c, i) => {
        const [x2, y2] = points[i];
        const [x1, y1] = i ? points[i - 1] : [W * 0.82, H * 0.95];
        const start = Math.max(0, c.at - move);
        const next = clicks[i + 1] ? Math.max(0, clicks[i + 1].at - move) : null;
        return (
          <Fragment key={i}>
            <span className="tp-cursor" data-last={next === null}
              style={{ '--x1': `${x1}px`, '--y1': `${y1}px`, '--x2': `${x2}px`, '--y2': `${y2}px`, '--d': `${start}ms`, '--h': `${next ?? 0}ms` } as CSSProperties}>
              <svg viewBox="0 0 24 24"><path d="M4 2.5 19.5 13l-7 1.2 4 7.3-2.6 1.4-4-7.3L4.8 20Z" /></svg>
            </span>
            <span className="tp-ring" style={{ left: x2, top: y2, '--d': `${c.at}ms` } as CSSProperties} />
          </Fragment>
        );
      })}
    </div>
  );
}

// ── Fastoosh Data Automator 2.5 (an After Effects panel) ─────────────────────

const PEOPLE = [
  { name: 'Lina', role: 'Designer', colour: '#ffb000' },
  { name: 'Adam', role: 'Animator', colour: '#9d8bff' },
  { name: 'Sofia', role: 'Producer', colour: '#7fd6e2' },
];
const NEW_ROW = { name: 'Yasmine', role: 'Editor', colour: '#ff8fa3' };
/** The template's layers, each with the column it takes. */
const LAYERS = [
  { layer: 'Name', kind: 'T', value: (p: typeof NEW_ROW) => p.name },
  { layer: 'Role', kind: 'T', value: (p: typeof NEW_ROW) => p.role },
  { layer: '#Color', kind: '▢', value: (p: typeof NEW_ROW) => p.colour },
];

function TeamCard({ person, ghost, style, className = '' }: {
  person?: { name: string; role: string; colour: string }; ghost?: boolean; style?: CSSProperties; className?: string;
}) {
  return (
    <div className={`tp-card ${ghost ? 'is-ghost' : ''} ${className}`} style={{ ...style, '--c': person?.colour ?? '#5a5a66' } as CSSProperties}>
      <i className="tp-card-ball" />
      <div className="tp-card-text">
        <b>{person?.name ?? 'Name'}</b>
        <span>{person?.role ?? 'Role'}</span>
      </div>
      <i className="tp-card-logo" />
    </div>
  );
}

type StepId = 'data' | 'match' | 'output';
const STEPS: { id: StepId; name: string }[] = [{ id: 'data', name: 'Data' }, { id: 'match', name: 'Match layers' }, { id: 'output', name: 'Output' }];
const LOADED = 'team-cards.xlsx, 3 rows';
const MATCHED = '3 of 3 matched';
const OUTPUT = 'Generated_Comps, Renders';

const Ic = ({ children, ...rest }: { children: ReactNode; 'data-click'?: string }) => <span className="tp-ib" {...rest}>{children}</span>;
const Sel = ({ children, wide }: { children: ReactNode; wide?: boolean }) => <span className={`tp-in-box is-select ${wide ? 'is-wide' : ''}`}><span className="tp-cut">{children}</span><ChevronDown /></span>;
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="tp-f"><span className="tp-f-label">{label}</span>{children}</div>;
const Mark = ({ from }: { from?: number }) => <span className={`tp-mark ${from === undefined ? '' : 'tp-pop'}`} style={from === undefined ? undefined : at(from)}><Check /></span>;

/** Swaps `before` for `after` at `ms`. */
const Swap = ({ ms, before, after }: { ms: number; before: ReactNode; after: ReactNode }) => (
  <span className="tp-stack"><span className="tp-until" style={until(ms)}>{before}</span><span className="tp-fade" style={at(ms)}>{after}</span></span>
);

/** Preview, Generate and the arrow, with the line under them. */
function RunBar({ count = 'Generate 3', hint = '3 rows will be built.', off, press }: { count?: ReactNode; hint?: ReactNode; off?: boolean; press?: number }) {
  return (
    <div className="tp-foot-in">
      <div className="tp-run">
        <span className={`tp-b ${off ? 'is-off' : ''}`}>Preview</span>
        <span className={`tp-b is-main ${off ? 'is-off' : ''} ${press === undefined ? '' : 'tp-press'}`} data-click="generate" style={press === undefined ? undefined : at(press)}>{count}</span>
        <Ic data-click="more"><ChevronDown /></Ic>
      </div>
      <div className="tp-hint">{hint}</div>
    </div>
  );
}

/** The bar that appears after a run. `person` says when each comp is the one shown; null leaves it out. */
function LastRun({ person }: { person: (i: number) => { className?: string; style?: CSSProperties } | null }) {
  const each = (text: (i: number) => string) => <span className="tp-stack">{PEOPLE.map((p, i) => { const on = person(i); return on && <span key={p.name} {...on}>{text(i)}</span>; })}</span>;
  return (
    <div className="tp-foot-in">
      <div className="tp-run"><Sel>{each(i => PEOPLE[i].name)}</Sel><span className="tp-q">{each(i => `${i + 1} / 3`)}</span><Ic><ChevronLeft /></Ic><Ic data-click="forward"><ChevronRight /></Ic></div>
      <div className="tp-lks"><span className="tp-lk">Queue this comp</span><span className="tp-lk">Queue all</span><span className="tp-lk">Show folder</span><span className="tp-lk">Remove last run</span></div>
      <RunBar />
    </div>
  );
}

function AeWindow({ open, body, sums, marks, foot, viewer, bottom, bottomTitle = 'Project', over }: {
  open: StepId; body: ReactNode; sums: Partial<Record<StepId, ReactNode>>; marks: Partial<Record<StepId, ReactNode>>;
  foot: ReactNode; viewer: ReactNode; bottom: ReactNode; bottomTitle?: string; over?: ReactNode;
}) {
  return (
    <div className="tp-ae">
      <div className="tp-ae-main">
        <div className="tp-ae-head"><span>Composition</span><b>Team card</b></div>
        <div className="tp-ae-viewer">{viewer}</div>
        <div className="tp-ae-head"><span>{bottomTitle}</span></div>
        <div className="tp-ae-bottom">{bottom}</div>
      </div>
      <div className="tp-da">
        <div className="tp-da-top"><Sel wide>Team card</Sel><Ic><RotateCw /></Ic><Ic><Wrench /></Ic><Ic><Menu /></Ic></div>
        <div className="tp-da-main">
          {STEPS.map(s => (
            <Fragment key={s.id}>
              <div className={`tp-head ${open === s.id ? 'is-open' : ''}`}>
                <ChevronRight /><b>{s.name}</b><span className="tp-sum">{open === s.id ? null : sums[s.id]}</span><span className="tp-mark-slot">{marks[s.id]}</span>
              </div>
              {open === s.id && <div className="tp-body">{body}</div>}
            </Fragment>
          ))}
        </div>
        <div className="tp-foot">{foot}</div>
        {over}
      </div>
    </div>
  );
}

function ProjectItems({ extra, from = 0 }: { extra?: string[]; from?: number }) {
  return (
    <div className="tp-proj">
      <div><i className="tp-ico is-comp" />Team card</div>
      {extra && <div className="tp-in" style={at(from)}><i className="tp-ico is-folder is-open" />Generated_Comps</div>}
      {extra?.map((n, i) => <div key={n} className="tp-in tp-indent" style={at(from + 350 + i * 600)}><i className="tp-ico is-comp" />{n}</div>)}
    </div>
  );
}

/** The Data step once a table is loaded. */
function DataLoaded({ source, icon, status = '— No status column —' }: { source: string; icon?: ReactNode; status?: string }) {
  return (
    <>
      <div className="tp-f is-source">{icon ?? <Table2 />}<b className="tp-f-text">{source}</b><Ic><RotateCw /></Ic><span className="tp-lk">Change</span></div>
      <Row label="Media"><span className="tp-in-box is-empty">Images / videos folder</span><Ic><FolderOpen /></Ic></Row>
      <Row label="Status in"><Sel>{status}</Sel></Row>
      <Row label="Use rows"><Sel>All rows</Sel></Row>
      <div className="tp-lk">View all rows</div>
      <div className="tp-next"><span className="tp-b" data-click="next">Next: match layers</span></div>
    </>
  );
}

function OutputBody() {
  return (
    <>
      <Row label="Project folder"><span className="tp-in-box is-empty">Generated_Comps</span><Ic><Pencil /></Ic><Ic><FolderTree /></Ic></Row>
      <Row label="Comp names"><Sel>Name</Sel></Row>
      <Row label="Empty cell"><Sel>Skip the row</Sel></Row>
      <Row label="Output To"><span className="tp-in-box"><span className="tp-cut">C:/Team/Renders</span></span><Ic><FolderOpen /></Ic></Row>
      <Row label="Output Module"><Sel>High Quality</Sel><Ic><RotateCw /></Ic></Row>
      <div className="tp-f"><span className="tp-box is-on"><Check /></span><span className="tp-f-text">Shrink long text to fit</span><Ic><ListChecks /></Ic><Ic><Settings /></Ic></div>
      <div className="tp-lk">More options</div>
    </>
  );
}

function Sheet({ title, google, rows, status }: { title: string; google?: boolean; rows: ReactNode; status?: boolean }) {
  return (
    <div className={`tp-sheet ${status ? 'has-status' : ''}`}>
      <div className="tp-sheet-bar"><i className={google ? '' : 'is-excel'} />{title}</div>
      <div className="tp-sheet-row is-head"><span>Name</span><span>Role</span><span>#Color</span>{status && <span>Status</span>}</div>
      {rows}
    </div>
  );
}
const cells = (p: typeof NEW_ROW) => <><span>{p.name}</span><span>{p.role}</span><span><i className="tp-swatch" style={{ background: p.colour }} />{p.colour}</span></>;

function DaData() {
  const load = 1300;
  return (
    <AeWindow open="data"
      viewer={<Sheet title="team-cards.xlsx" rows={PEOPLE.map((p, i) => <div key={p.name} className="tp-sheet-row tp-lit" style={at(load + 200 + i * 220)}>{cells(p)}</div>)} />}
      bottom={<ProjectItems />}
      sums={{ match: <Swap ms={load + 700} before="Needs data" after={MATCHED} />, output: OUTPUT }}
      marks={{ data: <Mark from={load + 200} />, match: <Mark from={load + 800} />, output: <Mark /> }}
      foot={<Swap ms={load} before={<RunBar count="Generate" hint="Choose your data to start." off />} after={<RunBar />} />}
      body={<>
        <div className="tp-until tp-over-body" style={until(load)}>
          <p className="tp-q">Each row of your data becomes one comp.</p>
          <div className="tp-chips">
            <span className="tp-b"><b className="tp-g">G</b>Google Sheet</span><span className="tp-b"><Link2 />Link</span>
            <span className="tp-b tp-press" data-click="file" style={at(900)}><File />File</span><span className="tp-b"><ClipboardPaste />Paste</span>
          </div>
          <div className="tp-lk">Create my spreadsheet</div>
        </div>
        <div className="tp-in tp-body-in" style={at(load)}><DataLoaded source="team-cards.xlsx · 3 rows" /></div>
        <Cursor clicks={[{ on: 'file', at: 900 }, { on: 'next', at: 4400 }]} />
      </>}
    />
  );
}

function DaMatch() {
  const next = 3500;
  const outlines = ['is-name', 'is-role', 'is-card'];
  return (
    <AeWindow open="match"
      viewer={<div className="tp-match-view">
        <TeamCard ghost />
        {outlines.map((c, i) => <i key={c} className={`tp-outline ${c}`} style={during(500 + i * 700, 1300 + i * 700)} />)}
      </div>}
      bottom={<div className="tp-layers">
        {LAYERS.map((r, i) => (
          <div key={r.layer}><span className="tp-layer-kind">{r.kind}</span>{r.layer}<i className="tp-tag tp-pop" style={at(700 + i * 700)}>{r.layer}</i></div>
        ))}
      </div>}
      bottomTitle="Layers"
      sums={{ data: LOADED, output: OUTPUT }}
      marks={{ data: <Mark />, match: <Mark from={2500} />, output: <Mark /> }}
      foot={<RunBar />}
      body={<>
        <p className="tp-q">Matches apply to all rows.</p>
        {LAYERS.map((r, i) => (
          <Fragment key={r.layer}>
            {i === 2 && <div className="tp-group">Controls</div>}
            <div className="tp-km">
              <div>{r.layer}<small><Swap ms={next} before={r.value(PEOPLE[0])} after={r.value(PEOPLE[1])} /></small></div>
              <Sel><Swap ms={650 + i * 700} before={<span className="tp-dim">Choose</span>} after={r.layer} /><i className="tp-flash" style={during(650 + i * 700, 1350 + i * 700)} /></Sel>
            </div>
          </Fragment>
        ))}
        <div className="tp-example"><span>Example values from row <Swap ms={next} before="1" after="2" /></span><Ic><ChevronLeft /></Ic><Ic data-click="row"><ChevronRight /></Ic><span className="tp-lk">View all rows</span></div>
        <div className="tp-lks"><span className="tp-lk">Match again</span><span className="tp-lk">More</span></div>
        <Cursor clicks={[{ on: 'row', at: next }]} />
      </>}
    />
  );
}

function DaGenerate() {
  const t0 = 1200, each = 700, end = t0 + 200 + each * 3;
  return (
    <AeWindow open="output"
      viewer={<div className="tp-stack is-centre">
        <TeamCard ghost className="tp-until" style={until(t0 + 200)} />
        {PEOPLE.map((p, i) => <TeamCard key={p.name} person={p} className={i < 2 ? 'tp-window' : 'tp-fade'} style={i < 2 ? during(t0 + 200 + i * each, t0 + 200 + (i + 1) * each) : at(t0 + 200 + i * each)} />)}
      </div>}
      bottom={<ProjectItems extra={PEOPLE.map(p => p.name)} from={t0 + 100} />}
      sums={{ data: LOADED, match: MATCHED }}
      marks={{ data: <Mark />, match: <Mark />, output: <Mark /> }}
      foot={<span className="tp-stack">
        <span className="tp-until" style={until(t0 + 200)}><RunBar press={t0} /></span>
        <span className="tp-window" style={during(t0 + 200, end)}>
          <span className="tp-foot-in">
            <span className="tp-building"><span className="tp-stack">{PEOPLE.map((p, i) => <span key={p.name} className="tp-window" style={during(t0 + 200 + i * each, t0 + 200 + (i + 1) * each)}>Building {i + 1} of 3</span>)}</span><span className="tp-b">Cancel</span></span>
            <span className="tp-bar"><i className="tp-grow is-linear" style={at(t0 + 200, { '--l': `${end - t0 - 200}ms` })} /></span>
          </span>
        </span>
        <span className="tp-fade tp-rise" style={at(end)}><LastRun person={i => i === 2 ? {} : null} /></span>
      </span>}
      body={<><OutputBody /><Cursor clicks={[{ on: 'generate', at: t0 }]} /></>}
    />
  );
}

function DaVersions() {
  const cut = [1300, 2700];
  const show = (i: number) => i === 0 ? { className: 'tp-until', style: until(cut[0]) } : i === 1 ? { className: 'tp-window', style: during(cut[0], cut[1]) } : { className: 'tp-fade', style: at(cut[1]) };
  return (
    <AeWindow open="output"
      viewer={<div className="tp-stack is-centre">{PEOPLE.map((p, i) => <TeamCard key={p.name} person={p} {...show(i)} />)}</div>}
      bottomTitle="Render Queue"
      bottom={<div className="tp-queue">
        {PEOPLE.map(p => <div key={p.name}><i className="tp-swatch" style={{ background: p.colour }} />{p.name}<span className="tp-queue-state">Queued</span></div>)}
      </div>}
      sums={{ data: LOADED, match: MATCHED }}
      marks={{ data: <Mark />, match: <Mark />, output: <Mark /> }}
      foot={<LastRun person={show} />}
      body={<><OutputBody /><Cursor clicks={cut.map(ms => ({ on: 'forward', at: ms }))} /></>}
    />
  );
}

function DaWatch() {
  const menu = 700, start = 1600, row = 2200, render = 2800, done = 4100;
  return (
    <AeWindow open="data"
      viewer={<Sheet google status title="Team · Google Sheet" rows={<>
        {PEOPLE.map(p => <div key={p.name} className="tp-sheet-row">{cells(p)}<span><span className="tp-status is-done">done</span></span></div>)}
        <div className="tp-sheet-row tp-in is-new" style={at(row)}>{cells(NEW_ROW)}
          <span><span className="tp-stack">
            <span className="tp-status is-ready tp-window" style={during(row, render)}>ready</span>
            <span className="tp-status is-busy tp-window" style={during(render, done)}>rendering</span>
            <span className="tp-status is-done tp-fade" style={at(done)}>done</span>
          </span></span>
        </div>
      </>} />}
      bottomTitle="Render Queue"
      bottom={<div className="tp-queue">
        <div className="tp-until is-empty" style={until(render)}>No items</div>
        <div className="tp-in" style={at(render)}>
          <i className="tp-swatch" style={{ background: NEW_ROW.colour }} />{NEW_ROW.name}
          <span className="tp-bar is-inline"><i className="tp-grow is-linear" style={at(render + 100, { '--l': `${done - render - 200}ms` })} /></span>
          <span className="tp-queue-state tp-stack">
            <span className="tp-window" style={during(render, done)}>Rendering</span>
            <span className="tp-fade is-done" style={at(done)}>Done</span>
          </span>
        </div>
      </div>}
      sums={{ match: MATCHED, output: OUTPUT }}
      marks={{ data: <Mark />, match: <Mark />, output: <Mark /> }}
      foot={<span className="tp-stack"><span className="tp-until" style={until(start + 100)}><RunBar /></span><div className="tp-foot-in tp-rise tp-fade" style={at(start + 100)}>
        <div className="tp-run is-watch">
          <b className="tp-good"><i className="tp-dot is-live" /><span className="tp-stack">
            <span className="tp-until" style={until(render)}>Watching</span>
            <span className="tp-window" style={during(render, done)}>Rendering {NEW_ROW.name}</span>
            <span className="tp-fade" style={at(done)}>Watching</span>
          </span></b>
          <span className="tp-b">Pause</span><span className="tp-b">Stop</span>
        </div>
        <RunBar off hint={<Swap ms={done} before="Waiting for new rows" after="1 done" />} />
      </div></span>}
      over={<div className="tp-menu tp-window" style={during(menu + 50, start + 100)}>
        <span>Check only, build nothing</span><span data-click="watch">Watch for new rows<i className="tp-hot tp-fade" style={at(start - 350)} /></span><span>Queue the selected comps</span>
      </div>}
      body={<><DataLoaded source="Team · 3 rows" icon={<b className="tp-g">G</b>} status="Status" /><Cursor clicks={[{ on: 'more', at: menu }, { on: 'watch', at: start }]} /></>}
    />
  );
}

// ── CEP Packager (a desktop app) ─────────────────────────────────────────────

const PK_STEPS = ['Setup', 'Manifest', 'Certificate', 'Sign & Build', 'Output'];

function PkWindow({ step, title, subtitle, children }: { step: number; title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="tp-pk">
      <div className="tp-pk-side">
        <div className="tp-pk-side-head">Pipeline</div>
        {PK_STEPS.map((s, i) => (
          <div key={s} className={`tp-pk-step ${i === step ? 'is-on' : i < step ? 'is-done' : ''}`}>
            <span className="tp-pk-num">{i < step ? <Check /> : i + 1}</span>{s}
          </div>
        ))}
      </div>
      <div className="tp-pk-main">
        <h4>{title}</h4>
        <p className="tp-pk-sub">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function PkSetup() {
  return (
    <PkWindow step={0} title="Setup" subtitle="Select your CEP extension folder and choose how you want to distribute it.">
      <div className="tp-pk-drop" data-click="folder">
        <span className="tp-stack">
          <span className="tp-until" style={until(1100)}>Click to select your CEP extension folder</span>
          <span className="tp-fade" style={at(1100)}>
            <b className="is-mono">C:\Extensions\MyPanel</b>
            <span className="tp-pk-ok">manifest.xml ✓</span>
          </span>
        </span>
      </div>
      <div className="tp-pk-modes">
        <div className="tp-pk-mode" data-click="protected">
          <i className="tp-sel is-violet tp-fade" style={at(2300)} />
          <b>Protected</b><span>Requires .jsxbin files</span>
        </div>
        <div className="tp-pk-mode">
          <b>Open Source</b><span>Ships with .jsx source files</span>
        </div>
      </div>
      <div className="tp-pk-actions"><span className="tp-pk-btn tp-press" data-click="continue" style={at(3500)}>Continue →</span></div>
      <Cursor clicks={[{ on: 'folder', at: 1000 }, { on: 'protected', at: 2250 }, { on: 'continue', at: 3500 }]} />
    </PkWindow>
  );
}

function PkManifest() {
  const fix = 2000;
  return (
    <PkWindow step={1} title="Manifest — Protected Mode" subtitle="Ensuring manifest.xml points to .jsxbin files. Fix issues automatically or manually.">
      <div className="tp-pk-list">
        <div className="tp-in" style={at(300)}><span className="is-mono">CSXS/manifest.xml</span><span className="tp-pk-ok">✓ Found</span></div>
        <div className="tp-in" style={at(650)}><span className="is-mono">./host/main.jsxbin</span><span className="tp-pk-ok">✓ Found</span></div>
        <div className="tp-in" style={at(1000)}>
          <span className="is-mono tp-stack"><span className="tp-until" style={until(fix + 300)}>./host/tools.jsx</span><span className="tp-fade" style={at(fix + 300)}>./host/tools.jsxbin</span></span>
          <span className="tp-stack"><span className="tp-pk-warn tp-until" style={until(fix + 300)}>✕ Points to .jsx</span><span className="tp-pk-ok tp-fade" style={at(fix + 300)}>✓ Fixed</span></span>
        </div>
      </div>
      <div className="tp-pk-diff tp-in" style={at(1300)}>
        <span className="tp-dim">Changes preview</span>
        <span className="is-mono">./host/tools.jsx <b>→</b> ./host/tools.jsxbin</span>
        <span className="tp-pk-btn is-small tp-press" data-click="fix" style={at(fix)}>Auto-fix</span>
      </div>
      <div className="tp-pk-banner tp-in" style={at(fix + 600)}>All manifest references point to .jsxbin files — ready to continue.</div>
      <Cursor clicks={[{ on: 'fix', at: fix }]} />
    </PkWindow>
  );
}

function PkCertificate() {
  return (
    <PkWindow step={2} title="Certificate (P12)" subtitle="Use your own P12 file, or create a self-signed one.">
      <div className="tp-pk-tabs"><span>Use existing</span><span className="is-on">Create new</span><span className="tp-dim">self-signed (99 years — for personal/internal use)</span></div>
      <div className="tp-pk-form">
        {[['Common Name (CN)', 'My Extension', 400], ['Organization', 'My Company', 900], ['Org Unit (OU)', 'Development', 1350], ['Country (2-letter)', 'MA', 1750]].map(([label, value, ms]) => (
          <div key={label as string}><div className="tp-label">{label}</div><div className="tp-pk-input"><span className="tp-type" style={typed(ms as number, (value as string).length)}>{value}</span></div></div>
        ))}
        <div><div className="tp-label">Password</div><div className="tp-pk-input"><span className="tp-type" style={typed(2050, 10)}>••••••••••</span></div></div>
        <div><div className="tp-label">Confirm Password</div><div className="tp-pk-input"><span className="tp-type" style={typed(2450, 10)}>••••••••••</span></div></div>
      </div>
      <div className="tp-pk-actions"><span className="tp-pk-btn tp-press" data-click="create" style={at(3000)}>Create certificate</span></div>
      <div className="tp-pk-cert tp-in" style={at(3300)}>
        <span><span className="tp-dim">Subject</span>CN=My Extension, O=My Company, C=MA</span>
        <span><span className="tp-dim">Valid From</span>2026-12-22</span>
        <span><span className="tp-dim">Valid To</span>2125-12-22</span>
      </div>
      <Cursor clicks={[{ on: 'create', at: 3000 }]} />
    </PkWindow>
  );
}

function PkSign() {
  const go = 1300;
  const lines = ['Copying extension to a clean folder', 'Removing .jsx sources (JSX cleanup)', 'ZXPSignCmd -sign MyPanel MyPanel.zxp cert.p12', 'Timestamp: http://timestamp.digicert.com', 'Signed MyPanel.zxp'];
  return (
    <PkWindow step={3} title="Sign & Package" subtitle="Configure output settings and launch ZXPSignCmd to create your signed .zxp file.">
      <div className="tp-two">
        <div><div className="tp-label">Output Directory</div><div className="tp-pk-input is-mono">C:\Builds</div></div>
        <div><div className="tp-label">Timestamp Authority (TSA)</div><div className="tp-pk-input is-mono">http://timestamp.digicert.com</div></div>
      </div>
      <div className="tp-pk-summary">
        {[['Extension', 'MyPanel 1.4.0'], ['Certificate', 'My Extension (self-signed)'], ['JSX cleanup', 'On'], ['Output file', 'MyPanel.zxp']].map(([k, v]) => <div key={k}><span className="tp-dim">{k}</span>{v}</div>)}
      </div>
      <div className="tp-pk-actions"><span className="tp-pk-btn tp-press" data-click="sign" style={at(go)}>Sign & Build</span></div>
      <div className="tp-bar is-violet"><i className="tp-grow is-linear" style={at(go + 100, { '--l': '2600ms' })} /></div>
      <div className="tp-pk-log">
        {lines.map((l, i) => <div key={l} className={`tp-in ${i === lines.length - 1 ? 'is-ok' : ''}`} style={at(go + 300 + i * 550)}>{i === lines.length - 1 ? '✓' : '›'} {l}</div>)}
      </div>
      <Cursor clicks={[{ on: 'sign', at: go }]} />
    </PkWindow>
  );
}

function PkOutput() {
  return (
    <PkWindow step={4} title="Done" subtitle="Your signed extension is ready to install.">
      <div className="tp-pk-out">
        <div className="tp-pk-zxp tp-drop" style={at(200)}>.zxp</div>
        <div className="tp-pk-facts">
          {[['File Name', 'MyPanel.zxp'], ['File Size', '2.4 MB'], ['Location', 'C:\\Builds'], ['SHA-256', '9f2c4e…b71a0e']].map(([k, v], i) => (
            <div key={k} className="tp-in" style={at(600 + i * 250)}><span className="tp-dim">{k}</span><b className={k === 'SHA-256' || k === 'Location' ? 'is-mono' : ''}>{v}</b></div>
          ))}
        </div>
      </div>
      <div className="tp-pk-badges">
        {['Manifest validation', 'ZXP Signing', 'Signed with DigiCert TSA'].map((b, i) => <span key={b} className="tp-pop" style={at(1800 + i * 250)}>✓ {b}</span>)}
      </div>
      <div className="tp-pk-actions"><span className="tp-pk-btn is-ghost">Start Over</span><span className="tp-pk-btn tp-press" data-click="explorer" style={at(3200)}>Show in Explorer</span></div>
      <Cursor clicks={[{ on: 'explorer', at: 3200 }]} />
    </PkWindow>
  );
}

// ── The previews ─────────────────────────────────────────────────────────────

const PREVIEWS: Record<string, { title: string; kind: 'ae' | 'app'; scenes: ComponentType[] }> = {
  'fastoosh-data-automator': { title: 'Adobe After Effects — Team cards.aep', kind: 'ae', scenes: [DaData, DaMatch, DaGenerate, DaVersions, DaWatch] },
  'cep-packager': { title: 'CEP Packager', kind: 'app', scenes: [PkSetup, PkManifest, PkCertificate, PkSign, PkOutput] },
};

export const hasToolPreview = (slug?: string) => !!slug && slug in PREVIEWS;

export function ToolPreview({ slug }: { slug?: string }) {
  const { t } = useTranslation();
  const preview = slug ? PREVIEWS[slug] : undefined;
  const steps = (slug && t(`tools.preview.${slug}`, { returnObjects: true, defaultValue: [] })) as { title: string; text: string }[];
  const [step, setStep] = useState(0);
  const [round, setRound] = useState(0);
  const [stopped, setStopped] = useState(false);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(false);
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const size = () => setScale(el.clientWidth / W);
    size();
    const ro = new ResizeObserver(size);
    ro.observe(el);
    return () => ro.disconnect();
  }, [preview]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, [preview]);

  if (!preview) return null;
  const Scene = preview.scenes[step];
  const paused = stopped || hover || !visible;
  const go = (i: number) => { setStep(i); setRound(r => r + 1); };
  const next = () => go((step + 1) % preview.scenes.length);

  return (
    <div ref={box} className={`tp ${paused ? 'is-paused' : ''}`}>
      <div className="tp-win" dir="ltr" onPointerEnter={e => e.pointerType === 'mouse' && setHover(true)} onPointerLeave={() => setHover(false)}>
        <div className="tp-titlebar">
          <span className="tp-lights"><i /><i /><i /></span>
          <span className="tp-titlebar-name">{preview.title}</span>
        </div>
        <div ref={frame} className="tp-frame" style={{ height: H * scale }}>
          <div className={`tp-stage is-${preview.kind}`} style={{ transform: `scale(${scale})` }}>
            <div key={`${step}-${round}`} className="tp-scene"><Scene /></div>
          </div>
        </div>
      </div>

      <div className="tp-controls">
        <ol className="tp-steps">
          {preview.scenes.map((_, i) => (
            <li key={i}>
              <button type="button" onClick={() => go(i)} aria-current={i === step ? 'step' : undefined} className={`tp-step ${i === step ? 'is-on' : ''}`}>
                <span className="tp-step-num">{String(i + 1).padStart(2, '0')}</span>
                <span className="tp-step-title">{steps[i]?.title}</span>
                <span className="tp-step-text">{steps[i]?.text}</span>
                <span className="tp-prog">{i === step && <i key={round} style={{ animationDuration: `${STEP}ms` }} onAnimationEnd={next} />}</span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="tp-playpause" onClick={() => setStopped(s => !s)} aria-label={stopped ? t('tools.preview.play') : t('tools.preview.pause')}>
          {stopped ? <Play /> : <Pause />}
        </button>
      </div>
    </div>
  );
}
