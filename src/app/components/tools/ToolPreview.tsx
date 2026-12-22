// "See it work": an animated copy of a tool's own window, scene by scene, on
// the tool's page. The windows copy the real tools' look (the After Effects
// panel, the CEP Packager app); the steps under them say what each scene shows.
// Scenes are drawn at 960×540 and scaled to fit. Everything moves with CSS, so
// pausing stops it all at once, and with reduced motion each scene shows its
// end state.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Pause, Play } from 'lucide-react';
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

// ── Fastoosh Data Automator (an After Effects panel) ─────────────────────────

const PEOPLE = [
  { name: 'Lina', role: 'Designer', colour: '#ffb000' },
  { name: 'Adam', role: 'Animator', colour: '#9d8bff' },
  { name: 'Sofia', role: 'Producer', colour: '#7fd6e2' },
];
const NEW_ROW = { name: 'Yasmine', role: 'Editor', colour: '#ff8fa3' };
const DA_TABS = ['Data Import', 'Keymap', 'Generate', 'Watch'];

function TeamCard({ person, ghost, small, style, className = '' }: {
  person?: { name: string; role: string; colour: string }; ghost?: boolean; small?: boolean; style?: CSSProperties; className?: string;
}) {
  return (
    <div className={`tp-card ${small ? 'is-small' : ''} ${ghost ? 'is-ghost' : ''} ${className}`} style={{ ...style, '--c': person?.colour ?? '#5a5a66' } as CSSProperties}>
      <i className="tp-card-ball" />
      <div className="tp-card-text">
        <b data-layer="name">{person?.name ?? 'Name'}</b>
        <span data-layer="role">{person?.role ?? 'Role'}</span>
      </div>
      <i className="tp-card-logo" />
    </div>
  );
}

function AeWindow({ tab, panel, viewer, bottom, bottomTitle = 'Project', status }: {
  tab: number; panel: ReactNode; viewer: ReactNode; bottom: ReactNode; bottomTitle?: string; status?: ReactNode;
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
        <div className="tp-da-top"><b>Fastoosh Data Automator</b><span className="tp-da-role">Lead</span></div>
        <div className="tp-da-tabs">{DA_TABS.map((t, i) => <span key={t} className={i === tab ? 'is-on' : ''}>{t}</span>)}</div>
        <div className="tp-da-body">{panel}</div>
        <div className="tp-da-status">{status ?? <><span className="tp-dot" />Stopped<span className="tp-da-count">0 / 0</span></>}</div>
      </div>
    </div>
  );
}

function ProjectItems({ extra, from = 0 }: { extra?: string[]; from?: number }) {
  return (
    <div className="tp-proj">
      <div><i className="tp-ico is-comp" />Team card</div>
      <div><i className="tp-ico is-folder" />Footage</div>
      {extra && <div className="tp-in" style={at(from)}><i className="tp-ico is-folder is-open" />Team cards</div>}
      {extra?.map((n, i) => <div key={n} className="tp-in tp-indent" style={at(from + 350 + i * 450)}><i className="tp-ico is-comp" />{n}</div>)}
    </div>
  );
}

function DaImport() {
  return (
    <AeWindow tab={0}
      viewer={<TeamCard ghost />}
      bottom={<ProjectItems />}
      panel={<>
        <div className="tp-label">Data type</div>
        <div className="tp-pills">
          {['Google Sheet', 'URL Sheet', 'Excel', 'CSV', 'JSON'].map(p => (
            <span key={p} data-click={p === 'Excel' ? 'excel' : undefined}>
              {p}{p === 'Excel' && <i className="tp-sel tp-fade" style={at(1050)} />}
            </span>
          ))}
        </div>
        <div className="tp-label">Data file</div>
        <div className="tp-field is-mono"><span className="tp-type" style={typed(1500, 15)}>team-cards.xlsx</span></div>
        <div className="tp-label">Sheet</div>
        <div className="tp-field"><span className="tp-stack"><span className="tp-until" style={until(2100)}>— select a sheet —</span><span className="tp-fade" style={at(2100)}>Team</span></span></div>
        <div className="tp-label">Data preview</div>
        <div className="tp-table">
          <div className="tp-tr is-head tp-fade" style={at(2300)}><span>Name</span><span>Role</span><span>Color</span></div>
          {PEOPLE.map((p, i) => (
            <div key={p.name} className="tp-tr tp-in" style={at(2500 + i * 250)}>
              <span>{p.name}</span><span>{p.role}</span><span className="is-mono"><i style={{ background: p.colour }} />{p.colour}</span>
            </div>
          ))}
        </div>
        <Cursor clicks={[{ on: 'excel', at: 1000 }]} />
      </>}
    />
  );
}

function DaKeymap() {
  const rows = [
    { layer: 'Name', kind: 'T', column: 'Name' },
    { layer: 'Role', kind: 'T', column: 'Role' },
    { layer: 'Card', kind: '▢', column: 'Color' },
  ];
  return (
    <AeWindow tab={1}
      viewer={<div className="tp-keymap-view">
        <TeamCard ghost />
        <i className="tp-outline is-name" style={during(800, 1700)} />
        <i className="tp-outline is-role" style={during(1500, 2400)} />
        <i className="tp-outline is-card" style={during(2200, 3100)} />
      </div>}
      bottom={<div className="tp-layers">
        {rows.map((r, i) => (
          <div key={r.layer}><span className="tp-layer-kind">{r.kind}</span>{r.layer}<i className="tp-tag tp-pop" style={at(900 + i * 700)}>{r.column}</i></div>
        ))}
      </div>}
      bottomTitle="Layers"
      panel={<>
        <div className="tp-row-between">
          <div className="tp-label">Simple builder</div>
          <span className="tp-btn is-small" data-click="scan">Scan template</span>
        </div>
        <div className="tp-map">
          <div className="tp-map-head"><span>AE target</span><span /><span>Data column</span><span>State</span></div>
          {rows.map((r, i) => (
            <div key={r.layer} className="tp-map-row tp-in" style={at(800 + i * 700)}>
              <span className="tp-chip"><span className="tp-layer-kind">{r.kind}</span>{r.layer}</span>
              <span className="tp-map-link"><i className="tp-grow" style={at(1000 + i * 700)} /></span>
              <span className="tp-chip is-column tp-pop" style={at(1250 + i * 700)}>{r.column}</span>
              <span className="tp-ok tp-pop" style={at(1450 + i * 700)}><Check /></span>
            </div>
          ))}
        </div>
        <div className="tp-note tp-fade" style={at(3300)}>3 layers linked · ready to generate</div>
        <Cursor clicks={[{ on: 'scan', at: 600 }]} />
      </>}
    />
  );
}

function DaGenerate() {
  const t0 = 1500;
  return (
    <AeWindow tab={2}
      viewer={<div className="tp-stack is-centre">
        <TeamCard ghost className="tp-until" style={until(t0 + 200)} />
        {PEOPLE.map((p, i) => i < 2
          ? <TeamCard key={p.name} person={p} className="tp-window" style={during(t0 + 200 + i * 600, t0 + 800 + i * 600)} />
          : <TeamCard key={p.name} person={p} className="tp-fade" style={at(t0 + 200 + i * 600)} />)}
      </div>}
      bottom={<ProjectItems extra={PEOPLE.map(p => p.name)} from={t0 + 100} />}
      status={<>
        <span className="tp-dot is-busy tp-window" style={during(t0, t0 + 1900)} />
        <span className="tp-stack">
          <span className="tp-until" style={until(t0)}>Ready</span>
          <span className="tp-window" style={during(t0, t0 + 1900)}>Generating…</span>
          <span className="tp-fade" style={at(t0 + 1900)}>Done</span>
        </span>
        <span className="tp-da-count tp-stack">
          <span className="tp-until" style={until(t0 + 500)}>0 / 3</span>
          <span className="tp-window" style={during(t0 + 500, t0 + 1100)}>1 / 3</span>
          <span className="tp-window" style={during(t0 + 1100, t0 + 1700)}>2 / 3</span>
          <span className="tp-fade" style={at(t0 + 1700)}>3 / 3</span>
        </span>
      </>}
      panel={<>
        <div className="tp-label">AE folder name</div>
        <div className="tp-field">Team cards</div>
        <div className="tp-two">
          <div><div className="tp-label">Name from column</div><div className="tp-field">Name</div></div>
          <div><div className="tp-label">Generation mode</div><div className="tp-field">Auto</div></div>
        </div>
        <span className="tp-btn is-wide tp-press" data-click="generate" style={at(t0)}>Generate</span>
        <div className="tp-bar"><i className="tp-grow is-linear" style={at(t0 + 100, { '--l': '1700ms' })} /></div>
        <div className="tp-label">Activity</div>
        <div className="tp-log">
          {PEOPLE.map((p, i) => <div key={p.name} className="tp-in" style={at(t0 + 600 + i * 600)}><Check className="tp-log-ok" />Created comp “{p.name}”</div>)}
          <div className="tp-in is-strong" style={at(t0 + 2000)}>3 comps in “Team cards”</div>
        </div>
        <Cursor clicks={[{ on: 'generate', at: t0 }]} />
      </>}
    />
  );
}

function DaVersions() {
  const q = 2600;
  return (
    <AeWindow tab={2}
      status={<><span className="tp-dot is-live" />Done<span className="tp-da-count">3 / 3</span></>}
      viewer={<div className="tp-outs">{PEOPLE.map((p, i) => <TeamCard key={p.name} person={p} small className="tp-pop" style={at(300 + i * 350)} />)}</div>}
      bottomTitle="Render Queue"
      bottom={<div className="tp-queue">
        <div className="tp-until is-empty" style={until(q + 150)}>No items</div>
        {PEOPLE.map((p, i) => (
          <div key={p.name} className="tp-in" style={at(q + 150 + i * 180)}>
            <i className="tp-swatch" style={{ background: p.colour }} />{p.name}<span className="tp-queue-state">Queued</span>
          </div>
        ))}
      </div>}
      panel={<>
        <div className="tp-label">Generated Preview</div>
        <div className="tp-gen">
          {PEOPLE.map((p, i) => (
            <div key={p.name} className="tp-in" style={at(500 + i * 300)}>
              <span className="tp-check is-on"><Check /></span><i className="tp-swatch" style={{ background: p.colour }} />{p.name}<span className="tp-dim">Team cards</span>
            </div>
          ))}
        </div>
        <div className="tp-label">Output module</div>
        <div className="tp-field">H.264 – Match Render Settings</div>
        <span className="tp-btn is-wide tp-press" data-click="queue" style={at(q)}>Add to Render Queue</span>
        <Cursor clicks={[{ on: 'queue', at: q }]} />
      </>}
    />
  );
}

function DaWatch() {
  const start = 800, row = 1500, render = 2300, done = 3600;
  return (
    <AeWindow tab={3}
      viewer={<div className="tp-sheet">
        <div className="tp-sheet-bar"><i />Team · Google Sheet</div>
        <div className="tp-sheet-row is-head"><span>Name</span><span>Role</span><span>Color</span><span>Status</span></div>
        {PEOPLE.map(p => <div key={p.name} className="tp-sheet-row"><span>{p.name}</span><span>{p.role}</span><span>{p.colour}</span><span><span className="tp-status is-done">done</span></span></div>)}
        <div className="tp-sheet-row tp-in is-new" style={at(row)}>
          <span>{NEW_ROW.name}</span><span>{NEW_ROW.role}</span><span>{NEW_ROW.colour}</span>
          <span><span className="tp-stack">
            <span className="tp-status is-ready tp-window" style={during(row, render)}>ready</span>
            <span className="tp-status is-busy tp-window" style={during(render, done)}>rendering</span>
            <span className="tp-status is-done tp-fade" style={at(done)}>done</span>
          </span></span>
        </div>
      </div>}
      bottomTitle="Render Queue"
      bottom={<div className="tp-queue">
        <div className="tp-until is-empty" style={until(render)}>No items</div>
        <div className="tp-in" style={at(render)}>
          <i className="tp-swatch" style={{ background: NEW_ROW.colour }} />{NEW_ROW.name}.mp4
          <span className="tp-bar is-inline"><i className="tp-grow is-linear" style={at(render + 100, { '--l': `${done - render - 200}ms` })} /></span>
          <span className="tp-queue-state tp-stack">
            <span className="tp-window" style={during(render, done)}>Rendering</span>
            <span className="tp-fade is-done" style={at(done)}>Done</span>
          </span>
        </div>
      </div>}
      status={<>
        <span className="tp-stack">
          <span className="tp-until" style={until(start)}><span className="tp-dot" />Stopped</span>
          <span className="tp-fade" style={at(start)}><span className="tp-dot is-live" />Watching</span>
        </span>
        <span className="tp-da-count">every 30 s</span>
      </>}
      panel={<>
        <div className="tp-label">Data source</div>
        <div className="tp-field">Google Sheet · Team</div>
        <div className="tp-two">
          <div><div className="tp-label">Status column</div><div className="tp-field">Status</div></div>
          <div><div className="tp-label">Trigger value</div><div className="tp-field is-mono">ready</div></div>
        </div>
        <div className="tp-label">Poll every</div>
        <div className="tp-field">30 seconds</div>
        <span className="tp-btn is-wide tp-press" data-click="watch" style={at(start)}>
          <span className="tp-stack"><span className="tp-until" style={until(start + 100)}>Start watching</span><span className="tp-fade" style={at(start + 100)}>Stop watching</span></span>
        </span>
        <div className="tp-log">
          <div className="tp-in" style={at(row + 300)}>New row “{NEW_ROW.name}” is ready</div>
          <div className="tp-in" style={at(render)}>Rendering {NEW_ROW.name}.mp4</div>
          <div className="tp-in is-strong" style={at(done)}>Wrote “done” back to the sheet</div>
        </div>
        <Cursor clicks={[{ on: 'watch', at: start }]} />
      </>}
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
  'fastoosh-data-automator': { title: 'Adobe After Effects — Team cards.aep', kind: 'ae', scenes: [DaImport, DaKeymap, DaGenerate, DaVersions, DaWatch] },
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
