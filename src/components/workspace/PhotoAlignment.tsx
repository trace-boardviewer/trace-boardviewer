import { useEffect, useMemo, useRef, useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import type { DocumentRuntime, WorkspaceApi } from '../../app/api';
import type { Point2 } from '../../lib/geometry';
import type { ViewSide } from '../../lib/types';
import { fitPhotoAlignment, type AlignmentFile, type PhotoAlignment } from '../../lib/photo-alignment';
import { MAX_POINTS } from '../../lib/overlay/fit';
import { mapBoardToImage, mapImageToBoard, type Correspondence } from '../../lib/overlay/registration';
import { createLinkedCursor, type BoardLinkCamera, type LinkCamera, type PhotoLink } from '../photo-link';
import { useUi } from './ui-context';

interface Draft {
  side: ViewSide;
  documentKey: string;
  page: number;
  points: Correspondence[];
  pending?: Point2;
}

export function usePhotoAlignment(api: WorkspaceApi, side: ViewSide, doc: DocumentRuntime | undefined, visible: boolean) {
  const { state, actions } = api;
  const { boardKey, boardPath } = state;
  const [loaded, setLoaded] = useState<{ identity: string; file: AlignmentFile | null }>();
  const [draft, setDraft] = useState<Draft>();
  const [saveError, setSaveError] = useState(false);
  const [boardTarget, setBoardTarget] = useState<BoardLinkCamera>();
  const [jump, setJump] = useState<{ identity: string; id: string; side: ViewSide; page: number }>();
  const [documentTarget, setDocumentTarget] = useState<{ id: string; camera: LinkCamera }>();
  const docId = doc?.record.id;
  const docKey = doc?.record.key;
  const eligible = visible && doc?.status === 'ready' && (doc.record.kind === 'image' || doc.record.kind === 'pdf');
  const identity = JSON.stringify([boardKey, boardPath]);
  const file = loaded?.identity === identity ? loaded.file : null;
  const ready = loaded?.identity === identity;
  const active = file?.sides[side];
  const [currentPage, setCurrentPage] = useState(0);
  const pendingWrites = useRef(new Set<Promise<void>>());
  const mountedIdentity = useRef(identity);
  mountedIdentity.current = identity;
  useEffect(() => window.traceDesktop?.onFlushRequest?.(async () => {
    await Promise.allSettled(pendingWrites.current);
  }), []);
  const pageRef = useRef(0);

  useEffect(() => {
    let live = true;
    setDraft(undefined); setSaveError(false); setBoardTarget(undefined); setDocumentTarget(undefined);
    const load = boardKey && boardPath ? window.traceDesktop?.loadPhotoAlignment?.(boardPath, boardKey) : undefined;
    void Promise.resolve(load).then(
      result => { if (live) setLoaded({ identity, file: result ?? null }); },
      () => { if (live) { setLoaded({ identity, file: null }); setSaveError(true); } },
    );
    return () => { live = false; };
  }, [identity, boardKey, boardPath]);

  const selected = eligible && draft?.side === side && draft.documentKey === docKey ? draft : undefined;
  useEffect(() => {
    setDraft(undefined);
    setBoardTarget(undefined);
    setDocumentTarget(undefined);
  }, [side, docId, docKey, visible]);
  useEffect(() => {
    pageRef.current = docId && doc?.record.kind === 'pdf' ? actions.cameraOf(docId).page ?? 1 : 0;
    setCurrentPage(pageRef.current);
  }, [docId, docKey, visible]);

  const fit = useMemo(() => selected ? fitPhotoAlignment(selected.points, side) : null, [selected?.points, side]);
  const registration = useMemo(() => active ? fitPhotoAlignment(active.points, side) : null, [active, side]);
  const sideDocument = state.documents.find(item => item.record.key === active?.documentKey && item.status === 'ready');
  const lastNavigation = useRef('');
  const shouldRestore = visible && file?.enabled && active && registration && sideDocument;
  useEffect(() => {
    if (!shouldRestore) { lastNavigation.current = ''; return; }
    const id = sideDocument.record.id;
    const navigation = JSON.stringify([identity, side, id, active.page]);
    if (lastNavigation.current === navigation) return;
    lastNavigation.current = navigation;
    if (docId !== id) actions.setSplit({ right: { kind: 'document', id } });
    if (active.page > 0 && (docId !== id || pageRef.current !== active.page)) {
      setJump({ identity, id, side, page: active.page });
    }
  }, [shouldRestore, identity, side, active?.page, sideDocument?.record.id, docId, actions]);

  const saving = useRef(0);
  const save = (enabled: boolean, entry: PhotoAlignment | null | undefined) => {
    if (!boardKey) return;
    const sides = { ...file?.sides };
    if (entry === null) delete sides[side];
    else if (entry) sides[side] = entry;
    const next: AlignmentFile = { version: 1, boardKey, enabled, sides };
    setLoaded({ identity, file: next });
    const serial = ++saving.current;
    const write = boardPath ? window.traceDesktop?.savePhotoAlignment?.(boardPath, boardKey, next) : undefined;
    setSaveError(!write);
    if (write) {
      pendingWrites.current.add(write);
      void write.catch(() => {
        if (identity === mountedIdentity.current && serial === saving.current) setSaveError(true);
      }).finally(() => pendingWrites.current.delete(write));
    }
  };

  const linked = !!(eligible && file?.enabled && active?.documentKey === docKey && registration && !selected);
  const readyOnPage = linked && active?.page === currentPage;
  const cursor = useMemo(() => readyOnPage && registration ? createLinkedCursor(registration) : undefined,
    [readyOnPage, registration, identity, docId, side]);
  const points = selected?.points ?? (eligible && active?.documentKey === docKey ? active?.points : undefined) ?? [];
  const link: PhotoLink | null = eligible ? {
    picking: !!selected,
    cursor,
    pickBoard(point) {
      setDraft(current => current && !current.pending && current.points.length < MAX_POINTS ? { ...current, pending: point } : current);
    },
    pickDocument(point, page) {
      setDraft(current => current?.pending && current.page === page
        ? { ...current, points: [...current.points, { board: current.pending, image: point }], pending: undefined } : current);
    },
    boardPoints: [...points.map(pair => pair.board), ...(selected?.pending ? [selected.pending] : [])],
    documentPoints: points.map(pair => pair.image),
    pointPage: selected?.page ?? active?.page ?? 0,
    boardTarget: readyOnPage ? boardTarget : undefined,
    documentJump: linked && jump?.identity === identity && jump.id === docId && jump.side === side ? jump : undefined,
    documentTarget: linked && documentTarget?.id === docId ? documentTarget?.camera : undefined,
    boardMoved(camera) {
      if (!readyOnPage || !registration || camera.side !== side || !docId) return;
      const point = mapBoardToImage(registration, camera.point);
      if (point && active) {
        setBoardTarget(undefined);
        setDocumentTarget({ id: docId, camera: { point, zoom: camera.zoom / registration.linear.pixelsPerMm, page: active.page } });
      }
    },
    syncKey: readyOnPage ? JSON.stringify([identity, side, docId, active?.page]) : undefined,
    documentPage(page) {
      if (pageRef.current !== page) {
        pageRef.current = page;
        setCurrentPage(page);
        setDocumentTarget(undefined);
        setBoardTarget(undefined);
      }
    },
    documentMoved(camera) {
      if (!linked || !registration || camera.page !== active?.page) return;
      const point = mapImageToBoard(registration, camera.point);
      if (point) {
        setDocumentTarget(undefined);
        setBoardTarget({ point, zoom: camera.zoom * registration.linear.pixelsPerMm, page: camera.page, side });
      }
    },
  } : null;

  return {
    link, fit, draft: selected, ready: ready && !!eligible, active, enabled: !!file?.enabled, paused: !!file?.enabled && !readyOnPage,
    saveError,
    start() {
      if (!docKey) return;
      setBoardTarget(undefined); setDocumentTarget(undefined);
      const page = pageRef.current;
      setDraft({ side, documentKey: docKey, page, points: active?.documentKey === docKey && active.page === page ? active.points : [] });
    },
    undo() { setDraft(current => current && { ...current, pending: undefined, points: current.pending ? current.points : current.points.slice(0, -1) }); },
    cancel() { setDraft(undefined); },
    confirm() {
      if (!fit || !selected || !doc) return;
      save(true, { documentKey: selected.documentKey, relativePath: doc.record.relativePath, page: selected.page, points: selected.points });
      setDraft(undefined);
    },
    toggle() { setBoardTarget(undefined); setDocumentTarget(undefined); save(!file?.enabled, undefined); },
    clear() { save(!!file?.enabled, null); },
  };
}

export function PhotoAlignmentControls({ alignment }: { alignment: ReturnType<typeof usePhotoAlignment> }) {
  const { t, fmt } = useUi();
  const { draft, fit, ready, active, paused, enabled, saveError } = alignment;
  if (!ready && !saveError) return null;
  return <div className="wsp-toolbar wsp-photo-alignment">
    {ready && (draft ? <>
      <span role="status">{t(draft.pending ? 'alignment.pickDocument' : 'alignment.pickBoard', { count: draft.points.length + 1 })}</span>
      <button type="button" className="outline-button" onClick={alignment.undo} disabled={!draft.pending && !draft.points.length}>{t('alignment.undo')}</button>
      <button type="button" className="outline-button" onClick={alignment.cancel}>{t('common.cancel')}</button>
      <button type="button" className="primary-button" onClick={alignment.confirm} disabled={!fit || !!draft.pending}>{t('common.save')}</button>
      {fit && <span role="status">{t('alignment.error', { error: fmt.number(fit.rmsBoard, 2) })}
        {fit.warnings.some(w => w.code === 'POOR_FIT' || w.code === 'MIRROR_SUSPECTED') && <> {t('alignment.review')}</>}</span>}
      {!fit && draft.points.length >= 3 && <span role="status">{t('alignment.spread')}</span>}
    </> : <>
      <button type="button" className="outline-button" onClick={alignment.start}>{t('alignment.start')}</button>
      {active && <>
        <button type="button" className="outline-button" aria-pressed={enabled} onClick={alignment.toggle}>{enabled ? <Link2 size={15} /> : <Unlink size={15} />}{t('alignment.sync')}</button>
        <button type="button" className="outline-button" onClick={alignment.clear}>{t('alignment.clear')}</button>
      </>}
      {paused && <span role="status">{t('alignment.paused')}</span>}
    </>)}
    {saveError && <span role="status">{t('alignment.sessionOnly')}</span>}
  </div>;
}
